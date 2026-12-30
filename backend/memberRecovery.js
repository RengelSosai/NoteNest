const crypto = require("node:crypto");
const { canonicalEmail, emailIssue, passwordIssue } = require("../shared/accountValidation");
const { mailer } = require("./mail");

module.exports = ({ app, env, isHosted, one, sql, transaction, notifyAdmins, hash, check, sendMail = mailer(env) }) => {
  const limits = new Map();
  const local = !isHosted && !sendMail && !env.SMTP_HOST && !env.BREVO_API_KEY &&
    (env.RECOVERY_MODE === "demo" || env.LOCAL_RECOVERY === "1");
  const digest = value => crypto.createHash("sha256").update(value).digest("hex");
  const expired = "This reset link is invalid or expired. Request a new link.";
  const minute = 60000;

  function limit(key, max, duration) {
    const now = Date.now();
    let counter = limits.get(key);
    if (!counter || counter.until <= now) {
      for (const [id, entry] of limits) if (entry.until <= now) limits.delete(id);
      check(limits.size < 10000, "Please try again later.", 429);
      counter = { count:0, until: now + duration };
      limits.set(key, counter);
    }
    check(++counter.count <= max, "Please wait before trying again.", 429);
  }

  // The origin comes from the operator, never from a request header.
  function resetURL() {
    const host = env.RAILWAY_PUBLIC_DOMAIN;
    const address = env.PUBLIC_APP_URL || (isHosted ? (host && "https://" + host)
      : "http://127.0.0.1:" + (env.PORT || 3000));
    let url;
    try { url = new URL(address); } catch { return; }
    if (url.username || url.password) return;
    if (url.protocol === "https:" || (!isHosted && url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname))) return new URL("/",url);
  }

  const day = 24*60*minute;
  const origin = resetURL();
  const direct = !!(origin && (local || sendMail));
  require("./recoveryKey")({app,origin,one,transaction,check,hash,limit});
  const options = {
    passkey:!!origin,
    student: direct ? (local ? "local" : "email") : "review",
    admin: direct && (!isHosted || !env.ADMIN_EMAIL?.endsWith(".test"))
      ? (local ? "local" : "email") : "owner",
  };

  function makeLink(admin) {
    check(origin, "Set PUBLIC_APP_URL to the website's HTTPS address before creating a link.", 503);
    const url = new URL(origin);
    const token = crypto.randomBytes(32).toString("hex");
    url.hash = "reset-password?token=" + token + (admin ? "&admin=1" : "");
    return {link:url.href, digest:digest(token), expires:Date.now()+15*minute};
  }

  // Keep one row per user. Repeated public requests must never cancel a link
  // already issued by the administrator or fill their inbox with duplicates.
  async function record(email, admin, manual) {
    return transaction(async ({sql,insert,lock}) => {
      const [account] = await sql(
        "SELECT id,email,role,sessionVersion FROM users WHERE email=? AND active=1" + lock,email);
      if (!account || canonicalEmail(account.email)!==email || (admin ? account.role!=="Admin" || email!==canonicalEmail(env.ADMIN_EMAIL)
                            : !["Buyer","Seller"].includes(account.role))) return;
      const {id,sessionVersion} = account;
      if (manual && (await sql(
        "SELECT id FROM passwordResets WHERE id=? AND sessionVersion=? AND requestId IS NOT NULL AND createdAt>?",
        id,sessionVersion,Date.now()-day)).length) return;
      await sql("DELETE FROM passwordResets WHERE id=?",id);
      if (manual) {
        await insert("passwordResets",{id,sessionVersion,requestId:crypto.randomUUID()});
        await notifyAdmins({sql,insert},"password-reset",
          account.email + " requested a password reset. Verify the student's identity before creating a link.");
        return;
      }
      const ticket = makeLink(admin);
      await insert("passwordResets",{id,sessionVersion,digest:ticket.digest,expires:ticket.expires});
      return {...ticket,email:account.email};
    });
  }

  app.post("/api/recover", async (req, res) => {
    const email = canonicalEmail(req.body?.email);
    const admin = req.body?.admin === true;
    const issue = emailIssue(email);
    check(!issue,issue,400);
    const mode = admin ? options.admin : options.student;
    check(mode !== "owner", "Contact the site owner to restore administrator access.", 409);
    limit("send:"+req.ip, 15, 10*minute);
    limit("email:"+email, 1, minute);
    const ticket = await record(email,admin,mode==="review");
    if (mode==="review") {
      return res.json({review:true,message:"If this address is registered, the admin will review your request and email a one-time link to that address."});
    }
    if (ticket) {
      if (local) console.log("[Private local reset link] " + ticket.link);
      else {
        Promise.resolve().then(() => sendMail(ticket.email, "Reset your NoteNest password",
          "Open this link within 15 minutes to reset your password.\n\n" + ticket.link +
          "\n\nIf you did not request this, ignore this email.")).catch(async () => {
          console.error("Password reset email delivery failed.");
          // Do not reopen an expired request or invalidate a newer link.
          await transaction(async tx=>{
            if (admin) return tx.sql("DELETE FROM passwordResets WHERE digest=?",ticket.digest);
            const changed = await tx.sql(
              "UPDATE passwordResets SET requestId=?,digest=NULL,expires=NULL WHERE digest=? AND expires>?",
              crypto.randomUUID(),ticket.digest,Date.now());
            if ((changed.affectedRows ?? changed.changes)===1) {
              await notifyAdmins(tx,"password-reset",
                "Email delivery failed for "+ticket.email+". Review the reset request and send a new link privately.");
            }
          }).catch(()=>console.error("Could not record password recovery failure."));
        });
      }
    }
    res.json({local, message:local ? "Open the private reset link in the terminal running NoteNest."
      : "If this address is registered, check your email and spam folder for a one-time reset link."});
  });

  const openRequests = ` FROM passwordResets p JOIN users u ON p.id=u.id
    WHERE p.requestId IS NOT NULL AND p.sessionVersion=u.sessionVersion
    AND u.active=1 AND u.role IN ('Buyer','Seller') AND p.createdAt>?`;
  async function requests() {
    return sql("SELECT p.requestId,p.createdAt,p.expires,u.name,u.email" +
      openRequests + " ORDER BY p.createdAt DESC",Date.now()-day);
  }

  // Only the signed-in reviewer may see a newly generated URL. Neither the
  // notification nor the dashboard stores it. It never goes to the requester.
  app.post("/api/admin/recovery", async (req,res) => {
    check(req.user?.role==="Admin");
    const {requestId,action,verified} = req.body || {};
    check(typeof requestId==="string" && requestId.length===36 &&
      (action==="dismiss" || (action==="issue" && verified===true)),
      "Verify the student's identity first.",400);
    const result = await transaction(async ({sql,lock}) => {
      const [entry] = await sql("SELECT p.id,u.email" + openRequests + " AND p.requestId=?" + lock,
        Date.now()-day,requestId);
      check(entry,"This request is closed or expired. Refresh Users.",409);
      if (action==="dismiss") {
        await sql("DELETE FROM passwordResets WHERE id=?",entry.id);
        return {message:"Password reset request closed."};
      }
      const ticket = makeLink(false);
      await sql("UPDATE passwordResets SET digest=?,expires=? WHERE id=?",
        ticket.digest,ticket.expires,entry.id);
      return {link:ticket.link,expires:ticket.expires,email:entry.email};
    });
    res.json(result);
  });

  app.post("/api/reset", async (req, res) => {
    limit("reset:"+req.ip, 30, 10*minute);
    const {token,password,admin} = req.body || {};
    check(typeof token==="string" && /^[a-f0-9]{64}$/.test(token),expired,400);
    const key = digest(token);
    const account = await one(`SELECT u.id,u.email,u.sessionVersion,u.role
      FROM users u JOIN passwordResets p ON u.id=p.id
      WHERE p.digest=? AND p.expires>? AND u.active=1 AND u.sessionVersion=p.sessionVersion`,
      key,Date.now());
    check(account && (account.role==="Admin")===(admin===true),expired,400);
    const issue = passwordIssue(password,true,account.email);
    check(!issue,issue,400);
    const encoded = await hash(password);
    // Recheck expiry and session version after hashing. Claim the token and
    // change the password in one transaction, including concurrent submissions.
    await transaction(async ({sql,lock}) => {
      const [current]=await sql("SELECT id FROM users WHERE id=? AND active=1 AND sessionVersion=?"+lock,
        account.id,account.sessionVersion);
      check(current,expired,400);
      const used = await sql("DELETE FROM passwordResets WHERE id=? AND digest=? AND expires>?",
        account.id,key,Date.now());
      check((used.affectedRows ?? used.changes)===1,expired,400);
      await sql("UPDATE users SET password=?,sessionVersion=sessionVersion+1 WHERE id=?",encoded,account.id);
    });
    await req.session.revoke(account.id);
    res.json({message:"Password reset. Log in with your new password."});
  });
  return {options,requests};
};
