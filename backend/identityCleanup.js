// The review and cleanup job commit together. Removal is idempotent even if
// storage succeeded just before the database or server became unavailable.
module.exports = function identityCleanup({sql,transaction,files}) {
  let timer, running;
  async function enqueue(insert,fileKey) {
    return insert("identityDeletions",{fileKey,retryAt:Date.now()});
  }
  async function drain() {
    const jobs=await sql("SELECT * FROM identityDeletions WHERE retryAt<=? ORDER BY retryAt LIMIT 25",Date.now());
    for (const job of jobs) {
      try {
        // Never remove a file still in use by an open review.
        const pending=await sql("SELECT id FROM users WHERE identityKey=?",job.fileKey);
        if (pending.length || !/^[a-zA-Z0-9_-]+(?:\.(?:pdf|png|jpe?g))?$/i.test(job.fileKey))
          throw Error("An active or invalid key cannot be deleted");
        await files.remove(job.fileKey);
        await transaction(({sql})=>sql("DELETE FROM identityDeletions WHERE id=?",job.id));
      } catch {
        const delay=Math.min(3600000,30000*2**Math.min(7,job.attempts));
        await transaction(({sql})=>sql(
          "UPDATE identityDeletions SET attempts=attempts+1,retryAt=? WHERE id=?",Date.now()+delay,job.id));
        console.warn("Student ID cleanup pending. A retry is scheduled.");
      }
    }
  }
  function run() {
    if (!running) running=drain()
      .catch(()=>console.warn("Student ID cleanup deferred. Check storage and database availability."))
      .finally(()=>{running=null;});
    return running;
  }
  return {
    enqueue,run,
    async start() {
      await run();
      timer=setInterval(run,30000);
      timer.unref();
    },
    async stop() { clearInterval(timer); await running; },
  };
};
