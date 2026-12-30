const path = require("node:path");
const fs = require("node:fs");
const { emailIssue, passwordIssue } = require("../shared/accountValidation");

function hosted(env) {
  return env.NODE_ENV === "production" || !!env.RAILWAY_PROJECT_ID;
}

function hostingDirectory(env) {
  if (!hosted(env)) return path.resolve(env.DATA_DIR || "data");
  if (
    emailIssue(env.ADMIN_EMAIL) ||
    (!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(env.NOTENEST_ADMIN_HASH || "") &&
      ((env.ADMIN_PASSWORD?.length || 0) < 16 || passwordIssue(env.ADMIN_PASSWORD, true, env.ADMIN_EMAIL)))
  )
    throw Error(
      "Configure ADMIN_EMAIL and a unique ADMIN_PASSWORD of at least 16 characters in the service settings.",
    );
  const external = env.MYSQL_URL && env.S3_BUCKET;
  const mount = env.RAILWAY_VOLUME_MOUNT_PATH;
  if (env.RAILWAY_PROJECT_ID && !mount && !external)
    throw Error(
      "Attach permanent storage to this Railway service at /data before starting NoteNest.",
    );
  if (!mount && !external && !env.DATA_DIR)
    throw Error(
      "Set DATA_DIR to a persistent directory before starting the hosted demo.",
    );
  const dir = mount
    ? path.join(mount, "notenest")
    : path.resolve(env.DATA_DIR || "data");
  if (!path.isAbsolute(dir)) throw Error("Use an absolute volume path.");
  const webRoot = path.resolve(__dirname, "../frontend/public");
  const rel = path.relative(webRoot, dir);
  if (
    !rel ||
    (!path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep))
  )
    throw Error("Store data outside the public web directory.");
  return dir;
}

// One instance with a private volume. No user uploads belong in the web root.
function prepareContainer(env) {
  const dir = hostingDirectory(env);
  if (process.getuid?.() === 0 && env.NOTENEST_CONTAINER === "1") {
    process.umask(0o077);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (!fs.lstatSync(dir).isDirectory())
      throw Error("Invalid data directory.");
    fs.chownSync(dir, 1000, 1000);
    process.setgroups([]);
    process.setgid(1000);
    process.setuid(1000);
  }
}
function protect(app) {
  app.disable("x-powered-by");
  // Hosted behind one HTTPS reverse proxy. Keep the container port private.
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
      "X-Robots-Tag": "noindex, nofollow",
      "Strict-Transport-Security": "max-age=31536000",
      "Content-Security-Policy":
        "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; font-src 'self' blob: data:; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
    if (!req.secure && req.path !== "/healthz")
      return res
        .status(403)
        .json({ error: "Open NoteNest using its HTTPS link." });
    next();
  });
  const attempts = new Map();
  app.post(["/api/auth", "/api/password"], (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    let entry = attempts.get(key);
    if (!entry || entry.until <= now) {
      for (const [ip, data] of attempts)
        if (data.until <= now) attempts.delete(ip);
      if (attempts.size >= 10000)
        return res.status(429).json({ error: "Please try again later." });
      entry = { count: 0, until: now + 600000 };
      attempts.set(key, entry);
    }
    if (++entry.count > 30)
      return res
        .set("Retry-After", String(Math.ceil((entry.until - now) / 1000)))
        .status(429)
        .json({ error: "Too many attempts. Please wait a few minutes." });
    res.once("finish", () => {
      if (res.statusCode < 400 && !req.body?.register) entry.count--;
    });
    next();
  });
}
module.exports = { hosted, hostingDirectory, prepareContainer, protect };
