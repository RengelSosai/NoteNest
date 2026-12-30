const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const { PDFDocument } = require("pdf-lib");
const request = require("supertest");
const create = require("../backend/server");
const curriculum = require("../database/ictModules.json");

const pass = () => crypto.randomBytes(20).toString("hex");
const user = (role, extra={}) => ({
  role, email: crypto.randomUUID()+"@example.test", password: pass(), name:"Test Student", ...extra
});
const post = (client, action, body) => client.post("/api/"+action).set("X-NoteNest","1").send(body);
const form = (client, action) => client.post("/api/"+action).set("X-NoteNest","1");
const state = client => client.get("/api/state").expect(200).then(r=>r.body);
async function pdf(pages=1) {
  const doc = await PDFDocument.create();
  for (let i=1; i<=pages; i++) doc.addPage().drawText("NoteNest test page "+i);
  return Buffer.from(await doc.save());
}
async function fixture(t,services={},settings={}) {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"nn-test-"));
  const admin=user("Admin");
  const env={DATA_DIR:dir,ADMIN_EMAIL:admin.email,ADMIN_PASSWORD:admin.password,
    SAMPLE_NOTES:"0",PUBLIC_APP_URL:"https://demo.example.test",...settings};
  const app=await create(env,async()=>null,services);
  t.after(async()=>{await app.locals.close(); await fs.rm(dir,{recursive:true,force:true});});
  const sql=(query,...args)=>{
    const db=new DatabaseSync(path.join(dir,"notenest.db"));
    try {return db.prepare(query)[query.startsWith("SELECT")?"all":"run"](...args);}
    finally {db.close();}
  };
  const login=async (details,register=false)=>{
    const client=request.agent(app);
    await post(client,"auth",{...details,register}).expect(200);
    return client;
  };
  return {app, env, login, admin, sql, dir};
}

test("All 50 supplied modules, including 2 + 7 fourth-year subjects, are available without sample listings",async t=>{
  const {app}=await fixture(t);
  const {body}=await request(app).get("/api/modules").expect(200);
  assert.equal(new Set(curriculum.map(m=>m[0])).size,50);
  for (const [code,subject,year,semester] of curriculum) {
    const m=body.modules.find(m=>m.code===code);
    assert.deepEqual([m.subject,m.year,m.semester],[subject,year,semester]);
  }
  const final=body.modules.filter(m=>m.year===4);
  assert.deepEqual([1,2].map(s=>final.filter(m=>m.semester===s).length),[2,7]);
});

test("Password changes keep the current session and revoke all other devices",async t=>{
  const {login}=await fixture(t);
  const details=user("Buyer");
  const a=await login(details,true), b=await login(details);
  const password=pass();
  await post(a,"password",{current:details.password,password}).expect(200);
  assert.equal((await state(a)).user.email,details.email);
  assert.equal((await state(b)).user,undefined);
  await post(b,"auth",details).expect(401);
  await post(b,"auth",{...details,password}).expect(200);
});

test("Normal admin login, password reset and deactivation revoke student sessions", async t=>{
  const {login,admin}=await fixture(t);
  const staff=await login(admin);
  const details=user("Seller");
  const seller=await login(details,true);
  const {id}= (await state(seller)).user;
  const password=pass();
  await post(staff,"adminResetPassword",{id,password}).expect(200);
  assert.equal((await state(seller)).user,undefined);
  await post(seller,"auth",{...details,password}).expect(200);
  await post(staff,"toggleMember",{id}).expect(200);
  assert.equal((await state(seller)).user,undefined);
  await post(seller,"auth",{...details,password}).expect(401);
});

test("Recovery links work once for members and administrators without exposing a token in the API",async t=>{
  const mail=[];
  const {login,admin,app}=await fixture(t,{sendMail:(email,subject,text)=>mail.push({email,subject,text})});
  const guest=request(app);
  const unknown=await post(guest,"recover",{email:user("Buyer").email}).expect(200);
  assert.equal(mail.length,0);
  for (const person of [user("Seller"),admin]) {
    const staff=person.role==="Admin";
    const active=await login(person,!staff);
    const result=await post(guest,"recover",{email:person.email,admin:staff}).expect(200);
    assert.deepEqual(result.body,unknown.body);
    const sent=mail.pop();
    assert.equal(sent.email,person.email);
    const link=new URL(sent.text.split("\n")[2]);
    assert.equal(link.origin,"https://demo.example.test");
    assert.equal(link.search,"");
    const token=new URLSearchParams(link.hash.split("?")[1]).get("token");
    const password=pass();
    const body={token,password,admin:staff};
    await post(guest,"reset",body).expect(200);
    await post(guest,"reset",body).expect(400);
    assert.equal((await state(active)).user,undefined);
    await login({...person,password});
  }
});

