const crypto = require('node:crypto');
const {canonicalEmail,emailIssue,passwordIssue} = require('../shared/accountValidation');
module.exports = ({app,env,isHosted,one,sql,hash,check}) => {
  const pending = new Map(), limits = new Map();
  const secret = crypto.randomBytes(32);
  const digest = (email,token) => crypto.createHmac('sha256',secret).update(email+'\0'+token).digest();
  const demo = !isHosted && env.NODE_ENV !== 'production' && env.RECOVERY_MODE === 'demo';
  const generic = 'If an eligible account exists, check your email for recovery instructions.';
  function limit(key,max,ms) {
    const now=Date.now();
    for(const [k,v] of limits) if(v.until<=now) limits.delete(k);
    let v=limits.get(key);
    if(!v){check(limits.size<10000,'Try again later.',429); limits.set(key,v={count:0,until:now+ms});}
    check(++v.count<=max,'Too many attempts. Try again later.',429);
  }
  app.post('/api/recover',async(req,res)=>{
    const email=canonicalEmail(req.body?.email), method=req.body?.method;
    check(!emailIssue(email),'Enter a valid email address.',400);
    check(['otp','link'].includes(method),'Choose a recovery method.',400);
    let base;
    try {base=new URL(env.PUBLIC_APP_URL || (!isHosted ? `http://localhost:${env.PORT||3000}` : ''));} catch {}
    check((demo || (env.BREVO_API_KEY && !emailIssue(env.BREVO_FROM))) && base && (base.protocol==='https:' || (!isHosted && base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname))), 'Email recovery is not configured.',503);
    limit('send-ip:'+req.ip,15,600000); limit('send-email:'+email,1,60000);
    for(const [k,v] of pending) if(v.until<=Date.now()) pending.delete(k);
    const account=await one("SELECT id,sessionVersion FROM users WHERE email=? AND active=1 AND role IN ('Buyer','Seller')",email);
    if(account){
      check(pending.size<5000,'Try again later.',429);
      const token=method==='otp'?String(crypto.randomInt(1000000)).padStart(6,'0'):crypto.randomBytes(32).toString('hex');
      const record={id:account.id,version:account.sessionVersion,method,digest:digest(email,token),until:Date.now()+(method==='otp'?300000:900000),left:5};
      pending.set(email,record);
      base.hash='login?'+new URLSearchParams({recovery:token,email}).toString();
      const textContent=method==='otp'?`Your NoteNest password recovery code is ${token}. Expires in 5 minutes.`:`Reset your NoteNest password: ${base.href}\nExpires in 15 minutes.`;
      if (demo) {
        console.log('[LOCAL DEMO RECOVERY] '+textContent);
      } else try {
        const response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':env.BREVO_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({sender:{name:'NoteNest',email:env.BREVO_FROM},to:[{email}],subject:'NoteNest password recovery',textContent:textContent+'\nIf you did not request this, ignore this email.'}),signal:AbortSignal.timeout(15000)});
        if(!response.ok) throw Error('Delivery failed');
      } catch {if(pending.get(email)===record) pending.delete(email); console.error('Recovery email delivery failed.');}
    }
    res.json({message:demo ? "Local demo: check the server CMD for recovery instructions if an eligible account exists." : generic});
  });
  app.post('/api/reset',async(req,res)=>{
    const email=canonicalEmail(req.body?.email), {token,password}=req.body||{};
    limit('reset-ip:'+req.ip,30,600000);
    check(!emailIssue(email) && typeof token==='string' && /^(\d{6}|[a-f0-9]{64})$/.test(token),'Invalid or expired recovery credential.',400);
    check(!passwordIssue(password,true,email),passwordIssue(password,true,email),400);
    const r=pending.get(email);
    check(r && r.until>Date.now() && r.left>0,'Invalid or expired recovery credential.',400);
    r.left--;
    const correct=crypto.timingSafeEqual(r.digest,digest(email,token));
    if(correct || !r.left) pending.delete(email);
    check(correct,'Invalid or expired recovery credential.',400);
    const account=await one("SELECT id FROM users WHERE id=? AND email=? AND active=1 AND role IN ('Buyer','Seller') AND sessionVersion=?",r.id,email,r.version);
    check(account,'Invalid or expired recovery credential.',400);
    await sql("UPDATE users SET password=?,sessionVersion=sessionVersion+1 WHERE id=? AND sessionVersion=? AND active=1 AND role IN ('Buyer','Seller')",await hash(password),r.id,r.version);
    req.session.revoke(r.id);
    res.json({message:'Password reset. Log in with your new password.'});
  });
};
