const crypto=require("node:crypto");
const {Readable}=require("node:stream");

// Store documents only in the private database. All read and download paths still
// go through the normal role, approval and purchase checks in the Express API.
module.exports = function hostedFiles(sql) {
  const tickets=new Map();
  async function read(key) {
    const [row]=await sql("SELECT content FROM privateFiles WHERE fileKey=?",key);
    if(!row) throw Object.assign(Error("Missing file"),{code:"ENOENT"});
    return row.content;
  }
  return {
    read,
    partialPreview:require("../documentSafety").preview,
    stream:async key=>Readable.from([await read(key)]),
    async put(data,ext="") {
      const key=crypto.randomUUID()+ext;
      await sql("INSERT INTO privateFiles (fileKey,content) VALUES (?,?)",key,data);
      return key;
    },
    remove:key=>sql("DELETE FROM privateFiles WHERE fileKey=?",key),
    link(key,user,listing) {
      const token=crypto.randomUUID();
      tickets.set(token,{key,user,listing,until:Date.now()+60000});
      setTimeout(()=>tickets.delete(token),60000).unref();
      return "/api/files/"+token;
    },
    redeem(token,user) {
      const entry=tickets.get(token);
      if (!entry || entry.user!==user || entry.until<=Date.now()) return;
      tickets.delete(token);
      return entry;
    },
  };
};