test("Maintenance blocks student access while the administrator can restore service",async t=>{
  const {login,admin,app}=await fixture(t);
  const staff=await login(admin), student=user("Buyer");
  const client=await login(student,true);
  await post(staff,"maintenance",{enabled:true}).expect(200);
  assert.equal((await state(client)).maintenance,true);
  await post(request(app),"auth",student).expect(503);
  await login(admin);
  await post(staff,"maintenance",{enabled:false}).expect(200);
  await login(student);
});

test("Hosted mode requires HTTPS, disables terminal recovery and keeps private files off the web", async t=>{
  const {app}=await fixture(t,{}, {NODE_ENV:"production",RECOVERY_MODE:"demo"});
  await request(app).get("/healthz").expect(200);
  await request(app).get("/api/state").expect(403);
  const secure=r=>r.set("X-Forwarded-Proto","https");
  for(const file of ["/.env","/data/notenest.db","/.git/config","/backend/server.js"])
    await secure(request(app).get(file)).expect(404);
  await secure(request(app).get("/api/state")).expect(200);
  const {body} = await secure(post(request(app),"recover",{email:user("Buyer").email})).expect(200);
  assert.equal(body.review,true);
  assert.equal(body.local,undefined);
  assert.doesNotMatch(body.message,/terminal|token=|localhost/);
  const guest=await secure(request(app).get("/api/state"));
  assert.deepEqual(guest.body.recovery,{student:"review",admin:"owner",passkey:true});
});

test("Seller ID is checked, approved and removed. A targeted upload reaches the requesting buyer only",async t=>{
  const {app,login,admin,sql,dir}=await fixture(t,{scan:async()=>true});
  const staff=await login(admin), buyer=await login(user("Buyer"),true);
  const other=await login(user("Buyer"),true);
  const moduleId=(await state(buyer)).modules.find(m=>m.code==="TICT3142").id;
  const fields={moduleId,title:"2026",kind:"Notes",agree:"on"};
  await post(buyer,"request",fields).expect(200);
  const seller=await login(user("Seller",{name:"Nila Perera"}),true);
  const {requests,user:member,alerts}=await state(seller);
  assert.equal(requests.length,1);
  assert.equal(requests[0].buyer,undefined);
  assert.equal(alerts.filter(a=>a.id===requests[0].noticeId).length,1);
  assert.ok((await state(staff)).alerts.some(a=>a.kind==="material-request"));
  const id=member.id;
  await form(seller,"verify").field("registration","2025/DEMO/001").attach("identity",await pdf(),"sample.pdf").expect(200);
  const key=sql("SELECT identityKey FROM users WHERE id=?",id)[0].identityKey;
  await fs.access(path.join(dir,key));
  await post(staff,"verifyDecision",{id,ok:true}).expect(409);
  const ticket=await post(staff,"identity",{id}).expect(200);
  const viewed=await staff.get(ticket.body.url).expect(200);
  const receipt=viewed.headers["x-notenest-review"];
  await post(staff,"screenIdentity",{id,receipt}).expect(200);
  await post(staff,"review",{id,receipt,type:"identity",confirmed:true,checkedCard:true,checkedRecord:true}).expect(200);
  await post(staff,"verifyDecision",{id,ok:true}).expect(200);
  await assert.rejects(fs.access(path.join(dir,key)),{code:"ENOENT"});
  const bytes=await pdf(4);
  const upload=()=>form(seller,"listing").field({...fields,requestId:requests[0].id,
    price:"100",description:"Social and Professional Issues in IT"}).attach("pdf",bytes,"notes.pdf");
  await upload().expect(200);
  const {body}=await request(app).get("/api/catalogue").expect(200);
  const [item]=body.listings;
  assert.equal(item.title,fields.title);
  assert.equal(item.fileKey,undefined);
  const link=(await state(buyer)).alerts.find(a=>a.kind==="request-match");
  assert.equal(link.listingId,item.id);
  assert.equal((await state(other)).alerts.some(a=>a.listingId===item.id),false);
  const update=(await state(seller)).alerts.find(a=>a.kind==="request-upload");
  assert.ok(update && !update.listingId);
  const preview=await request(app).get("/api/catalogue/"+item.id+"/preview").expect(200);
  assert.equal((await PDFDocument.load(preview.body)).getPageCount(),2);
  await upload().expect(409);
  assert.ok((await state(staff)).alerts.some(a=>a.kind==="duplicate-pdf"));
});

