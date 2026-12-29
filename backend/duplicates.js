const activity = require("./activity");
const { createHash } = require("node:crypto");
const { PDFDocument, PDFName } = require("pdf-lib");

// Build a deterministic copy of the pages, including embedded scans and fonts,
// excluding document properties, unused objects and incremental save history.
async function digest(bytes) {
  const hash = createHash("sha256");
  try {
    const source = await PDFDocument.load(bytes, { updateMetadata: false });
    const copy = await PDFDocument.create({ updateMetadata: false });
    const pages = await copy.copyPages(source, source.getPageIndices());
    for (const page of pages) {
      page.node.delete(PDFName.of("Metadata"));
      copy.addPage(page);
    }
    if (pages.length) return hash.update(await copy.save()).digest("hex");
  } catch {
    // Some legacy files cannot be copied. Still catch exact matches.
  }
  return hash.update(bytes).digest("hex");
}

module.exports = async function duplicates({ sql, insert, files, check, transaction }) {
  // Resource files are immutable. Reuse fingerprints saved during upload.
  const rows = await sql(
    `SELECT l.id,l.fileKey,l.owner,l.title,l.status,c.digest
     FROM listings l LEFT JOIN pdfClaims c ON c.id=l.id
     WHERE l.fileKey IS NOT NULL ORDER BY l.createdAt,l.id`
  );
  const first = new Map();
  const copies = [];
  for (const row of rows) {
    try {
      row.hash = row.digest || await digest(await files.read(row.fileKey));
    } catch (err) {
      if (err.code !== "ENOENT" && err.name !== "NoSuchKey") throw err;
      console.warn("Missing PDF for listing", row.id);
      continue;
    }
    const original = first.get(row.hash);
    if (!original) first.set(row.hash, row);
    else if (!["Deleted", "Removed"].includes(row.status))
      copies.push({row, original});
  }

  if (copies.length || [...first.values()].some(row => !row.digest)) {
    await transaction(async ({sql, insert, lock}) => {
      for (const row of first.values()) {
        if (row.digest) continue;
        const [claim] = await sql("SELECT id FROM pdfClaims WHERE digest=?" + lock, row.hash);
        if (!claim) await insert("pdfClaims", {id: row.id, digest: row.hash});
        else if (claim.id !== row.id)
          await sql("UPDATE pdfClaims SET id=? WHERE digest=?", row.id, row.hash);
      }
      const admins = await sql("SELECT id FROM users WHERE role='Admin' AND active=1");
      for (const {row, original} of copies) {
        // Use the normal deletion state so prior buyers retain their library access.
        const result = await sql(
          "UPDATE listings SET status='Deleted' WHERE id=? AND status=? AND fileKey=?",
          row.id, row.status, row.fileKey,
        );
        if (!(result.changes ?? result.affectedRows)) continue;
        await sql("UPDATE requests SET matchId=NULL WHERE matchId=? AND status='Open'", row.id);
        await activity.record(insert,"listings",row.id,"Duplicate PDF removed");
        await insert("alerts", {
          recipient: row.owner, kind: "duplicate-removed",
          message: "Your listing “" + row.title + "” was removed because the same PDF was uploaded earlier. Please do not repost it. Contact an admin if you believe this is a mistake.",
        });
        for (const admin of admins)
          await insert("alerts", {
            recipient: admin.id, kind: "duplicate-removed",
            message: "Removed “" + row.title + "” (" + row.id + ") from seller " + row.owner +
              ". Earlier listing: “" + original.title + "” (" + original.id + ").",
          });
      }
    });
  }

  return async function checkUpload(bytes, user, title) {
    const hash = await digest(bytes);
    const [match] = await sql(
      "SELECT l.id,l.title,u.email FROM pdfClaims c JOIN listings l ON l.id=c.id JOIN users u ON u.id=l.owner WHERE c.digest=?", hash
    );
    if (match) {
      const [order] = await sql("SELECT id FROM purchases WHERE listing=? AND buyer=? AND amount>0", match.id, user.id);
      const message = user.email + " tried to upload “" + title +
        "”. The PDF matches “" + match.title + "” by " + match.email +
        " (listing " + match.id + ")." +
        (order ? " This account previously purchased the material." : "");
      for (const admin of await sql("SELECT id FROM users WHERE role='Admin' AND active=1"))
        await insert("alerts", {recipient: admin.id, kind: "duplicate-pdf", message});
      check(false, "This PDF is already on NoteNest. Only upload material you have permission to share.", 409);
    }
    return hash;
  };
};
