// Optional discoverable WebAuthn credential, enrolled with the current password.
// Challenges are brief and in-memory. A restart simply requires starting again.
const crypto = require("node:crypto");
const {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} = require("@simplewebauthn/server");
const {passwordIssue} = require("../shared/accountValidation");

module.exports = function recoveryKey({app,origin,one,transaction,check,hash,limit}) {
  if (!origin) return;
  const pending=new Map();
  const rpID=origin.hostname;
  const expected={expectedRPID:rpID,expectedOrigin:origin.origin,requireUserVerification:true};
  const supportedAlgorithmIDs=[-7,-257];
  const invalid="Could not verify this passkey. Try again or use email recovery.";
  const timeout=120000;
  function begin(options,extra) {
    check(pending.size<2000,"Please try again later.",429);
    const nonce=crypto.randomUUID();
    pending.set(nonce,{challenge:options.challenge,until:Date.now()+timeout,...extra});
    setTimeout(()=>pending.delete(nonce),timeout).unref();
    return {options,nonce};
  }
  function consume(nonce,operation) {
    const pendingRequest=pending.get(nonce);
    pending.delete(nonce);
    check(pendingRequest?.operation===operation && pendingRequest.until>Date.now(),invalid,400);
    return pendingRequest;
  }
  async function confirmPassword(req) {
    check(req.user,"Sign in first.",401);
    limit("key-management:"+req.user.id,10,10*60000);
    const {current}=req.body||{};
    const account=await one("SELECT password FROM users WHERE id=? AND active=1 AND sessionVersion=?",
      req.user.id,req.session.version);
    check(account && !passwordIssue(current) &&
      await hash(current,account.password.split(":")[0])===account.password,
      "Check your current password.",400);
  }

  app.post("/api/passkey/enroll",async(req,res)=>{
    await confirmPassword(req);
    const options=await generateRegistrationOptions({
      rpName:"NoteNest",rpID,userID:Buffer.from(req.user.id),userName:req.user.email,
      userDisplayName:req.user.name, supportedAlgorithmIDs, timeout, attestationType:"none",
      authenticatorSelection:{residentKey:"required",userVerification:"required"},
    });
    res.json(begin(options,{operation:"enroll",uid:req.user.id,version:req.session.version,session:req.session.reviews}));
  });
  app.post("/api/passkey/save",async(req,res)=>{
    check(req.user,"Sign in first.",401);
    const {nonce,response}=req.body||{};
    const attempt=consume(nonce,"enroll");
    check(attempt.uid===req.user.id && attempt.version===req.session.version && attempt.session===req.session.reviews,invalid,400);
    const result=await verifyRegistrationResponse({
      ...expected,expectedChallenge:attempt.challenge,supportedAlgorithmIDs,response,
    }).catch(()=>null);
    check(result?.verified,invalid,400);
    const {id,publicKey,counter}=result.registrationInfo.credential;
    await transaction(async({sql,insert,lock})=>{
      const [active]=await sql("SELECT id FROM users WHERE id=? AND active=1 AND sessionVersion=?"+lock,
        attempt.uid,attempt.version);
      check(active,invalid,400);
      await sql("DELETE FROM recoveryKeys WHERE id=?",active.id);
      await insert("recoveryKeys",{
        id:active.id,keyDigest:digest(id),publicKey:Buffer.from(publicKey).toString("base64url"),
        counter,sessionVersion:attempt.version,
      });
    });
    res.json({enabled:true});
  });
  app.post("/api/passkey/remove",async(req,res)=>{
    await confirmPassword(req);
    await transaction(async({sql})=>{
      await sql("DELETE FROM recoveryKeys WHERE id=? AND sessionVersion=?",req.user.id,req.session.version);
    });
    res.json({enabled:false});
  });

  // Discoverable keys avoid returning a list of credentials for a supplied email.
  function digest(id) {return crypto.createHash("sha256").update(id).digest("hex");}
  app.post("/api/passkey/start",async(req,res)=>{
    limit("key-start:"+req.ip,30,10*60000);
    const options=await generateAuthenticationOptions({rpID,userVerification:"required",timeout});
    res.json(begin(options,{operation:"reset",admin:req.body?.admin===true}));
  });
  app.post("/api/passkey/reset",async(req,res)=>{
    limit("key-attempt:"+req.ip,30,10*60000);
    const {nonce,response,password,admin}=req.body||{};
    const attempt=consume(nonce,"reset");
    check(attempt.admin===(admin===true) && typeof response?.id==="string" && response.id.length<=2048,invalid,400);
    const keyDigest=digest(response.id);
    const account=await one(
      "SELECT u.id,u.email,u.role,u.sessionVersion,k.publicKey,k.counter FROM users u JOIN recoveryKeys k ON k.id=u.id WHERE k.keyDigest=? AND u.active=1 AND k.sessionVersion=u.sessionVersion",
      keyDigest);
    check(account && (account.role==="Admin")===attempt.admin &&
      response.response?.userHandle===Buffer.from(account.id).toString("base64url"),invalid,400);
    const result=await verifyAuthenticationResponse({
      ...expected,expectedChallenge:attempt.challenge,response,
      credential:{id:response.id,publicKey:new Uint8Array(Buffer.from(account.publicKey,"base64url")),counter:Number(account.counter)},
    }).catch(()=>null);
    check(result?.verified,invalid,400);
    const issue=passwordIssue(password,true,account.email);
    check(!issue,issue,400);
    const encoded=await hash(password);
    await transaction(async({sql,lock})=>{
      const [active]=await sql("SELECT id FROM users WHERE id=? AND active=1 AND sessionVersion=?"+lock,
        account.id,account.sessionVersion);
      check(active,invalid,400);
      const updated=await sql("UPDATE recoveryKeys SET counter=?,sessionVersion=sessionVersion+1 WHERE id=? AND keyDigest=? AND publicKey=? AND sessionVersion=? AND counter=?",
        result.authenticationInfo.newCounter,account.id,keyDigest,account.publicKey,account.sessionVersion,account.counter);
      check((updated.affectedRows??updated.changes)===1,invalid,400);
      await sql("DELETE FROM passwordResets WHERE id=?",account.id);
      await sql("UPDATE users SET password=?,sessionVersion=sessionVersion+1 WHERE id=?",encoded,account.id);
    });
    await req.session.revoke(account.id);
    res.json({message:"Password changed. Sign in with your new password."});
  });
};
