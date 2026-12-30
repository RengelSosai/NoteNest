// Only the local Defender executable or a trusted private ClamAV daemon can clear a file.
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const {once} = require("node:events");
const run = require("node:util").promisify(require("node:child_process").execFile);

async function defenderPath() {
  const platform = path.join(process.env.ProgramData || "C:\\ProgramData","Microsoft","Windows Defender","Platform");
  const versions = (await fs.readdir(platform).catch(()=>[]))
    .filter(v=>/^[0-9][0-9.-]+$/.test(v)).sort((a,b)=>b.localeCompare(a,"en",{numeric:true}));
  for (const version of versions) {
    const exe = path.join(platform,version,"MpCmdRun.exe");
    if (await fs.stat(exe).then(s=>s.isFile(),()=>false)) return exe;
  }
  return path.join(process.env.ProgramFiles || "C:\\Program Files","Windows Defender","MpCmdRun.exe");
}

async function defender(bytes) {
  if (process.platform!=="win32") throw Error("Defender needs Windows");
  const tool=await defenderPath();
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"notenest-check-"));
  const name=path.join(dir,"upload.bin");
  try {
    await fs.writeFile(name,bytes,{flag:"wx",mode:0o600});
    // Scan a single file. Never let Defender rewrite it and return a clean result.
    await run(tool,["-Scan","-ScanType","3","-File",name,"-DisableRemediation"],
      {windowsHide:true,timeout:90000,maxBuffer:65536});
    return (await fs.readFile(name)).equals(bytes);
  } catch(err) {
    if (err.code===2) return false;
    throw err;
  } finally {
    await fs.rm(dir,{recursive:true,force:true,maxRetries:4,retryDelay:200});
  }
}

// Stream the original bytes, never a client path. A reply other than an explicit
// clean verdict (including truncation, a size limit or timeout) cannot pass.
async function clamd(bytes,env) {
  const socket = net.createConnection({
    host:env.CLAMD_HOST || "127.0.0.1", port:Number(env.CLAMD_PORT || 3310),
  });
  const timer=setTimeout(()=>socket.destroy(Error("Scanner timeout")),90000);
  let reply="";
  try {
    const result=new Promise((resolve,reject)=>{
      socket.on("error",reject);
      socket.on("close",()=>reject(Error("Incomplete scan")));
      socket.on("data",chunk=>{
        reply+=chunk.toString("utf8");
        if (reply.length>2048) return reject(Error("Invalid scanner reply"));
        if (!reply.includes("\0")) return;
        if (reply==="stream: OK\0") resolve(true);
        else if (/^stream: .+ FOUND\x00$/.test(reply)) resolve(false);
        else reject(Error("Scanner could not read file"));
      });
    });
    const send=async()=>{
      await once(socket,"connect");
      socket.write("zINSTREAM\0");
      for (let i=0;i<bytes.length;i+=65536) {
        const chunk=bytes.subarray(i,i+65536);
        const size=Buffer.alloc(4);
        size.writeUInt32BE(chunk.length);
        socket.write(size);
        if (!socket.write(chunk)) await once(socket,"drain");
      }
      socket.write(Buffer.alloc(4));
    };
    const [clean]=await Promise.all([result,send()]);
    return clean;
  } finally {
    clearTimeout(timer);
    socket.destroy();
  }
}

function scanner(env) {
  const mode=env.AV_SCANNER || (process.platform==="win32" ? "defender" : "clamd");
  if (mode==="defender") return defender;
  if (mode==="clamd") return bytes=>clamd(bytes,env);
  throw Error("AV_SCANNER must be defender or clamd.");
}

function uploadSecurity({env,check,sanitize,scan=sanitize && !env.CLAMD_HOST ? null : scanner(env)}) {
  let active=0;
  function authorize(req,res,next) {
    const id=req.params.action==="verify", listing=req.params.action==="listing";
    if (!id && !listing) {
      check(!req.is("multipart/form-data"),"Unexpected form upload.",400);
      return next();
    }
    check(req.user.role==="Seller" && (id
      ? ["Unverified","Rejected"].includes(req.user.verification)
      : req.user.verification==="Verified"));
    check(active<2,"Uploads are busy. Please try again shortly.",429);
    active++;
    let done=false;
    const release=()=>{ if (!done) {active--;done=true;} };
    res.once("close",release);
    res.once("finish",release);
    next();
  }
  async function inspect(req,res,next) {
    for (const group of Object.values(req.files||{})) {
      for (const file of group) {
        check(Buffer.isBuffer(file.buffer) && file.buffer.length,"Choose a readable file.",400);
        if (scan) {
          let verdict;
          try { verdict=await scan(file.buffer); } catch { /* Generic error only. */ }
          check(verdict!==false,"Antivirus did not clear this file. Choose a safe copy.",422);
          check(verdict===true,"Antivirus is unavailable or could not finish. Upload blocked. Please contact the administrator.",503);
        }
        if (sanitize) {
          const safe = await sanitize(file.buffer,file.name);
          check(Buffer.isBuffer(safe) && safe.length,"Could not safely process this file.",422);
          file.original=file.buffer;
          file.buffer=safe;
        }
      }
    }
    next();
  }
  return {authorize,inspect};
}
module.exports={scanner,uploadSecurity};
