const { ratingColumns, ratingJoin, reviewsFor } = require("./community");
const { execFile } = require("node:child_process");
const { PDFDocument, PDFName } = require("pdf-lib");

// A paid sample is a separate file. Even the last page of a short PDF stays private.
async function sendPdf(res, files, key, sample, check, download = false) {
  res.type("application/pdf").set({
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition":
      (download ? "attachment" : "inline") + '; filename="resource.pdf"',
  });
  if (!sample) {
    if (files.localPath)
      return res.sendFile(files.localPath(key), { cacheControl: false });
    return res.send(await files.read(key));
  }
  res.set("Cache-Control", "private, no-store");
  const bytes = await files.read(key);
  const original = await PDFDocument.load(bytes);
  const preview = await PDFDocument.create();
  if (original.getPageCount() === 1) {
    const image = files.partialPreview ? await files.partialPreview(bytes) : await new Promise((resolve) => {
      const child = execFile(process.execPath, [require.resolve("./partial.mjs")],
        { encoding: "buffer", timeout: 12000, maxBuffer: 4000000 },
        (err, result) => resolve(err ? null : result));
      child.stdin.on("error", () => resolve(null));
      child.stdin.end(bytes);
    });
    check(image?.length, "Partial preview unavailable.", 402);
    const jpg = await preview.embedJpg(Uint8Array.from(image));
    preview.addPage([jpg.width, jpg.height]).drawImage(jpg);
    return res.send(Buffer.from(await preview.save()));
  }
  // Omit annotations that may reference other pages or attached files.
  for (const page of original.getPages().slice(0, 2))
    page.node.delete(PDFName.of("Annots"));
  const pages = await preview.copyPages(
    original,
    original
      .getPageIndices()
      .slice(0, Math.min(2, original.getPageCount() - 1)),
  );
  for (const page of pages) preview.addPage(page);
  res.send(Buffer.from(await preview.save()));
}

async function catalogue(
  app,
  { sql, one, insert, files, check, recordDownload },
) {
  // Count old uploads once. A missing legacy file must not prevent other notes loading.
  for (const row of await sql(
    "SELECT id,fileKey FROM listings WHERE pageCount IS NULL AND fileKey IS NOT NULL AND status <> 'Deleted'",
  )) {
    let count;
    try {
      const pdf = await PDFDocument.load(await files.read(row.fileKey), {
        updateMetadata: false,
      });
      count = pdf.getPageCount();
    } catch {
      continue;
    }
    await sql(
      "UPDATE listings SET pageCount=? WHERE id=? AND fileKey=?",
      count,
      row.id,
      row.fileKey,
    );
  }

  // Only published study material is public. Keep personal and storage fields private.
  app.get("/api/catalogue", async (req, res) => {
    const modules = await sql(
      "SELECT id,code,subject,faculty,year,semester FROM modules ORDER BY code",
    );
    const listings =
      await sql(`SELECT l.id,l.moduleId,l.title,l.kind,l.description,l.price,l.createdAt,l.pageCount,${ratingColumns},
      CASE WHEN u.verification='Verified' THEN 1 ELSE 0 END AS sellerVerified,
      CASE WHEN l.owner='notenest-samples' THEN 1 ELSE 0 END AS example
      FROM listings l JOIN users u ON l.owner=u.id ${ratingJoin}
      WHERE l.status='Published' AND u.active=1 ORDER BY l.createdAt DESC,l.id`);
    res.json({ modules, listings });
  });
  const published = (id) =>
    one(
      `SELECT l.id,l.owner,l.fileKey,l.kind,l.price FROM listings l
    JOIN users u ON l.owner=u.id WHERE l.id=? AND l.status='Published' AND u.active=1`,
      id,
    );

  app.get("/api/catalogue/:id/reviews", async (req, res) => {
    const item = await published(req.params.id);
    check(item, "Resource unavailable.", 404);
    res.json(await reviewsFor(sql, req.user, item));
  });

  app.get("/api/catalogue/:id/preview", async (req, res) => {
    const x = await published(req.params.id);
    check(
      x?.fileKey && x.kind !== "Book" && !req.query.proof,
      "Preview unavailable.",
      404,
    );
    const download = req.query.download === "1";
    check(
      !download || x.price === 0,
      "Complete checkout to download this PDF.",
      403,
    );
    if (
      download &&
      req.method === "GET" &&
      req.user?.role !== "Admin" &&
      req.user?.id !== x.owner
    )
      recordDownload(res, x.id, req.user?.id);
    return sendPdf(res, files, x.fileKey, x.price !== 0, check, download);
  });

  // Guest reports go to the reviewer. Only an authenticated report may immediately hide a listing.
  app.post("/api/catalogue/:id/report", async (req, res) => {
    const id = req.params.id;
    check(
      !req.user && (await published(id)),
      "This resource is unavailable.",
      403,
    );
    const reason =
      typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    check(
      reason && reason.length <= 180,
      "Describe the issue in up to 180 characters.",
      400,
    );
    const pending = await one(
      "SELECT id FROM reports WHERE target=? AND author='guest' AND status='Pending'",
      id,
    );
    if (!pending)
      await insert("reports", {
        author: "guest",
        target: id,
        category: "listings",
        status: "Pending",
        reason,
      });
    res.json({});
  });
}
module.exports = { catalogue, sendPdf };
