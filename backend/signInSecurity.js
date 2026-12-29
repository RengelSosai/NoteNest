const { randomInt, timingSafeEqual } = require("node:crypto");
const { createTransport } = require("nodemailer");
const { emailIssue, canonicalEmail } = require("../shared/accountValidation");

const minute = 60_000;

function mailTransport(env) {
  const port = Number(env.SMTP_PORT || 465);
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD ||
      emailIssue(env.SMTP_FROM) || ![465,587].includes(port)) return null;
  return createTransport({
    host:env.SMTP_HOST, port, secure:port === 465, requireTLS:true,
    auth:{user:env.SMTP_USER, pass:env.SMTP_PASSWORD},
    tls:{minVersion:"TLSv1.2",rejectUnauthorized:true},
    disableFileAccess:true, disableUrlAccess:true,
    connectionTimeout:10000, greetingTimeout:10000, socketTimeout:20000,
  });
}

function mailer(env) {
  const transport = mailTransport(env);
  if (!transport) return null;
  return async (email,code,admin) => {
    await transport.sendMail({
      from:{name:"NoteNest", address:canonicalEmail(env.SMTP_FROM)},
      to:{address:email},
      subject:admin ? "Your NoteNest admin login code" : "Verify your email for NoteNest",
      text:(admin ? "Your NoteNest admin login code is " : "Your NoteNest verification code is ") +
        code + ". It expires in 10 minutes. Enter it only on NoteNest. Never share it. " +
        (admin ? "If you did not request this login, change your admin password." :
          "If you did not request this code, ignore this email."),
    });
  };
}

// One server instance. Pending codes expire on restart and never enter the database.
function signInSecurity({env,isHosted,check,sendMail=mailer(env),now=()=>Date.now()}) {
  const pending = new Map(), sends = new Map();
  const localDemo = !isHosted && !env.SMTP_HOST && env.LOCAL_EMAIL_DEMO==="1";
  function limit(map,key,count,interval) {
    const time=now();
    let entry=map.get(key);
    if (!entry || entry.until<=time) {
      for (const [k,v] of map) if (v.until<=time) map.delete(k);
      check(map.size<5000,"Please try again later.",429);
      entry={until:time+interval,count:0};
      map.set(key,entry);
    }
    check(++entry.count<=count,"Too many attempts. Please try again later.",429);
  }
  const demo = email => localDemo && email.endsWith(".test");
  async function emailCheck(req,res,email,user) {
    const admin = user?.role === "Admin";
    if (admin) {
      check(email === canonicalEmail(env.ADMIN_EMAIL) && email === user.email,
        "Check your configured admin email.",403);
    } else if (user?.emailVerifiedAt>0 || (user?.emailVerifiedAt===-1 && demo(email))) return true;
    const local = demo(email);
    const delivery = {emailRequired:true,local};
    const code = req.body.emailCode;
    const key = admin ? "admin:"+user.id+":"+user.sessionVersion+":"+email :
      (user ? "member-"+user.id : "register") + ":" + email;
    const previous = pending.get(key);
    if (code != null && code!=="") {
      check(previous && previous.until>now() && previous.ready && previous.left>0,
        "Code expired or unavailable. Request a new code.",400);
      previous.left--;
      const correct=typeof code==="string" && /^\d{6}$/.test(code) &&
        timingSafeEqual(Buffer.from(code),previous.code);
      if (correct || !previous.left) pending.delete(key);
      check(correct,previous.left ? "Incorrect verification code." : "Request a new verification code.",400);
      return true;
    }
    check(local || (sendMail && !email.endsWith(".test")), isHosted ?
      "Email verification is unavailable. Contact the administrator." : admin ?
      "To send admin codes to Gmail, stop NoteNest and run npm run setup:email." :
      localDemo ? "This computer cannot send email yet. Choose a practice address below or run npm run setup:email to use Gmail." :
      "Email sending is unavailable. Check the email setup or contact the administrator.",503);
    if (previous && previous.sent+minute>now()) {
      check(previous.ready,"A verification email is being prepared. Please wait.",429);
      res.status(202).json({...delivery,reused:true});
      return false;
    }
    limit(sends,"ip:"+req.ip,15,10*minute);
    limit(sends,"address:"+email,admin ? 12 : 5,60*minute);
    for (const [k,v] of pending) if (v.until<=now()) pending.delete(k);
    check(pending.size<5000,"Please try again later.",429);
    const value=randomInt(0,1000000).toString().padStart(6,"0");
    const challenge={sent:now(),until:now()+10*minute,code:Buffer.from(value),left:5,ready:false};
    pending.set(key,challenge);
    try {
      if (local) console.log("NoteNest practice code for %s (10 minutes): %s",email,value);
      else await sendMail(email,value,admin);
      challenge.ready=true;
    } catch {
      if (pending.get(key)===challenge) pending.delete(key);
      check(false,"Could not deliver the verification email. Check the address and mail settings.",503);
    }
    res.status(202).json(delivery);
    return false;
  }

  return {
    emailCheck,
    verifiedAt:email=>demo(email) ? -1 : now(),
    localDemo,
    close() { pending.clear(); },
  };
}
module.exports=signInSecurity;
module.exports.mailTransport=mailTransport;
