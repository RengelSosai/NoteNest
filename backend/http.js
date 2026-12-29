const crypto = require("node:crypto");
const { formidable } = require("formidable");
const { Writable } = require("node:stream");
const pdfLimits = require("../shared/pdfLimitsMB.json");
const MB = 1024 * 1024;
// Single-process sessions for one server instance. A restart signs users out.
function sessions(secure = false) {
  const active = new Map();
  return (req, res, next) => {
    const token = req.headers.cookie?.match(
      /(?:^|; *)notenest=([a-f0-9]{64})(?:;|$)/,
    )?.[1];
    const entry = active.get(token);
    req.session = {
      uid: entry?.until > Date.now() ? entry.uid : null,
      version: entry?.version,
      mode: entry?.mode,
      reviews: entry?.reviews,
      setMode(mode) {
        entry.mode = mode;
      },
      revoke(uid) {
        for (const [key, item] of active)
          if (item.uid === uid) active.delete(key);
      },
      login(uid, mode, version) {
        active.delete(token);
        const id = crypto.randomBytes(32).toString("hex");
        active.set(id, {
          uid,
          version,
          mode,
          reviews: new Map(),
          until: Date.now() + 28800000,
        });
        setTimeout(() => active.delete(id), 28800000).unref();
        res.cookie("notenest", id, {
          httpOnly: true,
          secure,
          sameSite: "strict",
          maxAge: 28800000,
        });
      },
      destroy(done) {
        active.delete(token);
        res.clearCookie("notenest", {
          secure,
          httpOnly: true,
          sameSite: "strict",
        });
        done();
      },
    };
    next();
  };
}
async function upload(req, res, next) {
  if (!req.is("multipart/form-data")) return next();
  const identity = req.params.action === "verify";
  const listing = req.params.action === "listing";
  const limits = listing ? pdfLimits : { identity: 10, pdf: 10 };
  const fileLimits = new WeakMap();
  let oversized = false;
  const parts = {};
  const form = formidable({
    maxFiles: listing ? 2 : 1,
    maxFileSize: limits.pdf * MB,
    maxTotalFileSize: (limits.pdf + (limits.proof || 0)) * MB,
    maxFields: 20,
    maxFieldsSize: 40960,
    filter: ({ name }) => (identity || listing) && Object.hasOwn(limits, name),
    fileWriteStreamHandler: (file) => {
      const chunks = [];
      const limit = fileLimits.get(file);
      let bytes = 0;
      return new Writable({
        write(data, enc, cb) {
          bytes += data.length;
          if (bytes > limit) {
            oversized = true;
            chunks.length = 0;
          } else chunks.push(data);
          cb();
        },
        final(cb) {
          if (!oversized)
            parts[file.newFilename] = Buffer.concat(chunks, bytes);
          chunks.length = 0;
          cb();
        },
      });
    },
  });
  // Formidable's per-file option is shared by both fields. Keep proof at 10 MB.
  form.on("fileBegin", (name, file) => fileLimits.set(file, limits[name] * MB));
  try {
    const [fields, files] = await form.parse(req);
    if (oversized) throw new Error("File too large");
    if (Object.values(files).some((v) => v.length > 1))
      throw new Error("Only one file per field");
    req.body = Object.fromEntries(
      Object.entries(fields).map(([k, v]) => [k, v[0]]),
    );
    req.files = Object.fromEntries(
      Object.entries(files).map(([k, v]) => [
        k,
        [{ buffer: parts[v[0].newFilename], name: v[0].originalFilename }],
      ]),
    );
    next();
  } catch {
    res.status(400).json({
      error: identity
        ? "Choose one PDF, JPG or PNG file up to 10 MB."
        : `Choose a resource PDF up to ${pdfLimits.pdf} MB and, if required, a permission PDF up to ${pdfLimits.proof} MB.`,
    });
  }
}
module.exports = { sessions, upload };
