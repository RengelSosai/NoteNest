// Adapt NoteNest's parameterized SQL and camel-case results to PostgreSQL.
// Database objects use unquoted identifiers for portability with the other drivers.
const crypto = require("node:crypto");
const columns = require("./schema");
const names = new Map();
for (const text of [...Object.values(columns),
  "id createdAt reviewCount sellerVerified reportedBy targetTitle transferAt balanceAfter matchTitle matchPublished matchPrice hadMatch asBuyer asSeller"]) {
  for (const word of text.match(/\b[a-z]\w*[A-Z]\w*\b/g) || []) names.set(word.toLowerCase(),word);
}

function postgres(pool) {
  const run = client => async (sql, ...args) => {
    let i=0;
    const query = sql.replace(/'(?:[^']|'')*'|\?/g, m => m==="?" ? "$"+(++i) : m);
    try {
      const result=await client.query(query,args);
      if (result.command !== "SELECT") return {changes:result.rowCount,affectedRows:result.rowCount};
      const numeric = new Set(result.fields.filter(f=>[20,1700].includes(f.dataTypeID)).map(f=>f.name));
      return result.rows.map(row=>Object.fromEntries(Object.entries(row).map(([key,value])=>
        [names.get(key) || key, numeric.has(key) && value!==null ? Number(value) : value])));
    } catch(error) {
      if (error.code==="23505") error.code="ER_DUP_ENTRY";
      throw error;
    }
  };
  const insertWith = sql => async (table,data) => {
    if (!Object.hasOwn(columns,table)) throw Error("Unknown table");
    const row = {id:crypto.randomUUID(),createdAt:Date.now(),...data};
    const keys = Object.keys(row);
    if (!keys.every(k=>/^[a-zA-Z]+$/.test(k))) throw Error("Invalid column");
    await sql("INSERT INTO "+table+" ("+keys.join(",")+") VALUES ("+keys.map(()=>"?").join(",")+")",...Object.values(row));
    return row.id;
  };
  const sql = run(pool);
  async function transaction(work) {
    const client = await pool.connect();
    const query = run(client);
    try {
      await client.query("BEGIN");
      const result=await work({sql:query,insert:insertWith(query),lock:" FOR UPDATE"});
      await client.query("COMMIT");
      return result;
    } catch(e) {
      await client.query("ROLLBACK").catch(()=>{});
      throw e;
    } finally { client.release(); }
  }
  return {sql,insert:insertWith(sql),transaction,close:()=>pool.end()};
}

// Import the application's generated course material once, even if deploys overlap.
async function seed(database, samples) {
  await database.transaction(async ({sql})=>{
    await sql("SELECT pg_advisory_xact_lock(5412961)");
    if ((await sql("SELECT id FROM siteFlags WHERE id='course-pack-v1'")).length) return;
    for (const table of ["users","modules","listings","pdfClaims"]) {
      const rows=samples[table];
      if (!rows.length) continue;
      const keys=Object.keys(rows[0]);
      if (!keys.every(k=>/^[a-zA-Z]+$/.test(k))) throw Error("Invalid seed");
      const group="("+keys.map(()=>"?").join(",")+")";
      await sql("INSERT INTO "+table+" ("+keys.join(",")+") VALUES "+rows.map(()=>group).join(","),
        ...rows.flatMap(row=>keys.map(key=>row[key])));
    }
    const files=Object.entries(samples.files);
    await sql("INSERT INTO privateFiles (fileKey,content) VALUES "+files.map(()=>"(?,?)").join(","),
      ...files.flatMap(([key,bytes])=>[key,Buffer.from(bytes,"base64")]));
    await sql("INSERT INTO siteFlags (id,enabled) VALUES ('course-pack-v1',1)");
  });
}

module.exports={postgres,seed};
