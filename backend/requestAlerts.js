const { createHash } = require("node:crypto");

function noticeId(recipient, id) {
  const key = createHash("sha256").update(JSON.stringify([recipient,id])).digest("hex");
  return "req-" + key.slice(0,32);
}

function notice(recipient, {id,code,kind,title,moduleId}) {
  return {
    id: noticeId(recipient,id),
    recipient,
    kind: "material-request",
    message: [code, kind, title].join(" · ") + (moduleId ? "" : " (Module awaiting approval)"),
  };
}

// Both live delivery and catch-up use the same primary key, including simultaneous logins.
async function deliver(insert, alert) {
  try {
    await insert("alerts", alert);
  } catch (err) {
    if (err.code !== "ER_DUP_ENTRY" && !err.message.includes("UNIQUE constraint failed: alerts.id"))
      throw err;
  }
}

// A request matched immediately may first need sellers after the buyer declines.
async function announce({sql,insert},request,update=false) {
  const recipients = await sql(
    `SELECT u.id FROM users u LEFT JOIN memberAccess ma ON ma.id=u.id
     WHERE u.active=1 AND u.id<>? AND
       (u.role IN ('Admin','Seller') OR ma.accessMode IN ('Both','Seller'))`,
    request.buyer);
  for (const {id} of recipients) {
    const alert = notice(id,request);
    if (update) await sql("UPDATE alerts SET message=?,readAt=NULL WHERE id=?",alert.message,alert.id);
    else await deliver(insert,alert);
  }
}

async function catchUp(transaction, recipient) {
  await transaction(async ({sql, insert}) => {
    const pending = await sql(
      `SELECT r.id,r.title,r.kind,r.moduleId,COALESCE(m.code,r.requestedCode) AS code
       FROM requests r LEFT JOIN modules m ON m.id=r.moduleId
       WHERE r.status='Open' AND r.matchId IS NULL AND r.buyer<>?
       ORDER BY r.createdAt,r.id`, recipient);
    if (!pending.length) return;
    const sent = await sql(
      "SELECT id,message FROM alerts WHERE recipient=? AND kind='material-request'", recipient);
    const ids = new Set(sent.map(a => a.id));
    // Earlier versions assigned random IDs. Preserve those alerts and their read state.
    const legacy = new Map();
    for (const a of sent) {
      if (a.id.startsWith("req-")) continue;
      const key = a.message.replace(/ \(Module awaiting approval\)$/, "");
      legacy.set(key, (legacy.get(key) || 0) + 1);
    }
    for (const row of pending) {
      const alert = notice(recipient, row);
      if (ids.has(alert.id)) continue;
      const key = alert.message.replace(/ \(Module awaiting approval\)$/, "");
      if (legacy.get(key)) legacy.set(key, legacy.get(key) - 1);
      else await deliver(insert, alert);
    }
  });
}

const {record} = require("./activity");
// Keep years, week numbers and distinctions such as C, C# and C++.
const normalized = text => text.normalize("NFKC").toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}+#]+/gu, " ").trim();

function topic(title, code, kind) {
  let value = normalized(title);
  const parts = /^([a-z]+)(\d+[a-z]?)$/.exec(normalized(code));
  if (parts) value = value.replace(new RegExp("\\b"+parts[1]+" ?"+parts[2]+"\\b","g")," ");
  if (kind === "Notes") value = value.replace(/\b(?:lecture )?notes?\b/g, " ");
  else if (kind.includes("paper")) value = value.replace(kind === "Past paper" ?
    /\bpast papers?\b/g : /\bica papers?\b/g, " ");
  return value.replace(/\s+/g," ").trim() || normalized(title);
}

// Keep an existing live match in place until the buyer has reviewed it.
async function offer(sql, item, requestId) {
  const result = await sql(
    `UPDATE requests SET matchId=? WHERE id=? AND status='Open'
     AND moduleId=? AND kind=?
     AND NOT EXISTS (SELECT 1 FROM declinedMatches d WHERE d.requestId=? AND d.listing=?)
     AND NOT EXISTS (SELECT 1 FROM listings l JOIN users u ON u.id=l.owner
       WHERE l.id=requests.matchId AND l.status='Published' AND u.active=1
       AND l.moduleId=requests.moduleId AND l.kind=requests.kind)`,
    item.id, requestId, item.moduleId, item.kind, requestId, item.id,
  );
  return (result.affectedRows ?? result.changes) === 1;
}

