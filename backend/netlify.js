const {postgres,seed}=require("../database/postgres");
const {sanitize}=require("./documentSafety");
const create=require("./server");
const {Pool}=require("pg");

// The server has no persistent filesystem. PostgreSQL holds all private records
// and files, including the demo material on first start.
module.exports=async function hostedApp({connectionString,samples,env}) {
  const pool=new Pool({connectionString, max:5,idleTimeoutMillis:20000,connectionTimeoutMillis:8000});
  pool.on("error",()=>console.error("NoteNest database connection lost"));
  const db=postgres(pool);
  try {
    await seed(db,samples);
    return await create({
      ...env,NODE_ENV:"production",SAMPLE_NOTES:"0",DATA_DIR:"/tmp/notenest",
      ADMIN_EMAIL:env.ADMIN_EMAIL || "admin@notenest.test",
      PUBLIC_APP_URL:env.PUBLIC_APP_URL || env.URL,
      RECOVERY_MODE:"email",
    },undefined,{
      database:db, files:require("./storage/postgres")(db.sql), apiOnly:true,
      demoRegister:require("../database/demoStudents.json"),
      sessions:require("./hostedSessions")(db.sql),
      sanitize,
    });
  } catch(e) {
    await db.close();
    throw e;
  }
};
