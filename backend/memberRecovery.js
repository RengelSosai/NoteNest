const crypto = require("node:crypto");
const { canonicalEmail, emailIssue, passwordIssue } = require("../shared/accountValidation");
const { mailer } = require("./mail");

module.exports = ({ app, env, isHosted, one, sql, hash, check, sendMail = mailer(env) }) => {
  const pending = new Map(), limits = new Map();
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

  app.post("/api/recover", async (req, res) => {
    const email = canonicalEmail(req.body?.email);
    const admin = req.body?.admin === true;
    const issue = emailIssue(email);
    check(!issue,issue,400);
    const url = resetURL();
    check(url && (local || sendMail), "Email recovery is unavailable. Please contact the site administrator.", 503);
    limit("send:"+req.ip, 15, 10*minute);
    limit("email:"+email, 1, minute);
    for (const [key,entry] of pending) if (entry.until <= Date.now()) pending.delete(key);
    const account = await one("SELECT id,role,sessionVersion FROM users WHERE email=? AND active=1",email);
    if (account && (account.role === "Admin") === admin && (!admin || email === canonicalEmail(env.ADMIN_EMAIL))) {
      check(pending.size < 5000, "Please try again later.", 429);
      for (const [key,entry] of pending) if (entry.id === account.id) pending.delete(key);
      const token = crypto.randomBytes(32).toString("hex");
      const key = digest(token);
      pending.set(key, {...account, until: Date.now()+15*minute});
      url.hash = "reset-password?token=" + token + (admin ? "&admin=1" : "");
      if (local) console.log("[Private local reset link] " + url.href);
      else {
        // The same response is returned independently of the account and mail provider.
        Promise.resolve().then(() => sendMail(email, "Reset your NoteNest password",
          "Open this link within 15 minutes to reset your password.\n\n" + url.href +
          "\n\nIf you did not request this, ignore this email.")).catch(() => {
          pending.delete(key);
          console.error("Password reset email delivery failed.");
        });
      }
    }
    res.json({local, message:local ? "Open the private reset link in the terminal running NoteNest."
      : "If your account exists, check your inbox and spam folder for a reset link."});
  });

  app.post("/api/reset", async (req, res) => {
    limit("reset:"+req.ip, 30, 10*minute);
    const {token,password,admin} = req.body || {};
    check(typeof token === "string" && /^[a-f0-9]{64}$/.test(token), expired, 400);
    const key = digest(token), entry = pending.get(key);
    check(entry && entry.until > Date.now() && (entry.role === "Admin") === (admin === true), expired, 400);
    const account = await one("SELECT email FROM users WHERE id=? AND active=1 AND sessionVersion=? AND role=?",
      entry.id, entry.sessionVersion, entry.role);
    check(account, expired, 400);
    const issue = passwordIssue(password,true,account.email);
    check(!issue,issue,400);
    const encoded = await hash(password);
    check(pending.get(key) === entry && entry.until > Date.now(), expired, 400);
    pending.delete(key);
    const changed = await sql("UPDATE users SET password=?,sessionVersion=sessionVersion+1 WHERE id=? AND sessionVersion=? AND active=1 AND role=?",
      encoded, entry.id, entry.sessionVersion, entry.role);
    check((changed.affectedRows ?? changed.changes) === 1, expired, 400);
    await req.session.revoke(entry.id);
    res.json({message:"Password reset. Log in with your new password."});
  });
};
