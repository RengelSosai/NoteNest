// Hosted content disarm and reconstruction. Only page pixels or a freshly encoded
// image can leave this step. Do not pass through attachments, actions or metadata.
const {PDFDocument,PDFDict,PDFName} = require("pdf-lib");
const jpeg = require("jpeg-js");
const {PNG} = require("pngjs");
const blocked = new Set(["JS","JavaScript","AA","Launch","EmbeddedFiles","EmbeddedFile",
  "RichMedia","XFA","SubmitForm","ImportData","Sound","Movie","GoToR","GoToE"]);

function requireSafe(value, message="Choose a readable PDF, PNG or JPEG without scripts, attachments or encryption.") {
  if (!value) throw Object.assign(Error(message),{status:422});
}

async function render(bytes,preview=false) {
  const {PDFiumLibrary}=await import("@hyzyla/pdfium/inline");
  const engine=await PDFiumLibrary.init({disableBase64Warning:true});
  let document;
  try {
    document=await engine.loadDocument(new Uint8Array(bytes));
    const result=await PDFDocument.create({updateMetadata:false});
    const count=document.getPageCount();
    requireSafe(count>0);
    const start=Date.now();
    let size=0;
    for (let i=0; i<count; i++) {
      requireSafe(Date.now()-start<14000,"This PDF took too long to process. Split it into smaller parts.");
      const page=document.getPage(i);
      try {
        const {originalWidth:w,originalHeight:h}=page.getOriginalSize();
        requireSafe(Math.min(w,h)>0 && Math.max(w,h)<20000);
        const image=await page.render({scale:Math.min(3,1550/Math.max(w,h)),colorSpace:"RGBA"});
        const height=preview?Math.floor(image.height/2):image.height;
        const data=Buffer.from(image.data.subarray(0,image.width*height*4));
        const jpg=jpeg.encode({data,width:image.width,height},85).data;
        if (preview) return jpg;
        size+=jpg.length;
        requireSafe(size<32*1024*1024,"This PDF is too large to process. Please split it into smaller parts.");
        const frame=await result.embedJpg(jpg);
        result.addPage([w,h]).drawImage(frame,{x:0,y:0,width:w,height:h});
      } finally {page.close();}
    }
    return Buffer.from(await result.save());
  } finally {
    document?.destroy();
    engine.destroy();
  }
}

async function sanitize(bytes,name) {
  try {
    const ext=require("node:path").extname(name||"").toLowerCase();
    if (ext===".pdf" && bytes.subarray(0,5).toString()==="%PDF-") {
      const original=await PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true});
      for (const [,obj] of original.context.enumerateIndirectObjects()) {
        const dict=obj instanceof PDFDict ? obj : obj.dict;
        if (!dict) continue;
        for (const [key,value] of dict.entries()) {
          requireSafe(!blocked.has(key.decodeText()));
          if(value instanceof PDFName) requireSafe(!blocked.has(value.decodeText()));
        }
      }
      return await render(bytes);
    }
    if(ext===".png") {
      requireSafe(bytes.length>32 && bytes.readUInt32BE(16)*bytes.readUInt32BE(20)<=16000000);
      return PNG.sync.write(PNG.sync.read(bytes,{checkCRC:true}));
    }
    if (ext===".jpg" || ext===".jpeg") {
      const decoded=jpeg.decode(bytes,{maxResolutionInMP:16,maxMemoryUsageInMB:192,tolerantDecoding:false});
      return jpeg.encode(decoded,90).data;
    }
  } catch(e) {
    if(e.status===422) throw e;
  }
  requireSafe(false);
}
module.exports={sanitize,preview:bytes=>render(bytes,true)};
