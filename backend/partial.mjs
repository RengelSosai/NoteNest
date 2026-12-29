// Render into a short canvas. A PDF crop box alone leaves hidden text recoverable.
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";
import { resolve } from "node:path";
const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const assets = resolve("node_modules/pdfjs-dist").replaceAll("\\", "/");
const doc = await getDocument({
  data: new Uint8Array(Buffer.concat(chunks)), verbosity: 0,
  standardFontDataUrl: assets + "/standard_fonts/",
  cMapUrl: assets + "/cmaps/", cMapPacked: true,
  wasmUrl: assets + "/wasm/", maxImageSize: 32000000,
}).promise;
const page = await doc.getPage(1);
const size = page.getViewport({scale: 1});
const viewport = page.getViewport({scale: Math.min(1200 / size.width, 1800 / size.height)});
const canvas = createCanvas(Math.ceil(viewport.width), Math.floor(viewport.height / 2));
await page.render({canvasContext: canvas.getContext("2d"), viewport}).promise;
process.stdout.write(canvas.toBuffer("image/jpeg", 90));