test("The server refuses uploads on failed or unavailable scanning",async t=>{
  let verdict=false;
  const {login,sql}=await fixture(t,{scan:async()=>verdict});
  const seller=await login(user("Seller"),true);
  const send=async code=>form(seller,"verify").field("registration","2025/TEST/333")
    .attach("identity",await pdf(),"sample.pdf").expect(code);
  await send(422);
  verdict=undefined;
  await send(503);
  assert.equal(sql("SELECT * FROM identityClaims").length,0);
});

test("Hosted document safety reconstructs page images, drops metadata and rejects active content",async ()=>{
  const {sanitize,preview}=require("../backend/documentSafety");
  const original=await PDFDocument.load(await pdf(1));
  original.setTitle("Private document metadata");
  const safe=await sanitize(Buffer.from(await original.save()),"guide.pdf");
  const clean=await PDFDocument.load(safe);
  assert.equal(clean.getPageCount(),1);
  assert.equal(clean.getTitle(),undefined);
  assert.equal((await preview(safe)).subarray(0,2).toString("hex"),"ffd8");
  original.addJavaScript("test","void 0");
  await assert.rejects(sanitize(Buffer.from(await original.save()),"active.pdf"),{status:422});
  await assert.rejects(sanitize(Buffer.from("invalid file"),"fake.pdf"),{status:422});
});

test("An administrator can be initialized with a private precomputed hash only",async t=>{
  const password=pass(),salt=crypto.randomBytes(16).toString("hex");
  const {admin,login}=await fixture(t,{}, {
    ADMIN_PASSWORD:undefined,NOTENEST_ADMIN_HASH:salt+":"+crypto.scryptSync(password,salt,64).toString("hex"),
  });
  assert.equal((await state(await login({...admin,password}))).user.role,"Admin");
});

test("Admin-assisted reset is private, single-use and bound to an active student",async t=>{
  const {app,admin,login,sql}=await fixture(t);
  const person=user("Buyer");
  const student=await login(person,true), staff=await login(admin), guest=request(app);
  const unknown=await post(guest,"recover",{email:user("Seller").email}).expect(200);
  const response=await post(guest,"recover",{email:person.email}).expect(200);
  assert.deepEqual(response.body,unknown.body);
  assert.equal(response.body.review,true);
  assert.deepEqual((await post(guest,"recover",{email:admin.email}).expect(200)).body,unknown.body);
  await post(guest,"recover",{email:person.email}).expect(429);
  const data=await state(staff);
  assert.equal(data.resetRequests.length,1);
  assert.equal(data.alerts.filter(a=>a.kind==="password-reset").length,1);
  assert.equal((await state(student)).resetRequests,undefined);
  assert.equal((await state(student)).alerts.some(a=>a.kind==="password-reset"),false);
  const {requestId,email}=data.resetRequests[0];
  assert.equal(email,person.email);
  const issue={requestId,action:"issue",verified:true};
  await post(guest,"admin/recovery",issue).expect(403);
  await post(student,"admin/recovery",issue).expect(403);
  await post(staff,"admin/recovery",{...issue,verified:false}).expect(400);
  const issueLink=async()=>{
    const {body}=await post(staff,"admin/recovery",issue).set("Host","wrong.example.test").expect(200);
    const url=new URL(body.link);
    assert.equal(url.origin,"https://demo.example.test");
    assert.equal(url.search,"");
    assert.equal(body.email,person.email);
    assert.ok(body.expires>Date.now() && body.expires<=Date.now()+900000);
    return new URLSearchParams(url.hash.split("?")[1]).get("token");
  };
  const old=await issueLink(), token=await issueLink(), password=pass();
  assert(!JSON.stringify(await state(staff)).includes(token));
  assert(!JSON.stringify(sql("SELECT * FROM passwordResets")).includes(token));
  await post(guest,"reset",{token:old,password}).expect(400);
  await post(guest,"reset",{token,password,admin:true}).expect(400);
  const results=await Promise.all([1,2].map(()=>post(request(app),"reset",{token,password})));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);
  assert.equal((await state(student)).user,undefined);
  await post(guest,"auth",person).expect(401);
  await login({...person,password});
  assert.equal((await state(staff)).resetRequests.length,0);
  await post(staff,"admin/recovery",issue).expect(409);
});

