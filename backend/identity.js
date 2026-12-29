const { PDFDocument } = require("pdf-lib");
const { extname } = require("node:path");

const formats = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};
const pngSignature = Buffer.from("89504e470d0a1a0a", "hex");

// Only student IDs may be images. Keep the original format for private review.
async function validateIdentity(file) {
  const data = file?.buffer;
  const ext = extname(file?.name || "")
    .toLowerCase()
    .replace(/^\.jpeg$/, ".jpg");
  try {
    if (!data?.length || data.length > 10485760) throw Error();
    if (ext === ".pdf" && data.subarray(0, 5).toString() === "%PDF-") {
      const pdf = await PDFDocument.load(data, { updateMetadata: false });
      if (!pdf.getPageCount()) throw Error();
      if (pdf.getPageCount() > 2)
        throw Object.assign(
          Error("Use one or two pages showing the front and back of the ID."),
          { status: 400 },
        );
    } else if (ext === ".png" && data.subarray(0, 8).equals(pngSignature)) {
      if (
        data.toString("ascii", 12, 16) !== "IHDR" ||
        data.readUInt32BE(16) * data.readUInt32BE(20) > 32000000 ||
        data.toString("ascii", data.length - 8, data.length - 4) !== "IEND"
      )
        throw Error();
      const image = await (await PDFDocument.create()).embedPng(data);
      if (
        !image.width ||
        !image.height ||
        image.width * image.height > 32000000
      )
        throw Error();
      if (
        Math.max(image.width, image.height) < 320 ||
        Math.min(image.width, image.height) < 160
      )
        throw Object.assign(
          Error(
            "The ID image is too small to read. Choose a clearer image at least 320 × 160 pixels.",
          ),
          { status: 400 },
        );
    } else if (
      ext === ".jpg" &&
      data.readUInt16BE(0) === 0xffd8 &&
      data.readUInt16BE(data.length - 2) === 0xffd9
    ) {
      const image = await (
        await PDFDocument.create()
      ).embedJpg(Uint8Array.from(data));
      if (
        !image.width ||
        !image.height ||
        image.width * image.height > 32000000
      )
        throw Error();
      if (
        Math.max(image.width, image.height) < 320 ||
        Math.min(image.width, image.height) < 160
      )
        throw Object.assign(
          Error(
            "The ID image is too small to read. Choose a clearer image at least 320 × 160 pixels.",
          ),
          { status: 400 },
        );
    } else throw Error();
  } catch (error) {
    if (error.status === 400) throw error;
    throw Object.assign(
      Error(
        "Choose a readable PDF, JPG or PNG file up to 10 MB. Check that the file extension matches its contents.",
      ),
      { status: 400 },
    );
  }
  return { data, ext, type: formats[ext] };
}

function identityInfo(key) {
  // IDs submitted by previous versions were PDFs with extensionless keys.
  const ext = extname(key) || ".pdf";
  return { type: formats[ext], filename: "student-id" + ext };
}

module.exports = { validateIdentity, identityInfo };
