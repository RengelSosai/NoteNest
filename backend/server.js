const activity = require("./activity");
const approvals = require("./approvals");
const requestAlerts = require("./requestAlerts");
const {
  ratingColumns,
  ratingJoin,
  analytics,
  saveReview,
  countDownload,
} = require("./community");
const hosting = require("./hosting");
const { catalogue, sendPdf } = require("./catalogue");
const { balance, addFunds } = require("./payments/balances");
const { checkRegister, registerAccepted } = require("./identityChecks");
const {
  compact,
  fingerprint,
  inspectText,
  readText,
} = require("./identityChecks");
const mockCheckout = require("./payments/mockCheckout");
const { identityVersion, wasReviewed, serveReview } = require("./reviews");
const { validateIdentity, identityInfo } = require("./identity");
const {
  canonicalEmail,
  emailIssue,
  passwordIssue,
} = require("../shared/accountValidation");
if (
  require.main === module &&
  process.argv.includes("--mysql") &&
  !process.env.MYSQL_URL
)
  throw Error("Set MYSQL_URL in .env before running start:mysql");
const express = require("express"),
  { sessions, upload } = require("./http");
const crypto = require("node:crypto"),
  fs = require("node:fs"),
  path = require("node:path");
const derive = require("node:util").promisify(crypto.scrypt);
async function hash(p, salt = crypto.randomBytes(16).toString("hex")) {
  return salt + ":" + (await derive(p, salt, 64)).toString("hex");
}
function check(ok, message = "Access denied", status = 403) {
  if (!ok) throw Object.assign(Error(message), { status });
}
// The role stored on a member account is its original sign-up choice.
// Buying and selling are session views. Admin is a separate account type.
const isMember = (role) => role === "Buyer" || role === "Seller";
function checkAccountField(issue) {
  check(!issue, issue, 400);
}
const duplicateEmail =
  "This email is already registered. Log in and manage your roles in Profile.";
