const crypto=require("node:crypto");
const digest=token=>crypto.createHash("sha256").update(token).digest("hex");
const lifetime=8*3600*1000;
const options={httpOnly:true,secure:true,sameSite:"strict",path:"/"};

module.exports = function hostedSessions(sql) {
  // Keep the same private review receipts as the original app. After a restart
  // administrators must reopen a document to approve it.
  const receipts=new Map();
  return async (req,res,next)=>{
    const token=req.headers.cookie?.match(/(?:^|; *)notenest=([a-f0-9]{64})(?:;|$)/)?.[1];
    const key=token && digest(token);
    const [entry]=key ? await sql("SELECT uid,version,mode FROM webSessions WHERE digest=? AND expires>?",key,Date.now()) : [];
    if (entry && !receipts.has(key)) {
      receipts.set(key,new Map());
      setTimeout(()=>receipts.delete(key),lifetime).unref();
    }
    async function discard() {
      if (!key) return;
      receipts.delete(key);
      await sql("DELETE FROM webSessions WHERE digest=?",key);
    }
    req.session={
      uid:entry?.uid, version:entry?.version, mode:entry?.mode, reviews:receipts.get(key),
      async setMode(mode) { await sql("UPDATE webSessions SET mode=? WHERE digest=?",mode,key); },
      async revoke(uid) { await sql("DELETE FROM webSessions WHERE uid=?",uid); },
      async login(uid,mode,version) {
        await discard();
        const id=crypto.randomBytes(32).toString("hex");
        await sql("DELETE FROM webSessions WHERE expires<=?",Date.now());
        await sql("INSERT INTO webSessions (digest,uid,mode,version,expires) VALUES (?,?,?,?,?)",
          digest(id),uid,mode,version,Date.now()+lifetime);
        res.cookie("notenest",id,{...options,maxAge:lifetime});
      },
      async destroy(done) {
        await discard();
        res.clearCookie("notenest",options);
        done();
      }
    };
    next();
  };
};