test("Expired, dismissed and superseded recovery requests cannot be used",async t=>{
  const {app,admin,login,sql}=await fixture(t);
  const staff=await login(admin), guest=request(app);
  for (const reason of ["expiry","dismiss","suspend","password","age"]) {
    const person=user("Seller");
    const active=await login(person,true);
    const {id}=(await state(active)).user;
    await post(guest,"recover",{email:person.email}).expect(200);
    const {requestId}=(await state(staff)).resetRequests.find(r=>r.email===person.email);
    const issue={requestId,action:"issue",verified:true};
    if (reason==="age") {
      sql("UPDATE passwordResets SET createdAt=0 WHERE id=?",id);
      await post(staff,"admin/recovery",issue).expect(409);
      continue;
    }
    const {body}=await post(staff,"admin/recovery",issue).expect(200);
    const token=new URLSearchParams(new URL(body.link).hash.split("?")[1]).get("token");
    if (reason==="expiry") sql("UPDATE passwordResets SET expires=0 WHERE id=?",id);
    if (reason==="dismiss") await post(staff,"admin/recovery",{requestId,action:"dismiss"}).expect(200);
    if (reason==="suspend") await post(staff,"toggleMember",{id}).expect(200);
    if (reason==="password") await post(active,"password",{current:person.password,password:pass()}).expect(200);
    await post(guest,"reset",{token,password:pass()}).expect(400);
  }
});

test("Passkey management requires a session and current password, and setup expires on logout",async t=>{
  const {login,app}=await fixture(t);
  const person=user("Seller"),guest=request(app);
  const student=await login(person,true);
  assert.equal((await state(student)).user.passkey,false);
  await post(guest,"passkey/enroll",{current:person.password}).expect(401);
  await post(student,"passkey/enroll",{current:pass()}).expect(400);
  await post(student,"passkey/remove",{current:pass()}).expect(400);
  const {body}=await post(student,"passkey/enroll",{current:person.password}).expect(200);
  assert.equal(body.options.rp.id,"demo.example.test");
  assert.equal(body.options.authenticatorSelection.userVerification,"required");
  assert.equal(body.options.authenticatorSelection.residentKey,"required");
  await post(student,"logout",{}).expect(200);
  await post(student,"passkey/save",{nonce:body.nonce}).expect(401);
  const next=await login(person);
  await post(next,"passkey/save",{nonce:body.nonce}).expect(400);
  const {body:recovery}=await post(guest,"passkey/start",{}).expect(200);
  assert.equal(recovery.options.userVerification,"required");
  assert.equal(recovery.options.rpId,"demo.example.test");
  assert.equal(recovery.options.allowCredentials?.length || 0,0);
});

test("A rejected email returns the request to the admin for the registered address only",async t=>{
  const delivered=[];
  const {login,admin,app}=await fixture(t,{sendMail:async email=>{
    delivered.push(email);
    throw Error("Provider rejected this message");
  }});
  const person=user("Buyer");
  const staff=await login(admin);
  await login(person,true);
  await post(request(app),"recover",{email:person.email,recipient:"other@example.test"}).expect(200);
  let data;
  for(let i=0;i<20;i++) {
    data=await state(staff);
    if (data.resetRequests.length) break;
    await new Promise(r=>setTimeout(r,10));
  }
  assert.deepEqual(delivered,[person.email]);
  assert.equal(data.resetRequests.length,1);
  assert.equal(data.resetRequests[0].email,person.email);
  assert.equal(data.resetRequests[0].expires,null);
  assert.ok(data.alerts.some(a=>a.kind==="password-reset" && a.message.includes(person.email)));
  assert(!JSON.stringify(data).includes("#reset-password?"));
});

test("Brevo sends a one-time link only to the registered address, never the recovery page",async t=>{
  const sent=[];
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    sent.push({url,method:options.method,message:JSON.parse(options.body)});
    return {ok:true};
  });
  const {app,login}=await fixture(t,{}, {BREVO_FROM:"team@example.com",BREVO_API_KEY:pass()});
  const account=user("Buyer"),guest=request(app);
  await login(account,true);
  assert.equal((await state(guest)).recovery.student,"email");
  const unknown=await post(guest,"recover",{email:"unknown@example.test"}).expect(200);
  assert.equal(sent.length,0);
  const result=await post(guest,"recover",{email:account.email.toUpperCase(),recipient:"different@example.test",inbox:true}).expect(200);
  assert.deepEqual(result.body,unknown.body);
  assert.equal(result.body.mailbox,undefined);
  assert.equal(sent.length,1);
  assert.equal(sent[0].url,"https://api.brevo.com/v3/smtp/email");
  assert.equal(sent[0].method,"POST");
  assert.deepEqual(sent[0].message.to,[{email:account.email}]);
  const reset=new URL(sent[0].message.textContent.split("\n")[2]);
  assert.equal(reset.origin,"https://demo.example.test");
  const token=new URLSearchParams(reset.hash.split("?")[1]).get("token");
  assert.ok(token && !JSON.stringify(result.body).includes(token));
  const password=pass();
  await post(guest,"reset",{token,password}).expect(200);
  await post(guest,"reset",{token,password}).expect(400);
  await login({...account,password});
});