const kinds = ["Notes", "Past paper", "ICA paper", "Book"];
async function create(env = process.env, recognize = readText, services = {}) {
  const app = express(),
    isHosted = hosting.hosted(env),
    dir = hosting.hostingDirectory(env);
  if (isHosted) hosting.protect(app);
  fs.mkdirSync(dir, { recursive: true });
  const { sql, insert, close, transaction } = services.database || await require("../database")(
    dir,
    env.MYSQL_URL,
  );
  const uploads = require("./antivirus").uploadSecurity({env,check,scan:services.scan, sanitize:services.sanitize});
  app.get("/healthz", async (_req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      await sql("SELECT 1 AS ok");
      fs.accessSync(dir, fs.constants.W_OK);
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });
  const files = services.files || require("./storage")(dir, env.S3_BUCKET);
  const cleanup = require("./identityCleanup")({sql,transaction,files});
  app.locals.close = async () => { await cleanup.stop(); await close(); };
  if (
    (env === process.env || isHosted) &&
    env.SAMPLE_NOTES !== "0" &&
    !env.S3_BUCKET
  )
    await require("../database/samples")({ sql, insert, files });
  // Requests from older installations can predate the curriculum import.
  await transaction(async ({sql,insert}) => {
    const ready = await sql(`SELECT r.id,r.buyer,r.kind,r.title,m.id AS moduleId,m.code FROM requests r
      JOIN modules m ON m.code=r.requestedCode WHERE r.moduleId IS NULL AND r.status='Open'`);
    for (const request of ready) {
      await sql("UPDATE requests SET moduleId=?,requestedCode=NULL WHERE id=?",request.moduleId,request.id);
      await requestAlerts.announce({sql,insert},request,true);
      await requestAlerts.existing({sql,insert},request);
    }
  });
  const one = async (...args) => (await sql(...args))[0];
  const profiles = require("./profiles")({ one, sql, insert, check });
  const identityTickets = new Map();
  const registerFile =
    env.STUDENT_REGISTER === "1"
      ? path.join(dir, "student-register.json")
      : null;
  // The bundled register is fictional. Only an explicitly configured private list is exhaustive.
  async function compareStudent(member) {
    const result = await checkRegister(
      registerFile || services.demoRegister || path.join(__dirname, "../database/demoStudents.json"),
      member,
    );
    return !registerFile && result === "missing" ? "manual" : result;
  }
  function recordDownload(res, listing, buyer) {
    res.once("finish", () => {
      if (res.statusCode !== 200) return;
      transaction((tx) => countDownload(tx, listing, buyer)).catch(() =>
        console.error("Could not record a completed download."),
      );
    });
  }
  const getAccess = async (id) =>
    (await one("SELECT accessMode FROM memberAccess WHERE id=?", id))
      ?.accessMode;
  async function registrationInUse(reg, id) {
    // Include previously verified accounts created before duplicate screening.
    const registered = await sql(
      "SELECT registration FROM users WHERE id<>? AND verification IN ('Pending','Verified') AND registration IS NOT NULL",
      id,
    );
    return registered.some((row) => compact(row.registration) === compact(reg));
  }
  const pendingIdentity = (id) =>
    one(
      `SELECT u.name,u.registration,u.identityKey,p.fullName FROM users u
     LEFT JOIN profiles p ON p.id=u.id
     WHERE u.id=? AND u.verification='Pending'`,
      id,
    );
  const resaleAllowed = async (listing) =>
    listing.price === 0 ||
    !!(await one(
      "SELECT id FROM resaleDeclarations WHERE id=? AND seller=? AND price=?",
      listing.proofKey,
      listing.owner,
      listing.price,
    ));
  async function notifyAdmins({sql, insert}, kind, message) {
    const admins = await sql("SELECT id FROM users WHERE active=1 AND role='Admin'");
    for (const {id: recipient} of admins)
      await insert("alerts", {recipient, kind, message});
  }
  const memberAlerts = async ({id, role}) => {
    const alerts = await sql(
      `SELECT id,recipient,message,kind,createdAt,readAt,
       ${role === "Buyer" ? "listingId" : "NULL AS listingId"}
       FROM alerts WHERE recipient=? ORDER BY createdAt DESC, id DESC`,
      id,
    );
    for (const alert of alerts) {
      if (!alert.kind && alert.message?.startsWith("Demo payment received · LKR "))
        alert.message = alert.message.slice(5).replace(/^payment/,"Payment");
    }
    return alerts;
  };
  if (env.ADMIN_EMAIL && (env.ADMIN_PASSWORD || env.NOTENEST_ADMIN_HASH)) {
    const email = canonicalEmail(env.ADMIN_EMAIL);
    const owner = await one("SELECT id,role FROM users WHERE email=?",email);
    if (owner && owner.role !== "Admin")
      throw Error("ADMIN_EMAIL belongs to a student. Use a separate admin mailbox.");
    if (!owner) {
      const previous = await one("SELECT id,email FROM users WHERE role='Admin'");
      if (previous) {
        // The server owner can move the default fictional admin to a real inbox.
        // Never create a second administrator or overwrite the existing password.
        if (previous.email !== "admin@notenest.test" || (!env.SMTP_HOST && !env.BREVO_API_KEY) || email.endsWith(".test") || emailIssue(email))
          throw Error("Use the existing ADMIN_EMAIL. Only the default demo admin can migrate to a real mailbox with email delivery configured.");
        await sql("UPDATE users SET email=?,sessionVersion=sessionVersion+1 WHERE id=? AND role='Admin'",
          email,previous.id);
      } else {
        const preset = env.NOTENEST_ADMIN_HASH;
        check(preset ? /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(preset) : env.ADMIN_PASSWORD.length >= 12,
          "Check the admin password configuration.");
        await insert("users", {
          name:"Administrator",role:"Admin",email,password:preset || await hash(env.ADMIN_PASSWORD),
        });
      }
    }
  }
  await approvals.migrate({transaction});
  const checkUpload = await require("./duplicates")({sql, insert, files, check, transaction});
  // Serve the reader, its worker, fonts and decoders locally.
  if (!services.apiOnly) app.use(
    "/pdfjs",
    express.static(path.dirname(require.resolve("pdfjs-dist/package.json"))),
  );
  if (!services.apiOnly) app.use(express.static(path.join(__dirname, "../frontend/public")));
  app.use(express.json(),services.sessions || sessions(isHosted));
  // Opaque revisions let open tabs check for changes without downloading every listing.
  let catalogueVersion = crypto.randomUUID(), requestVersion = crypto.randomUUID();
  app.use("/api", async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET") check(req.get("X-NoteNest") === "1");
    if (req.session.uid)
      req.user = await one(
        "SELECT id,name,email,role,verification,registration FROM users WHERE active=1 AND id=? AND sessionVersion=?",
        req.session.uid,req.session.version,
      );
    req.maintenance = !!(await one("SELECT id FROM siteFlags WHERE id='maintenance' AND enabled=1"));
    if (req.maintenance) {
      const route = req.path.toLowerCase().replace(/\/+$/, "");
      const adminLogin = route === "/auth" && req.body?.role === "Admin" && !req.body.register;
      const allowed = ["/maintenance", "/logout", "/state"].includes(route) ||
        adminLogin || (["/recover","/reset","/passkey/start","/passkey/reset"].includes(route) && req.body?.admin === true) || (req.user?.role === "Admin" && !["/auth", "/recover", "/reset"].includes(route));
      check(allowed, "Website is in maintenance mode. Please try again later.", 503);
    }
    if (isMember(req.user?.role)) {
      const allowed = await getAccess(req.user.id);
      req.user.access = allowed || "Choose";
      req.user.role = isMember(allowed)
        ? allowed
        : isMember(req.session.mode)
          ? req.session.mode
          : req.user.role;
    }
    next();
  });
  app.get("/api/maintenance", (req, res) => res.json({
    maintenance: req.maintenance, signedIn:!!req.user, catalogueVersion,
    ...(req.user ? {requestVersion} : {}),
  }));
  app.post("/api/maintenance", async (req, res) => {
    check(req.user?.role === "Admin");
    const enabled = req.body?.enabled;
    check(typeof enabled === "boolean", "Choose on or off.", 400);
    await transaction(async ({sql, insert}) => {
      await sql("DELETE FROM siteFlags WHERE id='maintenance'");
      if (enabled) await insert("siteFlags", {id:"maintenance", enabled:1});
    });
    res.json({maintenance: enabled});
  });
  app.post("/api/logout", (req, res) =>
    req.session.destroy(() => res.json({})),
  );
  const recovery = require("./memberRecovery")({
    app, env, isHosted, one, sql, transaction, notifyAdmins, hash, check, sendMail:services.sendMail
  });
  app.post("/api/auth", async (req, res) => {
    const { name, password, role, register, intent } = req.body || {},
      email = canonicalEmail(req.body?.email);
    let sessionMode = role;
    checkAccountField(emailIssue(email));
    checkAccountField(passwordIssue(password, Boolean(register), email));
    let user = await one("SELECT * FROM users WHERE email=?", email);
    if (register) {
      check(
        isMember(role) &&
          typeof name === "string" &&
          name.trim() &&
          name.trim().length <= 100,
        "Enter a name and choose Buyer or Seller.",
        400,
      );
      check(!user, duplicateEmail, 409);
      const encoded=await hash(password);
      const id = await transaction(async ({insert}) => {
        const id=await insert("users", {
          email, name:name.trim(), role, password:encoded,
          emailVerifiedAt:null, verification:"Unverified",
        });
        await insert("memberAccess", {
          id,accessMode:req.body.both === true ? "Both" : role,
        });
        return id;
      });
      user = {id,sessionVersion:0};
    } else
      check(
        user &&
          user.active &&
          ((isMember(user.role) && (role === "Student" || isMember(role))) ||
            (user.role === "Admin" && role === "Admin")) &&
          (await hash(password, user.password.split(":")[0])) === user.password,
        "Incorrect login details or inactive account.",
        401,
      );
    if (!register && role === "Student") {
      // Student is a login choice only. Never add permissions during login.
      const access = await getAccess(user.id);
      sessionMode =
        access === "Both"
          ? intent === "upload"
            ? "Seller"
            : "Buyer"
          : isMember(access)
            ? access
            : user.role;
    } else if (!register && isMember(role)) {
      const allowed = await getAccess(user.id);
      check(
        !allowed || allowed === "Both" || allowed === role,
        "This is a " +
          allowed +
          "-only account. Log in as " +
          allowed +
          " and add " +
          role +
          " in Profile.",
        403,
      );
    }
    if (sessionMode === "Seller" || (sessionMode === "Buyer" && await getAccess(user.id) === "Both"))
      await requestAlerts.catchUp(transaction, user.id);
    if (isMember(sessionMode)) {
      const access = await getAccess(user.id);
      const label = access === "Both" ? "Buyer and Seller" : sessionMode;
      await notifyAdmins({sql, insert}, register ? "student-joined" : "student-login",
        register ? email + " created a " + label + " account and signed in."
                 : email + " signed in as " + sessionMode + ".");
    }
    await req.session.login(user.id, sessionMode, user.sessionVersion);
    res.json({});
  });
  await catalogue(app, { sql, one, insert, files, check, recordDownload });
  app.get("/api/modules", async (req, res) => {
    // The lightweight directory lists module totals. Resource cards use /api/catalogue.
    const modules = await sql(
      `SELECT m.code, m.subject, m.faculty, m.year, m.semester, COUNT(u.id) AS resources
       FROM modules m
       LEFT JOIN listings l ON l.moduleId = m.id AND l.status = 'Published'
       LEFT JOIN users u ON u.id = l.owner AND u.active = 1
       GROUP BY m.id, m.code, m.subject, m.faculty, m.year, m.semester
       ORDER BY m.code`,
    );
    res.json({ modules });
  });
  app.get("/api/state", async (req, res) => {
    const u = req.user;
    if (req.maintenance && u?.role !== "Admin") return res.json({maintenance:true, recovery:recovery.options});
    if (!u) return res.json({ recovery:recovery.options });
    const admin = u.role === "Admin";
    u.photo = (await one("SELECT photo FROM avatars WHERE id=?", u.id))?.photo;
    u.profile = await profiles.get(u);
    if (recovery.options.passkey) {
      u.passkey = !!(await one("SELECT id FROM recoveryKeys WHERE id=? AND sessionVersion=?",u.id,req.session.version));
    }
    if (!admin) u.wallet = await balance(sql, u.id, u.role);
    const out = {
      catalogueVersion, requestVersion,
      ...(admin ? {maintenance:req.maintenance} : {}),
      user: u,
      modules: await sql("SELECT * FROM modules ORDER BY code"),
      listings: await sql(
        `SELECT l.id,l.owner,l.moduleId,l.title,l.description,l.status,l.price,l.kind,l.pickup,l.downloads,l.createdAt,l.pageCount,u.name,${ratingColumns},
                CASE WHEN u.verification='Verified' AND u.active=1 THEN 1 ELSE 0 END AS sellerVerified,
                CASE WHEN p.id IS NOT NULL AND (l.price=0 OR p.amount>0) THEN 1 ELSE 0 END AS purchased
         FROM listings l JOIN users u ON l.owner=u.id
         ${ratingJoin}
         LEFT JOIN purchases p ON p.listing=l.id AND p.buyer=?
         WHERE (l.status<>'Deleted' AND ((l.status='Published' AND u.active=1) OR l.owner=? OR ?=1))
           OR (l.status='Deleted' AND p.id IS NOT NULL)
         ORDER BY l.createdAt DESC`,
        u.id,
        u.id,
        Number(admin),
      ),
      requests: await sql(
        `SELECT r.id,r.createdAt,r.title,r.kind,r.status,r.moduleId,r.requestedCode,
           CASE WHEN r.buyer=? THEN 1 ELSE 0 END AS mine,
           CASE WHEN l.id IS NOT NULL AND owner.active=1 THEN 1 ELSE 0 END AS responded,
           CASE WHEN ?=1 OR (r.buyer=? AND ?=1) THEN r.matchId ELSE NULL END AS matchId
         FROM requests r LEFT JOIN listings l ON l.id=r.matchId AND l.status='Published'
            AND l.moduleId=r.moduleId AND l.kind=r.kind
         LEFT JOIN users owner ON owner.id=l.owner
         WHERE r.status IN ('Open','Fulfilled') OR ?=1 ORDER BY r.createdAt DESC`,
        u.id, Number(admin),u.id,Number(u.role==="Buyer"),Number(admin),
      ),
      orders: await sql(
        `SELECT ${u.role==="Seller"
            ? "p.id,p.createdAt,p.listing,p.seller,p.title,p.amount,p.paymentMethod,p.moduleCode,p.sellerName,p.resourceKind,'Buyer' AS buyerName"
            : "p.*"}, t.createdAt AS transferAt,
          ${admin ? "NULL" : u.role === "Buyer" ? "t.buyerAfter" : "t.sellerAfter"} AS balanceAfter
         FROM purchases p LEFT JOIN demoTransfers t ON t.id=p.id
         ${admin ? "" : u.role === "Buyer" ? "WHERE p.buyer=?" : "WHERE p.seller=?"}
         ORDER BY p.createdAt DESC`,
        ...(admin ? [] : [u.id]),
      ),
      saved: await sql("SELECT listing FROM bookmarks WHERE buyer=?", u.id),
      alerts: await memberAlerts(u),
      activity: await activity.history(sql, u),
    };
    const skipped = new Map();
    for (const row of await sql(
      `SELECT d.requestId,d.listing FROM declinedMatches d JOIN requests r ON r.id=d.requestId
       WHERE r.status='Open' AND ( ?=1 OR (r.buyer=? AND ?=1) )`,
      Number(admin), u.id, Number(u.role==="Buyer"),
    )) {
      if (!skipped.has(row.requestId)) skipped.set(row.requestId, []);
      skipped.get(row.requestId).push(row.listing);
    }
    for (const r of out.requests) {
      if (u.role === "Seller") r.noticeId = requestAlerts.noticeId(u.id,r.id);
      r.mine=!!r.mine;
      r.responded=!!r.responded;
      if (admin || (r.mine && u.role==="Buyer")) r.declined=skipped.get(r.id) || [];
      else delete r.matchId;
    }
    if (admin) {
      out.resetRequests = await recovery.requests();
      out.pendingIdDeletions=Number((await one("SELECT COUNT(*) AS total FROM identityDeletions")).total);
      out.approvalHistory = await sql("SELECT * FROM approvalLog ORDER BY decidedAt DESC,createdAt DESC,id DESC");
      out.analytics = await analytics(sql);
      out.users = await sql(
        `SELECT u.id,u.name,u.role,u.email,u.active,u.verification,ma.accessMode,
          CASE WHEN u.verification='Pending' THEN u.registration END AS registration,
          (SELECT c.createdAt FROM identityClaims c WHERE c.id=u.id) AS submittedAt
          FROM users u LEFT JOIN memberAccess ma ON ma.id=u.id WHERE u.role<>'Sample'`,
      );
      // Keep private names and storage keys out of the general account list.
      for (const member of out.users) {
        const subject = "identity:" + member.id;
        if (
          member.verification === "Pending" &&
          req.session.reviews.has(subject)
        ) {
          const pending = await pendingIdentity(member.id);
          member.reviewed =
            !!pending && wasReviewed(req, subject, identityVersion(pending));
        }
      }
      const papers = await sql(`SELECT l.id,l.proofKey,d.id AS declaration,(SELECT s.createdAt FROM paperSubmissions s WHERE s.id=l.id) AS submittedAt
        FROM listings l LEFT JOIN resaleDeclarations d ON
          d.id=l.proofKey AND d.seller=l.owner AND d.price=l.price
        WHERE l.status='Pending'`);
      const versions = new Map(papers.map((p) => [p.id, p]));
      for (const listing of out.listings) {
        const pending = versions.get(listing.id);
        if (!pending) continue;
        listing.submittedAt = pending.submittedAt;
        listing.resaleConfirmed = !!pending.declaration;
        listing.reviewed = wasReviewed(
          req,
          "permission:" + listing.id,
          pending.proofKey,
        );
      }
      out.reports = await activity.reports(sql);
    }
    res.json(out);
  });
  app.use("/api", (req, res, next) => {
    check(req.user, "Please sign in.", 401);
    check(
      req.user.access !== "Choose" || req.path === "/access",
      "Choose your account roles first.",
      409,
    );
    next();
  });
  app.get("/api/notifications", async (req, res) => {
    const { id, role, verification } = req.user;
    check(isMember(role) || role === "Admin");
    res.json({ userId: id, verification, alerts: await memberAlerts(req.user) });
  });
  app.post("/api/notifications/read", async (req, res) => {
    check(isMember(req.user.role) || req.user.role === "Admin");
    const ids = req.body?.ids;
    check(
      Array.isArray(ids) &&
        ids.length > 0 &&
        ids.length <= 100 &&
        ids.every((id) => typeof id === "string" && id.length === 36),
      "Choose the notifications to mark as read.",
      400,
    );
    // Only mark the messages this member actually opened, even if a newer
    // decision arrived between displaying the inbox and this request.
    const readAt = Date.now();
    await sql(
      "UPDATE alerts SET readAt=? WHERE recipient=? AND readAt IS NULL AND id IN (" +
        ids.map(() => "?").join(",") +
        ")",
      readAt,
      req.user.id,
      ...ids,
    );
    res.json({ readAt });
  });
  app.get("/api/admin/members/:id", async (req, res) => {
    check(req.user.role === "Admin");
    // Only fetch the selected member's academic details. Keep ID files,
    // private contact fields and sign-in data out of this response.
    const member = await one(
      `SELECT u.id, u.name, u.email, u.active, u.createdAt, u.verification,
              p.faculty, p.programme, p.academicYear,ma.accessMode
       FROM users u LEFT JOIN profiles p ON p.id=u.id LEFT JOIN memberAccess ma ON ma.id=u.id
       WHERE u.id=? AND u.role IN ('Buyer','Seller')`,
      req.params.id,
    );
    check(member, "Member not found.", 404);
    const { id } = member;
    const orders = await sql(
      `SELECT id, title, amount, createdAt, buyer=? AS asBuyer
       FROM purchases WHERE buyer=? OR seller=? ORDER BY createdAt DESC`,
      id,
      id,
      id,
    );
    const requests = await sql(
      `SELECT r.id, r.title, r.kind, r.status, r.createdAt,
              COALESCE(m.code,r.requestedCode) AS code, m.subject, m.faculty, m.year, m.semester,
              r.matchId IS NOT NULL AS hadMatch,
              l.id AS matchId, l.title AS matchTitle, l.price AS matchPrice
       FROM requests r LEFT JOIN modules m ON m.id=r.moduleId
       LEFT JOIN listings l ON l.id=r.matchId AND l.status='Published'
         AND l.moduleId=r.moduleId AND l.kind=r.kind
         AND EXISTS (SELECT 1 FROM users seller WHERE seller.id=l.owner AND seller.active=1)
       WHERE r.buyer=? ORDER BY r.createdAt DESC`,
      id,
    );
    const listings = await sql(
      `SELECT l.id, l.title, l.kind, l.price, l.status, l.createdAt, m.code
       FROM listings l LEFT JOIN modules m ON m.id=l.moduleId
       WHERE l.owner=? AND l.status<>'Deleted' ORDER BY l.createdAt DESC`,
      id,
    );
    res.json({ member, orders, requests, listings });
  });
  app.post("/api/mode", async (req, res) => {
    const role = req.body?.role;
    check(
      isMember(req.user.role) && isMember(role),
      "Only Buyer and Seller modes can be switched.",
    );
    check(
      req.user.access === "Both",
      "Add this role from Profile before switching.",
      403,
    );
    if (role === "Seller") await requestAlerts.catchUp(transaction, req.user.id);
    await req.session.setMode(role);
    res.json({ role });
  });
  app.get("/api/files/:token", async (req, res) => {
    check(
      req.method === "GET",
      "Use the download link to open this file.",
      405,
    );
    const file = files.redeem(req.params.token, req.user.id);
    check(file);
    if (file.listing) recordDownload(res, file.listing, req.user.id);
    if (files.stream) {
      const data = await files.stream(file.key);
      res.attachment("resource.pdf");
      await require("node:stream/promises").pipeline(data, res);
    } else res.download(files.localPath(file.key), "resource.pdf");
  });
  // Short-lived admin review links work for both local and private cloud files.
  app.get("/api/identities/:token", async (req, res) => {
    const ticket = identityTickets.get(req.params.token);
    check(
      req.user.role === "Admin" &&
        ticket?.admin === req.user.id &&
        ticket.session === req.session.reviews &&
        ticket.until > Date.now(),
    );
    identityTickets.delete(req.params.token);
    const pending = await pendingIdentity(ticket.member);
    check(pending && identityVersion(pending) === ticket.version);
    const { type, filename } = identityInfo(ticket.key);
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Content-Disposition", 'attachment; filename="' + filename + '"');
    res.type(type);
    serveReview(
      req,
      res,
      "identity:" + ticket.member,
      ticket.version,
      await files.read(ticket.key),
    );
  });
  app.get("/api/preview/:id", async (req, res) => {
    const user = req.user;
    const x = await one(
      `SELECT l.owner,l.price,l.status,l.fileKey,l.proofKey,u.active,CASE WHEN l.price=0 OR p.amount>0 THEN p.id END AS purchase
       FROM listings l JOIN users u ON u.id=l.owner
       LEFT JOIN purchases p ON p.listing=l.id AND p.buyer=?
       WHERE l.id=?`,
      user.id,
      req.params.id,
    );
    check(x?.fileKey);
    const admin = user.role === "Admin";
    const own = user.id === x.owner;
    const proof = req.query.proof === "1";
    check(!proof || (admin && x.proofKey));
    check(
      admin ||
        own ||
        (x.status === "Published" && x.active) ||
        (x.status === "Deleted" && x.purchase),
    );
    res.type("application/pdf").set({
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": 'inline; filename="resource.pdf"',
    });
    if (proof) {
      const data = await files.read(x.proofKey);
      return serveReview(
        req,
        res,
        "permission:" + req.params.id,
        x.proofKey,
        data,
      );
    }
    return sendPdf(
      res,
      files,
      x.fileKey,
      !(admin || own || !x.price || x.purchase),
      check,
    );
  });
  app.post("/api/:action", uploads.authorize, upload, uploads.inspect, async (req, res) => {
    let message;
    res.once("finish", () => {
      if (res.statusCode >= 300) return;
      if (["listing","delete","approve","module","report","resolve","toggleMember"].includes(req.params.action))
        catalogueVersion = crypto.randomUUID();
      if (["request","recheck","declineMatch","close","suggest"].includes(req.params.action))
        requestVersion = crypto.randomUUID();
    });
    const u = req.user,
      b = req.body || {},
      id = b.id || "",
      admin = u.role === "Admin",
      seller = u.role === "Seller",
      buyer = u.role === "Buyer";
    const x = await one("SELECT * FROM listings WHERE id=?", id);
    const r = await one("SELECT * FROM requests WHERE id=?", id);
    function text(k, n = 180) {
      const t = String(b[k] || "").trim();
      check(
        t && t.length <= n,
        "Check " + k + " (maximum " + n + " characters).",
        400,
      );
      return t;
    }
    let pageCount = x?.pageCount ?? null;
    async function pdf(k) {
      let f = req.files?.[k]?.[0];
      check(
        f?.buffer.subarray(0, 5).toString() === "%PDF-",
        k === "proof"
          ? "Attach the written permission as a PDF."
          : "Attach the study resource as a PDF.",
        400,
      );
      try {
        const { PDFDocument } = require("pdf-lib");
        const doc = await PDFDocument.load(f.buffer, { updateMetadata: false });
        if (doc.getPageCount() > 0) {
          if (k === "pdf") pageCount = doc.getPageCount();
          return f.buffer;
        }
      } catch {
        // An unreadable or encrypted upload must not become a broken listing.
      }
      check(
        false,
        "Choose a readable PDF with at least one page and no password.",
        400,
      );
    }
    const available =
      x?.status === "Published" &&
      (await one("SELECT id FROM users WHERE id=? AND active=1", x.owner));
    // A student may request a module that is still missing from the directory.
    const newCode =
      req.params.action === "request" &&
      !b.moduleId &&
      typeof b.requestedCode === "string"
        ? b.requestedCode.toUpperCase().replace(/[ -]/g, "")
        : "";
    if (newCode)
      check(
        /^[A-Z]{2,12}[0-9]{2,8}[A-Z]?$/.test(newCode),
        "Enter a module code such as TICT3153.",
        400,
      );
    if (["request", "listing"].includes(req.params.action)) {
      check(
        (b.agree === true || b.agree === "on") &&
          kinds.includes(b.kind) &&
          (newCode ||
            (await one("SELECT id FROM modules WHERE id=?", b.moduleId || ""))),
        "Select a valid module, type and permissions.",
        400,
      );
    }
    switch (req.params.action) {
      case "access": {
        check(isMember(u.role) && typeof b.both === "boolean");
        if (u.access === "Choose") {
          await insert("memberAccess", {
            id: u.id,
            accessMode: b.both ? "Both" : u.role,
          });
        } else {
          check(b.both, "Choose whether to add the other role.", 400);
          await sql(
            "UPDATE memberAccess SET accessMode='Both' WHERE id=?",
            u.id,
          );
        }
        if (b.both || u.role === "Seller") await requestAlerts.catchUp(transaction, u.id);
        break;
      }
      case "avatar": {
        if (b.photo === null) await sql("DELETE FROM avatars WHERE id=?", u.id);
        else {
          check(
            typeof b.photo === "string" &&
              b.photo.length < 64000 &&
              /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(b.photo),
            "Choose a smaller image.",
            400,
          );
          await sql(
            "REPLACE INTO avatars (id,createdAt,photo) VALUES (?,?,?)",
            u.id,
            Date.now(),
            b.photo,
          );
        }
        break;
      }
      case "profile":
        await profiles.update(u, b);
        break;
      case "preferences":
        await profiles.preferences(u, b);
        break;
      case "password": {
        checkAccountField(passwordIssue(b.current));
        checkAccountField(passwordIssue(b.password, true, u.email));
        const old = (await one("SELECT password FROM users WHERE id=?", u.id))
          .password;
        check(
          (await hash(b.current, old.split(":")[0])) === old,
          "The current password is incorrect.",
          400,
        );
        check(
          b.current !== b.password,
          "Choose a different new password.",
          400,
        );
        const changed=await sql(
          "UPDATE users SET password=?,sessionVersion=sessionVersion+1 WHERE id=? AND sessionVersion=? AND active=1",
          await hash(b.password),u.id,req.session.version,
        );
        check((changed.affectedRows ?? changed.changes)===1,"Sign in again before changing the password.",401);

        await req.session.revoke(u.id);
        await req.session.login(u.id,u.role,req.session.version+1);
        break;
      }
      case "verify": {
        check(seller && ["Rejected", "Unverified"].includes(u.verification));
        const reg = text("registration", 90);
        const file = await validateIdentity(
          req.files?.identity?.[0] || req.files?.pdf?.[0],
        );
        check(
          compact(reg).length >= 4 && /^[a-z0-9][a-z0-9 /._-]*$/i.test(reg),
          "Enter the registration number printed on your ID.",
          400,
        );
        check(
          !(await registrationInUse(reg, u.id)),
          "This registration number is already in use. Ask Admin to check your account.",
          409,
        );
        const member = {
          ...u,
          fullName: (await profiles.get(u)).fullName,
          registration: reg,
        };
        const register = await compareStudent(member);
        check(
          register !== "mismatch",
          "The name and registration number do not match the student record. Check your full name in Profile and the number on your ID.",
          422,
        );
        const scan = inspectText(await recognize(file.data, file.type), member);
        check(
          scan.status !== "unreadable" &&
            (scan.status !== "check" ||
              scan.institution ||
              scan.student ||
              scan.registration ||
              scan.fullName),
          "We couldn't read student ID details. Upload a clear student ID showing the university, full name and registration number.",
          422,
        );
        const key = await files.put(file.data, file.ext, file.type);
        try {
          await transaction(async ({sql, insert}) => {
            await insert("identityClaims", {
              id: u.id,
              regHash: fingerprint(compact(reg)),
              fileHash: fingerprint(file.data),
            });
            const result = await sql(
              "UPDATE users SET registration=?,identityKey=?,verification='Pending' WHERE id=? AND verification IN ('Rejected','Unverified')",
              reg,
              key,
              u.id,
            );
            check(
              (result.affectedRows ?? result.changes) === 1,
              "Verification already submitted.",
              409,
            );
            await notifyAdmins({sql, insert}, "seller-submitted",
              u.email + " submitted a student ID for seller approval.");
          });
        } catch (err) {
          await files.remove(key);
          if (
            err.code === "ER_DUP_ENTRY" ||
            err.message.includes("UNIQUE constraint")
          )
            check(
              false,
              "This ID file or registration number is already in use. Ask Admin to check your account.",
              409,
            );
          throw err;
        }
        return res.json({
          message:
            "ID submitted for admin review. " +
            (scan.status === "unavailable"
              ? "Text scanning is unavailable. An admin will check the document manually."
              : scan.status !== "consistent"
                ? "Some card details need a manual check."
                : register === "matched"
                  ? registerFile
                    ? "Student record matched."
                    : "An admin will verify the details."
                  : "An admin will compare your details with a student record."),
        });
      }
      case "identity": {
        check(admin);
        const a = await pendingIdentity(id);
        check(a?.identityKey);
        const token = crypto.randomUUID();
        identityTickets.set(token, {
          session: req.session.reviews,
          version: identityVersion(a),
          key: a.identityKey,
          member: id,
          admin: u.id,
          until: Date.now() + 60000,
        });
        setTimeout(() => identityTickets.delete(token), 60000).unref();
        return res.json({
          url: "/api/identities/" + token,
          fullName: a.fullName || a.name,
          registration: a.registration,
          ...identityInfo(a.identityKey),
        });
      }
      case "screenIdentity": {
        check(admin);
        const record = req.session.reviews.get("identity:" + id);
        const a = await pendingIdentity(id);
        check(
          a &&
            record &&
            record.receipt === b.receipt &&
            record.version === identityVersion(a),
          "Open the latest student ID first.",
          409,
        );
        if (!record.screening) {
          const data = await files.read(a.identityKey);
          const { type } = identityInfo(a.identityKey);
          const result = inspectText(await recognize(data, type), a);
          result.duplicate =
            (await registrationInUse(a.registration, id)) ||
            !!(await one(
              "SELECT id FROM identityClaims WHERE fileHash=? AND id<>?",
              fingerprint(data),
              id,
            ));
          result.register = await compareStudent(a);
          result.demoRegister = !registerFile;
          result.blocked =
            result.duplicate || !registerAccepted(result.register);
          record.screening = result;
        }
        return res.json(record.screening);
      }
      case "review": {
        check(admin);
        check(
          b.confirmed === true && ["identity", "permission"].includes(b.type),
          "Confirm the document review.",
          400,
        );
        const key = b.type + ":" + id;
        const record = req.session.reviews.get(key);
        check(
          record && record.receipt === b.receipt,
          "Open this document before confirming the review.",
          409,
        );
        if (b.type === "identity") {
          check(
            record.screening && !record.screening.blocked,
            "Complete the ID checks and resolve student record issues before confirming.",
            409,
          );
          check(
            b.checkedCard === true && b.checkedRecord === true,
            "Check the card format and compare the details with a trusted student record.",
            400,
          );
          const a = await pendingIdentity(id);
          check(
            a && record.version === identityVersion(a),
            "The seller details changed. Review the ID again.",
            409,
          );
        } else {
          check(
            x?.status === "Pending" &&
              x.proofKey &&
              x.proofKey === record.version,
            "The permission file changed. Review the latest file.",
            409,
          );
          check(
            await resaleAllowed(x),
            "The seller must resubmit with permission for resale.",
            409,
          );
          check(
            !x.price || b.resale === true,
            "Check that permission explicitly covers resale.",
            400,
          );
        }
        record.confirmed = true;
        break;
      }
      case "verifyDecision": {
        check(admin);
        check(typeof b.ok === "boolean", "Choose approve or reject.", 400);
        const a = await pendingIdentity(id);
        check(a);
        if (b.ok)
          check(
            registerAccepted(await compareStudent(a)),
            "The student record could not be matched. Review the latest record.",
            409,
          );
        if (b.ok)
          check(
            !(await registrationInUse(a.registration, id)),
            "This registration number needs a duplicate review.",
            409,
          );
        if (b.ok)
          check(
            wasReviewed(req, "identity:" + id, identityVersion(a)),
            "Review and confirm this student's ID before approval.",
            409,
          );
        const status = b.ok ? "Verified" : "Rejected",
          reason = b.ok ? "" : text("reason");
        // A verification decision and its private notification must commit together.
        await transaction(async ({ sql, insert }) => {
          const result = await sql(
            `UPDATE users SET identityKey=NULL,verification=?
           WHERE id=? AND verification='Pending' AND identityKey=? AND registration=?
             AND COALESCE((SELECT fullName FROM profiles WHERE id=?),name)=?`,
            status,
            id,
            a.identityKey,
            a.registration,
            id,
            a.fullName || a.name,
          );
          check(
            (result.affectedRows ?? result.changes) === 1,
            "This submission changed. Refresh Approvals.",
            409,
          );
          await cleanup.enqueue(insert,a.identityKey);
          await approvals.record({sql,insert}, u, {id}, b.ok, reason);
          if (!b.ok) await sql("DELETE FROM identityClaims WHERE id=?", id);
          await insert("alerts", {
            recipient: id,
            kind: b.ok ? "seller-approved" : "seller-rejected",
            message: b.ok
              ? "Your seller account has been approved. You can now upload and sell notes."
              : "Your seller verification was declined. Reason: " + reason,
          });
        });
        req.session.reviews.delete("identity:" + id);
        await cleanup.run();
        break;
      }
      case "listing": {
        check(seller && u.verification === "Verified");
        if (id)
          check(
            x?.owner === u.id &&
              !["Hidden", "Deleted", "Removed"].includes(x.status) &&
              x.kind === b.kind,
          );
        const title = text("title"),
          desc = text("description", 2000),
          price = Number(b.price),
          book = b.kind === "Book",
          paper = b.kind.includes("paper");
        check(
          Number.isInteger(price) && price >= 0 && price < 1000000,
          "Invalid price.",
          400,
        );
        const requestId = id ? x.requestId : b.requestId || null;
        if (requestId) {
          const target = await one("SELECT * FROM requests WHERE id=?",requestId);
          check(target && target.buyer !== u.id && target.kind === b.kind &&
            target.moduleId === b.moduleId && (id || target.status === "Open"),
            "This request is unavailable or the module or type has changed. Check Requests.",409);
        }
        const pickup = book ? text("pickup") : "";
        const paidPaper = paper && price > 0;
        if (paidPaper)
          check(
            b.resale === true || b.resale === "on",
            "Confirm that the rights holder explicitly permits resale of this paper.",
            400,
          );
        const proof = paper ? await pdf("proof") : null;
        const bytes = !book && !x?.fileKey ? await pdf("pdf") : null;
        if (bytes && req.files?.pdf?.[0]?.original)
          await checkUpload(req.files.pdf[0].original, u, title);
        const digest = bytes ? await checkUpload(bytes, u, title) : null;
        const fileKey = bytes ? await files.put(bytes) : x?.fileKey || null;
        const proofKey = paper ? await files.put(proof) : null;
        const row = {
          title,
          description: desc,
          price,
          pickup,
          kind: b.kind,
          moduleId: b.moduleId,
          owner: u.id,
          status: paper ? "Pending" : "Published",
          fileKey,
          proofKey,
          pageCount,
        };
        try {
          row.id = await transaction(async ({sql, insert}) => {
            if (paidPaper)
              await insert("resaleDeclarations", {id: proofKey, seller: u.id, price});
            if (!id) {
              const listing = await insert("listings", {...row,requestId});
              if (digest) await insert("pdfClaims", {id: listing, digest});
              if (paper) await insert("paperSubmissions", {id:listing,seller:u.id});
              if (!paper) {
                const matched = await requestAlerts.published({sql,insert}, {...row,id:listing,requestId});
                check(!requestId || matched,"This request already has a response or has closed. Check Requests.",409);
              }
              return listing;
            }
            await sql(
              "UPDATE listings SET title=?,description=?,price=?,pickup=?,kind=?,moduleId=?,owner=?,status=?,fileKey=?,proofKey=?,pageCount=? WHERE id=?",
              ...Object.values(row),
              id,
            );
            if (paper) {
              await sql("DELETE FROM paperSubmissions WHERE id=?", id);
              await insert("paperSubmissions", {id,seller:u.id});
            }
            await activity.record(insert,"listings",id,
              (paper ? "Resubmitted for review" : "Updated") + " · " + row.title);
            if (x.moduleId !== row.moduleId) {
              await sql("UPDATE requests SET matchId=NULL WHERE matchId=? AND status='Open'",id);
            }
            if (!paper && (x.moduleId !== row.moduleId || x.title !== row.title))
              await requestAlerts.published({sql,insert}, {...row,id,requestId});
            return id;
          });
        } catch (err) {
          if (bytes) await files.remove(fileKey);
          if (proofKey) await files.remove(proofKey);
          // Another seller may have committed the same PDF during storage.
          if (bytes && (err.code === "ER_DUP_ENTRY" || err.message.includes("UNIQUE constraint")))
            await checkUpload(bytes, u, title);
          throw err;
        }
        if (id && x.proofKey) await files.remove(x.proofKey);
        message = paper ? "Submitted for review. Your paper will appear in Explore after approval."
          : "Published. Your listing is now in Explore.";
        break;
      }
      case "delete":
        check(x?.owner === u.id && !["Hidden","Deleted"].includes(x.status));
        await transaction(async ({sql,insert}) => {
          await sql("UPDATE listings SET status='Deleted' WHERE id=?", id);
          await sql("UPDATE requests SET matchId=NULL WHERE matchId=? AND status='Open'",id);
          await activity.record(insert,"listings",id,"Deleted by seller");
        });
        break;
      case "approve": {
        check(admin && x?.status === "Pending");
        check(typeof b.ok === "boolean", "Choose approve or reject.", 400);
        if (b.ok) {
          check(
            wasReviewed(req, "permission:" + id, x.proofKey),
            "Review and confirm the written permission before approval.",
            409,
          );
          check(
            await resaleAllowed(x),
            "The seller must resubmit with permission for resale.",
            409,
          );
        }
        const status = b.ok ? "Published" : "Rejected",
          reason = b.ok ? "" : text("reason");
        await transaction(async ({sql,insert}) => {
          const result = await sql(
            "UPDATE listings SET status=? WHERE id=? AND status='Pending' AND proofKey=?",
            status,
            id,
            x.proofKey,
          );
          check(
            (result.affectedRows ?? result.changes) === 1,
            "This submission changed. Refresh Approvals.",
            409,
          );
          await approvals.record({sql,insert},u,x,b.ok,reason);
          await activity.record(insert,"listings",id,b.ok ? "Approved and published" : "Rejected · " + reason);
          if (b.ok) await requestAlerts.published({sql,insert},x);
          await insert("alerts", {recipient:x.owner,message:x.title + " · " + status + " " + reason});
        });
        req.session.reviews.delete("permission:" + id);


        break;
      }
      case "file": {
        const key = b.proof ? x?.proofKey : x?.fileKey;
        check(
          key &&
            (admin ||
              (!b.proof &&
                (x.owner === u.id ||
                  (isMember(u.role) && available && x.price === 0) ||
                  (["Published", "Deleted"].includes(x.status) &&
                    (await one(
                      "SELECT id FROM purchases WHERE buyer=? AND listing=? AND (amount>0 OR ?=0)",
                      u.id,
                      id,
                      x.price,
                    )))))),
        );
        const tracked = isMember(u.role) && x.owner !== u.id && !b.proof;
        const url = await files.link(key, u.id, tracked ? id : null);
        return res.json({ url });
      }
      case "rate":
        check(buyer && available && x.owner !== u.id);
        await transaction((tx) => saveReview(tx, u, b, check));
        break;
      case "addFunds":
        await transaction((tx) => addFunds(tx, u, b, check));
        break;
      case "checkout": {
        check(
          buyer && x?.owner !== u.id && available,
          "Listing changed or unavailable.",
          409,
        );
        const transactionId = await transaction((tx) =>
          mockCheckout({ ...tx, body: b, user: u, listing: x, check }),
        );
        return res.json({ transactionId });
      }
      case "save":
        check(buyer && available);
        if (b.remove)
          await sql(
            "DELETE FROM bookmarks WHERE listing=? AND buyer=?",
            id,
            u.id,
          );
        else await insert("bookmarks", { buyer: u.id, listing: id });
        break;
      case "request": {
        check(buyer);
        const moduleId = newCode
          ? (await one("SELECT id FROM modules WHERE code=?", newCode))?.id
          : b.moduleId;
        const title = text("title");
        const code = newCode || (await one("SELECT code FROM modules WHERE id=?", moduleId)).code;
        await transaction(async ({ sql, insert }) => {
          const requestId = await insert("requests", {
            buyer: u.id,
            title,
            moduleId: moduleId || null,
            requestedCode: moduleId ? null : newCode,
            kind: b.kind,
            status: "Open",
          });
          const request = {id:requestId,buyer:u.id,title,kind:b.kind,moduleId,code};
          if (await requestAlerts.existing({sql,insert},request)) {
            message = "Found a match in Explore. Open it below to check the material.";
            return;
          }
          message = moduleId ? "Request posted. Sellers and admins have been notified."
            : "Request posted. Sellers can respond once an admin adds the module.";
          await requestAlerts.announce({sql,insert},request);
        });
        break;
      }
      case "recheck": {
        check(buyer && r?.buyer === u.id);
        check(r.status === "Open" && r.moduleId,"This request is closed or waiting for its module.",409);
        const matched = await transaction(tx => requestAlerts.existing(tx,r));
        message = matched ? "Found a match in Explore. Open it to review the material."
          : "No new match yet. Your request is still open.";
        break;
      }
      case "suggest": {
        const item = await one(
          "SELECT l.* FROM listings l JOIN users u ON u.id=l.owner WHERE l.id=? AND l.status='Published' AND u.active=1",
          b.listing || "",
        );
        check(
          r?.status === "Open" &&
            item &&
            item.moduleId === r.moduleId &&
            item.kind === r.kind,
        );
        check(
          await transaction(tx => requestAlerts.suggest(tx,item,r)),
          "This suggestion was declined or another match is awaiting review.",
          409,
        );
        break;
      }
      case "declineMatch":
      case "close": {
        const decline = req.params.action === "declineMatch";
        check(r?.buyer === u.id);
        check(
          r.status === "Open" &&
            r.matchId &&
            (b.listing === r.matchId || (!decline && b.listing === undefined)),
          "This match has changed. Refresh your requests.",
          409,
        );
        await transaction(async ({ sql, insert }) => {
          const result = await sql(
            "UPDATE requests SET " +
              (decline ? "matchId=NULL" : "status='Fulfilled'") +
              " WHERE id=? AND buyer=? AND status='Open' AND matchId=?",
            id,
            u.id,
            r.matchId,
          );
          check(
            (result.affectedRows ?? result.changes) === 1,
            "This match has changed. Refresh your requests.",
            409,
          );
          const [item] = await sql("SELECT title FROM listings WHERE id=?",r.matchId);
          await activity.record(insert,"requests",id,
            (decline ? "Match declined" : "Request fulfilled") + (item ? " · " + item.title : ""));
          if (decline) {
            await insert("declinedMatches", {requestId:id, listing:r.matchId});
            const [module] = await sql("SELECT code FROM modules WHERE id=?",r.moduleId);
            if (module) await requestAlerts.announce({sql,insert},{...r,code:module.code});
          }
        });
        break;
      }
      case "report": {
        check(
          (available && x.owner !== u.id) ||
            (r?.status === "Open" && r.buyer !== u.id),
        );
        const category = x ? "listings" : "requests";
        const reason = text("reason");
        await transaction(async ({sql,insert}) => {
          await insert("reports", {author:u.id,target:id,reason,category,status:"Pending"});
          await sql("UPDATE " + category + " SET status='Hidden' WHERE id=?", id);
          await activity.record(insert,category,id,"Hidden for report review");
        });
        break;
      }
      case "resolve": {
        check(admin);
        await transaction(async ({sql,insert,lock}) => {
          const [report] = await sql(
            "SELECT * FROM reports WHERE id=? AND status='Pending'" + lock,id);
          check(report);
          const table = report.category === "requests" ? "requests" : "listings";
          const guest = report.author === "guest";
          const outcome = b.ok ? (guest ? "Dismissed" : "Restored") : "Removed";
          if (!guest || !b.ok) {
            const result = await sql(
              "UPDATE " + table + " SET status=? WHERE id=? AND status=?",
              b.ok ? (table === "requests" ? "Open" : "Published") : "Removed",
              report.target,guest ? "Published" : "Hidden");
            if (result.affectedRows ?? result.changes)
              await activity.record(insert,table,report.target,outcome + " after report review");
          }
          await sql("UPDATE reports SET status=? WHERE id=?",outcome,id);
          await activity.record(insert,"reports",id,outcome + " by " + u.name);
        });
        break;
      }
      case "adminResetPassword": {
        check(admin);
        const account = await one("SELECT id,email FROM users WHERE id=? AND active=1 AND role IN ('Buyer','Seller')", id);
        check(account, "Active student account required.", 404);
        checkAccountField(passwordIssue(b.password, true, account.email));
        await sql("UPDATE users SET password=?,sessionVersion=sessionVersion+1 WHERE id=? AND active=1 AND role IN ('Buyer','Seller')", await hash(b.password), id);

        await req.session.revoke(id);
        message = "Password reset. Existing sessions have been revoked.";
        break;
      }
      case "toggleMember":
        check(admin);
        const toggled=await sql(
          "UPDATE users SET active=1-active,sessionVersion=sessionVersion+1 WHERE id=? AND role IN ('Seller','Buyer')",
          id,
        );
        if (toggled.affectedRows ?? toggled.changes) {
          await req.session.revoke(id);

        }
        break;
      case "requestModule": {
        check(seller && u.verification === "Verified");
        const code = text("code",32).toUpperCase().replace(/[ -]/g,"");
        check(/^[A-Z]{2,12}[0-9]{2,8}[A-Z]?$/.test(code),"Enter a full module code such as TICT3153.",400);
        check(!(await one("SELECT id FROM modules WHERE code=?",code)), "This module is already listed.",409);
        await transaction(async ({sql,insert}) => {
          const admins = await sql("SELECT id FROM users WHERE active=1 AND role='Admin'");
          check(admins.length,"No administrator is available. Try again later.",503);
          for (const {id} of admins)
            await requestAlerts.deliver(insert,{id:requestAlerts.noticeId(id,"module:"+code),
              recipient:id,kind:"module-suggestion",message:code});
        });
        message = code + " is awaiting an admin. Keep this page open to finish your upload when it’s added.";
        break;
      }
      case "module": {
        check(admin);
        check(
          require("../database/faculties.json").includes(b.faculty),
          "Choose a listed faculty.",
          400,
        );
        const code = text("code", 32).toUpperCase().replace(/[ -]/g, "");
        check(code.length > 0, "Enter the module code.", 400);
        check([1,2,3,4].includes(Number(b.year)) && [1,2].includes(Number(b.semester)),
          "Choose a year from 1 to 4 and semester 1 or 2.",400);
        await transaction(async ({ insert, sql }) => {
          const moduleId = await insert("modules", {
            code,
            subject: text("subject", 120),
            faculty: text("faculty", 100),
            year: Number(b.year),
            semester: Number(b.semester),
          });
          const waiting = await sql(
            "SELECT id,buyer,title,kind FROM requests WHERE status='Open' AND moduleId IS NULL AND requestedCode=?", code);
          await sql(
            "UPDATE requests SET moduleId=?,requestedCode=NULL WHERE moduleId IS NULL AND requestedCode=?",
            moduleId,
            code,
          );
          for (const request of waiting) {
            await activity.record(insert,"requests",request.id,"Module added · " + code);
            await insert("alerts",{recipient:request.buyer,kind:"module-ready",
              message:code + " was added. Sellers can now respond to “" + request.title + "”."});
            await requestAlerts.announce({sql,insert},{...request,code,moduleId},true);
          }
        });
        break;
      }
      default:
        check(false, "Unknown action", 404);
    }
    res.json(message ? {message} : {});
  });
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (
      err.code === "ER_DUP_ENTRY" ||
      err.message.includes("UNIQUE constraint")
    )
      return res.status(409).json({
        error: req.path === "/api/auth" ? duplicateEmail : "Already recorded.",
      });
    if (!err.status) console.error("NoteNest API", req.route?.path, err.code || err.name);
    res.status(err.status || 500).json({
      error: err.status
        ? err.message
        : "Could not complete this action. Check file size and configuration.",
    });
  });
  await cleanup.start();
  return app;
}
module.exports = create;
if (require.main === module) {
  const env = process.env;
  if (process.argv.includes("--hosted")) env.NODE_ENV = "production";
  const liveSite = hosting.hosted(env);
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Invalid PORT.");
  if (liveSite) hosting.prepareContainer(env);
  create()
    .then((app) => {
      const server = app.listen(port, liveSite ? "0.0.0.0" : "127.0.0.1", () =>
        console.log(
          liveSite
            ? "NoteNest hosted demo listening on port " + port
            : "NoteNest running on http://127.0.0.1:" + port,
        ),
      );
      let closing = false;
      const shutdown = () => {
        if (closing) return;
        closing = true;
        server.close(async () => {
          await app.locals.close();
          process.exit(0);
        });
      };
      process.once("SIGTERM",shutdown);
      process.once("SIGINT",shutdown);
    })
    .catch((error) => {
      // Never print a connection string or admin credentials to hosting logs.
      console.error(
        "Could not start NoteNest.",
        liveSite ? error.code || error.name : error.message,
      );
      process.exit(1);
    });
}