// A single account can have both roles or multiple requests for the same topic.
function uploadId(recipient, listing) {
  return "pub-" + createHash("sha256").update(JSON.stringify([recipient,listing]))
    .digest("hex").slice(0,32);
}

// Use the same rules when a request arrives after the listing or is checked again.
async function existing({sql,insert}, request) {
  if (!request.moduleId) return false;
  const rows = await sql(
    `SELECT l.id,l.title,l.kind,l.moduleId,m.code FROM listings l
     JOIN users u ON u.id=l.owner AND u.active=1 JOIN modules m ON m.id=l.moduleId
     WHERE l.status='Published' AND l.owner<>? AND l.moduleId=? AND l.kind=?
     AND NOT EXISTS (SELECT 1 FROM declinedMatches d WHERE d.requestId=? AND d.listing=l.id)
     ORDER BY l.createdAt DESC,l.id`,request.buyer,request.moduleId,request.kind,request.id);
  if (!rows.length) return false;
  const target = topic(request.title,rows[0].code,request.kind);
  if (!target) return false;
  const match = rows.find(row => normalized(row.title) === normalized(request.title)) ||
    rows.find(row => topic(row.title,row.code,row.kind) === target);
  if (!match || !(await offer(sql,match,request.id))) return false;
  await record(insert,"requests",request.id,"Found in Explore · " + match.title);
  const [profile] = await sql("SELECT matchAlerts FROM profiles WHERE id=?",request.buyer);
  if (profile?.matchAlerts !== 0)
    await insert("alerts",{recipient:request.buyer,kind:"request-match",listingId:match.id,
      message:"Already available in Explore · “" + match.title + "”"});
  return true;
}

async function published({sql,insert}, item) {
  const wanted = await sql(
    `SELECT r.id,r.buyer,r.title,p.matchAlerts FROM requests r
     JOIN users u ON r.buyer=u.id AND u.active=1 LEFT JOIN profiles p ON p.id=r.buyer
     WHERE r.status='Open' AND r.buyer<>? AND r.moduleId=? AND r.kind=?
     ${item.requestId ? "AND r.id=?" : ""} ORDER BY r.id`,
    item.owner,item.moduleId,item.kind,...(item.requestId ? [item.requestId] : []),
  );
  const buyers = new Map();
  if (!wanted.length) return false;
  const [{code}] = await sql("SELECT code FROM modules WHERE id=?",item.moduleId);
  const target = topic(item.title,code,item.kind);
  for (const r of wanted) {
    // Without an explicit response, module and type alone are too broad.
    if (!item.requestId && (!target || topic(r.title,code,item.kind) !== target)) continue;
    if (!(await offer(sql,item,r.id))) continue;
    buyers.set(r.buyer, r);
    await record(insert,"requests",r.id,"New upload matched · " + item.title);
  }
  if (!buyers.size) return false;
  for (const [recipient,r] of buyers) {
    if (r.matchAlerts === 0) continue;
    await deliver(insert, {
      id: uploadId(recipient,item.id), recipient, kind:"request-match", listingId:item.id,
      message: normalized(item.title) === normalized(r.title)
        ? "New match · “" + item.title + "” has been uploaded."
        : "New match for “" + r.title + "” · “" + item.title + "” has been uploaded.",
    });
  }
  const sellers = await sql(
    `SELECT u.id FROM users u LEFT JOIN memberAccess ma ON ma.id=u.id
     WHERE u.active=1 AND (u.role='Seller' OR ma.accessMode IN ('Both','Seller'))`);
  for (const {id:recipient} of sellers) {
    if (buyers.has(recipient)) continue;
    // Seller broadcasts contain no resource link, requester name or request ID.
    await deliver(insert, {
      id: uploadId(recipient,item.id), recipient, kind:"request-upload",
      message: "Requested material uploaded · " + item.title,
    });
  }
  return true;
}

async function suggest({sql,insert}, item, request) {
  if (!(await offer(sql,item,request.id))) return false;
  await record(insert,"requests",request.id,"Suggested · " + item.title);
  const [profile] = await sql("SELECT matchAlerts FROM profiles WHERE id=?",request.buyer);
  if (profile?.matchAlerts !== 0)
    await insert("alerts", {recipient:request.buyer,kind:"request-match",listingId:item.id,
      message:"Suggested resource · " + item.title});
  return true;
}
module.exports = {noticeId, announce, deliver, catchUp, published, existing, suggest};
