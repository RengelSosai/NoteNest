import { createServer } from "node:http";
import { getConnectionString } from "@netlify/database";
import { onShutdown } from "@netlify/server";
import hostedApp from "../../backend/netlify.js";
import samples from "./course-pack.json" with {type:"json"};

let ready;
async function serve(req,res) {
  try {
    if (!ready) ready=hostedApp({connectionString:getConnectionString(),samples,env:process.env});
    const app=await ready;
    // Netlify terminates HTTPS. Do not trust a forwarding header from a visitor.
    req.headers["x-forwarded-proto"]="https";
    req.headers["x-forwarded-for"]=req.socket.remoteAddress;
    app(req,res);
  } catch(e) {
    ready=undefined;
    console.error("NoteNest startup",e.name,e.code || "configuration");
    res.writeHead(503,{"Content-Type":"application/json","Cache-Control":"no-store"});
    res.end(JSON.stringify({error:"NoteNest could not connect to its database. Please retry in a moment."}));
  }
}
onShutdown(async ({drained})=>{
  await drained;
  const app=await ready;
  await app?.locals.close();
});
export default createServer(serve);
