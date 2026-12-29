const fs = require("node:fs/promises"),
  crypto = require("node:crypto");
module.exports = function storage(dir, bucket) {
  const tickets = new Map();
  const cloud = bucket ? require("./s3")(bucket) : null;
  const local = {
    // Express can serve authenticated byte ranges without buffering the full PDF.
    localPath: (key) => dir + "/" + key,
    read: (key) => fs.readFile(dir + "/" + key),
    put: async (data, ext = "") => {
      const key = crypto.randomUUID() + ext;
      await fs.writeFile(dir + "/" + key, data);
      return key;
    },
    remove: (key) => fs.rm(dir + "/" + key, { force: true }),
  };
  return {
    ...(cloud || local),
    link(key, user, listing) {
      // Tracked downloads go through a one-use ticket so unused links never unlock reviews.
      if (cloud && !listing) return cloud.link(key);
      const token = crypto.randomUUID();
      tickets.set(token, { key, user, listing, until: Date.now() + 60000 });
      setTimeout(() => tickets.delete(token), 60000).unref();
      return "/api/files/" + token;
    },
    redeem(token, user) {
      const t = tickets.get(token);
      if (t && t.user === user && t.until > Date.now()) {
        tickets.delete(token);
        return { key: t.key, listing: t.listing };
      }
    },
  };
};
