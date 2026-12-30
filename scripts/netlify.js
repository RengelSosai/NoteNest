// Bundle the same React entry as npm start. The API is served by Netlify Server.
// Only styles, artwork, the reader and browser JavaScript go in dist.
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const { build } = require("esbuild");

async function packCourses() {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"nn-courses-"));
  let db;
  try {
    db=await require("../database")(dir);
    const files=require("../backend/storage")(dir);
    await require("../database/samples")({...db,files});
    await require("../backend/duplicates")({...db,files});
    const data={files:{}};
    for (const name of ["users","modules","listings","pdfClaims"])
      data[name]=await db.sql("SELECT * FROM "+name);
    for (const item of data.listings) {
      if(item.owner!=="notenest-samples") throw Error("Unexpected resource");
      data.files[item.fileKey]=(await files.read(item.fileKey)).toString("base64");
    }
    await fs.writeFile("netlify/server/course-pack.json", JSON.stringify(data));
  } finally {
    if(db) await db.close();
    await fs.rm(dir,{recursive:true,force:true});
  }
}

async function main() {
  await fs.rm("dist",{force:true,recursive:true});
  await fs.mkdir("dist");
  const pub="frontend/public/";
  const html=await fs.readFile(pub+"index.html","utf8");
  const styles=Array.from(html.matchAll(/href="\/([\w-]+\.css)"/g),m=>m[1]);
  for(const file of ["index.html","campus.svg","books.svg","nest.svg","student-login.png","study.mp4","study.png",...styles])
    await fs.copyFile(pub+file,"dist/"+file);
  await build({entryPoints:["frontend/src/main.jsx"],bundle:true,minify:true,outfile:"dist/app.js",
    define:{"process.env.NOTENEST_HOSTED":JSON.stringify("1")}});
  for(const name of ["build/pdf.min.mjs","build/pdf.worker.min.mjs","standard_fonts","cmaps","iccs","wasm","LICENSE"])
    await fs.cp("node_modules/pdfjs-dist/"+name,"dist/pdfjs/"+name,{recursive:true});
  // The Server runtime does not install optional or dynamic CommonJS imports.
  // Include all application dependencies except the unused local/MySQL/S3 adapters.
  await build({
    entryPoints:["backend/netlify.js"],bundle:true,platform:"node",target:"node24",
    format:"cjs",outfile:"netlify/server/runtime.cjs",
    external:["pg-native","mysql2/promise","@aws-sdk/*","pdfjs-dist/package.json","./partial.mjs"],
  });
  await packCourses();
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
