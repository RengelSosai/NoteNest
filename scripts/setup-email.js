const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { parseEnv } = require("node:util");
const { createInterface } = require("node:readline/promises");
const { Writable } = require("node:stream");
const { canonicalEmail, emailIssue } = require("../shared/accountValidation");
const { mailTransport } = require("../backend/signInSecurity");

// Keep arbitrary unrelated settings, including custom storage and antivirus options.
function applySettings(original, updates) {
  const current=parseEnv(original);
  const keys = new Set([...Object.keys(updates),"ADMIN_TOTP_SECRET"]);
  const lines=original.split(/\r?\n/).filter(line=>{
    const key=line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=/)?.[1];
    return !keys.has(key);
  });
  const result=lines.join("\n").trimEnd()+"\n"+
    Object.entries(updates).map(([key,value])=>key+"="+JSON.stringify(value)).join("\n")+"\n";
  const parsed=parseEnv(result);
  for (const [key,value] of Object.entries({...current,...updates})) {
    if (key!=="ADMIN_TOTP_SECRET" && parsed[key]!==value)
      throw Error("Cannot update this .env format safely. Follow SECURITY-SETUP.md to configure mail manually.");
  }
  return result;
}

async function configure({ask, verify=async settings=>mailTransport(settings).verify()}) {
  const file=path.resolve(".env");
  const original=fs.existsSync(file)?fs.readFileSync(file,"utf8"):"";
  const current=parseEnv(original);
  if (current.NODE_ENV==="production" || current.RAILWAY_PROJECT_ID ||
      process.env.NODE_ENV==="production" || process.env.RAILWAY_PROJECT_ID)
    throw Error("Set the email settings through your hosting provider.");
  const sender=canonicalEmail(await ask("Gmail address that will send the codes: "));
  if (emailIssue(sender) || !sender.endsWith("@gmail.com"))
    throw Error("Enter a Gmail address. For other providers use SECURITY-SETUP.md.");
  const previous=canonicalEmail(current.ADMIN_EMAIL);
  const fixed=previous && previous!=="admin@notenest.test";
  const admin=fixed ? previous : canonicalEmail(await ask(
    "Admin login email (press Enter to use the same Gmail address): ")) || sender;
  if (emailIssue(admin) || admin.endsWith(".test"))
    throw Error("The admin needs a real inbox. Check ADMIN_EMAIL in .env.");
  const dbPath=path.resolve(current.DATA_DIR||"data","notenest.db");
  if (!current.MYSQL_URL && fs.existsSync(dbPath)) {
    const { DatabaseSync }=require("node:sqlite");
    const db=new DatabaseSync(dbPath,{readOnly:true});
    try {
      const row=db.prepare("SELECT role FROM users WHERE email=?").get(admin);
      if (row && row.role!=="Admin")
        throw Error("That address is a student account. Run setup again and choose another admin email.");
      const account=db.prepare("SELECT email FROM users WHERE role='Admin'").get();
      if (account && account.email!=="admin@notenest.test" && account.email!==admin)
        throw Error("Keep the existing admin address in ADMIN_EMAIL before setting up Gmail.");
    } finally { db.close(); }
  }
  const password=(await ask("Google app password (hidden, 16 letters): ",true)).replace(/\s/g,"");
  if (!/^[a-zA-Z0-9]{16}$/.test(password))
    throw Error("Use the 16-character app password from Google. Never enter your regular Gmail password.");
  const settings={
    ADMIN_EMAIL:admin,
    SMTP_HOST:"smtp.gmail.com",SMTP_PORT:"465",SMTP_USER:sender,
    SMTP_FROM:sender,SMTP_PASSWORD:password,LOCAL_EMAIL_DEMO:"0",LOCAL_RECOVERY:"0",
  };
  if (!current.ADMIN_PASSWORD) settings.ADMIN_PASSWORD=crypto.randomBytes(18).toString("base64url");
  const updated=applySettings(original,settings);
  try { await verify(settings); }
  catch { throw Error("Gmail did not confirm the connection. Check the internet, Gmail address and Google app password. No settings changed."); }
  if ((fs.existsSync(file)?fs.readFileSync(file,"utf8"):"")!==original)
    throw Error("Your settings changed during setup. Please run it again.");
  const temp=file+"."+crypto.randomUUID()+".tmp";
  fs.writeFileSync(temp,updated,{mode:0o600,flag:"wx"});
  try { fs.renameSync(temp,file); }
  catch (error) { fs.unlinkSync(temp); throw error; }
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw Error("Run npm run setup:email in a private interactive terminal.");
  console.log("NoteNest email setup for Gmail\nStop the web server first. You need a Google app password from https://myaccount.google.com/apppasswords");
  console.log("This replaces local practice mode. Use a separate admin address from your student accounts.");
  let hidden=false;
  const output=new Writable({write(chunk,encoding,done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  }});
  const rl=createInterface({input:process.stdin,output,terminal:true,historySize:0});
  rl.on("SIGINT",()=>{rl.close();process.exitCode=1;});
  async function ask(prompt,mask=false) {
    if (!mask) return rl.question(prompt);
    process.stdout.write(prompt);
    hidden=true;
    try { return await rl.question(""); }
    finally { hidden=false; process.stdout.write("\n"); }
  }
  try { await configure({ask}); } finally {rl.close();}
  console.log("Gmail connection verified. Run npm start. Use ADMIN_EMAIL and your existing NoteNest password. New installs have an initial ADMIN_PASSWORD in .env.");
}
if (require.main===module) main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={applySettings,configure};
