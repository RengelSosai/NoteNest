// Netlify publishes only dist/. Never open a real database or copy an uploads directory.
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { once } = require("node:events");
const { build } = require("esbuild");
const { PDFDocument } = require("pdf-lib");

async function samples() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),"notenest-catalogue-"));
  let app, server;
  try {
    // Explicit settings isolate the example material from any hosting secrets.
    const db = await require("../database")(dir);
    try {
      await require("../database/samples")({...db,files:require("../backend/storage")(dir)});
    } finally { await db.close(); }
    app = await require("../backend/server")({DATA_DIR:dir,SAMPLE_NOTES:"0"});
    server = app.listen(0,"127.0.0.1");
    await once(server,"listening");
    const read = async endpoint => {
      const res=await fetch("http://127.0.0.1:"+server.address().port+"/api/"+endpoint);
      if (!res.ok) throw Error("Cannot export example " + endpoint);
      return res;
    };
    await fs.mkdir("dist/samples");
    const catalogue = await (await read("catalogue")).json();
    const modules = await (await read("modules")).json();
    if (!catalogue.listings.length) throw Error("No samples available.");
    for (const item of catalogue.listings) {
      if (!item.example || !/^[a-f0-9-]{36}$/.test(item.id)) throw Error("Unexpected resource.");
      const result=await read("catalogue/"+item.id+"/preview");
      const pdf=Buffer.from(await result.arrayBuffer());
      const count=(await PDFDocument.load(pdf)).getPageCount();
      if (item.price && (count >= item.pageCount || count > 2)) throw Error("Unsafe preview");
      await fs.writeFile("dist/samples/"+item.id+".pdf",pdf);
    }
    await fs.writeFile("dist/samples/catalogue.json",JSON.stringify(catalogue));
    await fs.writeFile("dist/samples/modules.json",JSON.stringify(modules));
    console.log("Public catalogue built from "+catalogue.listings.length+" generated resources.");
  } finally {
    if (server) await new Promise(done=>server.close(done));
    if (app) await app.locals.close();
    await fs.rm(dir,{recursive:true,force:true});
  }
}

async function main() {
  const origin = process.env.NOTENEST_API_ORIGIN;
  const full = Boolean(origin);
  if (full && (!/^https:\/\/[a-zA-Z0-9.-]+$/.test(origin) || new URL(origin).origin !== origin))
    throw Error("NOTENEST_API_ORIGIN must be an HTTPS origin without a path or credentials.");
  await fs.rm("dist",{force:true,recursive:true});
  await fs.mkdir("dist");
  const pub="frontend/public/";
  const html=await fs.readFile(pub+"index.html","utf8");
  const assets=["index.html","campus.svg","books.svg","nest.svg",
    ...html.matchAll(/href="\/([\w-]+\.css)"/g)].map(x=>typeof x==="string"?x:x[1]);
  if (full) assets.push("student-login.png","study.mp4","study.png");
  for (const file of assets) await fs.copyFile(pub+file,"dist/"+file);
  await build({entryPoints:[full?"frontend/src/main.jsx":"frontend/src/publicCatalogue.jsx"],
    bundle:true,minify:true,outfile:"dist/app.js",define:{"process.env.NOTENEST_CATALOGUE":JSON.stringify(full?"0":"1")}});
  if (full) {
    await fs.writeFile("dist/_redirects","/api/*  "+origin+"/api/:splat  200!\n/pdfjs/*  "+origin+"/pdfjs/:splat  200!\n");
    console.log("Built the full frontend with an HTTPS API proxy.");
  } else {
    for (const name of ["build/pdf.min.mjs","build/pdf.worker.min.mjs","standard_fonts","cmaps","iccs","wasm","LICENSE"])
      await fs.cp("node_modules/pdfjs-dist/"+name,"dist/pdfjs/"+name,{recursive:true});
    await samples();
  }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
