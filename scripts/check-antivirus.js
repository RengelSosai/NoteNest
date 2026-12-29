// Test the configured scanner with a harmless PDF generated in memory.
const { PDFDocument }=require("pdf-lib");
const { scanner }=require("../backend/antivirus");
(async()=>{
  const doc=await PDFDocument.create();
  doc.addPage().drawText("NoteNest scanner connection check");
  const bytes=Buffer.from(await doc.save());
  if (await scanner(process.env)(bytes)!==true) throw Error();
  console.log("Antivirus accepted the sample PDF. No user document was used.");
})().catch(()=>{
  console.error("Antivirus could not clear the sample. Uploads stay blocked. Check SECURITY-SETUP.md.");
  process.exitCode=1;
});
