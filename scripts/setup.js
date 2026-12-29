const fs = require("node:fs");
const crypto = require("node:crypto");
const { parseEnv } = require("node:util");
if (!fs.existsSync(".env")) {
  const password = crypto.randomBytes(18).toString("base64url");
  fs.writeFileSync(".env",
    "ADMIN_EMAIL=admin@notenest.test\nADMIN_PASSWORD=" + password +
    "\nLOCAL_RECOVERY=0\nRECOVERY_MODE=demo\n", { flag:"wx",mode:0o600 });
  console.log("Local admin · admin@notenest.test · password in your private .env file.");
}
const values = parseEnv(fs.readFileSync(".env","utf8"));
const settings = {...values,...process.env};
if (settings.NODE_ENV !== "production" && !settings.RAILWAY_PROJECT_ID) {
  if (process.platform!=="win32") fs.chmodSync(".env",0o600);
}
