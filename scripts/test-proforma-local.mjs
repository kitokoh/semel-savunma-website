// node --import tsx scripts/test-proforma-local.mjs
// Append --web dist/public to also run the actual admin and customer UI in Chromium.
// Never loads .env. A fresh Postgres container, loopback HTTP API and disposable
// SMTP inbox exercise the real routes, sessions and MIME attachments together.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { trpcServer } from "@hono/trpc-server";
import { hash } from "bcryptjs";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { PDFDocument } from "pdf-lib";
import pg from "pg";

const loopback = "127.0.0.1";
const dbPassword = randomBytes(24).toString("hex");
const password = randomBytes(24).toString("hex");
const adminId = randomUUID();
const docker = (...args) => execFileSync("docker", args, {
  env: { ...process.env, POSTGRES_PASSWORD: dbPassword },
  encoding: "utf8", stdio: ["ignore","pipe","pipe"], timeout: 120_000, windowsHide: true,
}).trim();
assert.ok(["default","desktop-linux"].includes(docker("context","show")) && !process.env.DOCKER_HOST, "Local Docker required");
const container = docker("run", "--rm", "-d", "--pull=never", "--name", "semel-pf-" + randomUUID(),
  "--tmpfs", "/var/lib/postgresql/data:rw,size=384m", "-p", "127.0.0.1::5432",
  "-e", "POSTGRES_PASSWORD", "-e", "POSTGRES_DB=semel_proforma_qa","postgres:17-alpine");
assert.match(container, /^[a-f0-9]{64}$/);

const inbox = [];
let rejectNext = false, rejected = 0;
const smtp = createServer(socket => {
  socket.setTimeout(30000, () => socket.destroy());
  socket.on("error", () => socket.destroy());
  socket.setEncoding("ascii");
  socket.write("220 capture.test\r\n");
  let buffer = "", body = null;
  socket.on("data", chunk => {
    buffer += chunk;
    const lines = buffer.split("\r\n");
    buffer = lines.pop();
    for (const line of lines) {
      if (body !== null) {
        if (line !== ".") { body.push(line); continue; }
        if (rejectNext) {
          rejectNext = false; rejected++; socket.write("451 Retry later\r\n");
        } else {
          inbox.push(body.join("\r\n")); socket.write("250 Captured\r\n");
        }
        body = null;
      } else if (/^QUIT$/i.test(line)) socket.end("221 Bye\r\n");
      else if (line === "DATA") { body = []; socket.write("354 Send data\r\n"); }
      else if (/^(EHLO |HELO |MAIL FROM:|RCPT TO:)/i.test(line)) socket.write("250 OK\r\n");
      else socket.write("500 Unexpected command\r\n");
    }
  });
});
function attachment(recipient, pdf) {
  const matches = inbox.filter(mail => mail.includes("To: " + recipient + "\r\n") &&
    mail.includes("Content-Type: application/pdf") && mail.split("Content-Type: application/pdf")[1]
      .split("\r\n\r\n")[1].split("\r\n--")[0].replace(/\s/g,"") === pdf);
  assert.equal(matches.length, 1, "Exactly one identical PDF in the intended inbox");
  return matches[0];
}

let api, pool, appPool;
try {
  const address = docker("port", container, "5432/tcp");
  assert.match(address, /^127\.0\.0\.1:\d+$/);
  const connectionString = "postgres://postgres:" + dbPassword + "@" + address + "/semel_proforma_qa";
  pool = new pg.Pool({connectionString, max: 2, connectionTimeoutMillis: 4000});
  for (let i=0; ; i++) {
    try { await pool.query("SELECT 1"); break; }
    catch { if (i === 60) throw Error("Postgres readiness"); await wait(500); }
  }
  await migrate(drizzle(pool), { migrationsFolder:fileURLToPath(new URL("../drizzle/migrations",import.meta.url)) });
  const encrypted = await hash(password, 10);
  for (const [name,role] of [["super","admin"],["agent","admin"],["buyer","user"],["other","user"]]) {
    await pool.query("INSERT INTO users (id,email,password_hash,name,role) VALUES ($1,$2,$3,$4,$5)",
      [name === "super" ? adminId : randomUUID(), name+"@example.invalid", encrypted, "QA "+name,role]);
  }
  smtp.listen(0,loopback);
  await once(smtp,"listening");
  // Only the application imported below needs a test configuration.
  for (const key of Object.keys(process.env)) {
    if (/^(?:SEMEL_|MAIL_|VDS_|SMTP_|LOCAL_SMTP|FCM|FIREBASE|RESEND|POSTHOG|SENTRY|GITHUB_|GH_|AWS_|B2_|DATABASE_|PG|JWT_|OPENAI|AUTH_|IMAP|TWILIO|WHATSAPP)/i.test(key)) delete process.env[key];
  }
  Object.assign(process.env, {
    NODE_ENV:"test", DATABASE_URL:connectionString, DB_DRIVER:"tcp", AUTH_PROVIDER:"local",
    SUPER_ADMIN_ID:adminId, JWT_SECRET:randomBytes(32).toString("hex"),
    VDS_MAIL_ENABLED:"false", LOCAL_SMTP_ENABLED:"true", SMTP_HOST:loopback, SMTP_PORT:String(smtp.address().port),
    PUBLIC_BASE_URL:"http://localhost:3110",
  });
  const { appRouter } = await import("../server/routers.ts");
  const { createContext } = await import("../server/_core/context.ts");
  const { db } = await import("../server/_core/db.ts");
  appPool = db.$client;
  assert.equal(process.env.DATABASE_URL === connectionString && process.env.VDS_MAIL_ENABLED === "false", true);
  const app = new Hono();
  app.use("/trpc/*", trpcServer({router:appRouter,createContext:(_opts,c)=>createContext(c)}));
  api = serve({fetch:app.fetch,hostname:loopback,port:0});
  await once(api,"listening");
  const base = "http://127.0.0.1:"+api.address().port;
  console.log("Isolated PostgreSQL, HTTP and SMTP ready");
  async function session(name) {
    let cookie="";
    async function call(path,input,method="POST",expected=200) {
      const body = JSON.stringify({json:input});
      const url = base + "/trpc/" + path + (method==="GET" && input !== undefined ? "?input="+encodeURIComponent(body) : "");
      const res = await fetch(url,{method,redirect:"error",signal:AbortSignal.timeout(90000),
        headers:{"Content-Type":"application/json",cookie},body:method==="POST"?body:undefined});
      assert.equal(res.status,expected,name+" "+path+" HTTP "+res.status);
      if (res.headers.has("set-cookie")) cookie=res.headers.get("set-cookie").split(";")[0];
      if (expected!==200) return;
      return (await res.json()).result.data.json;
    }
    await call("auth.login",{email:name+"@example.invalid",password});
    assert.ok(cookie);
    return { query:(method,input,status)=>call("commercialFlow."+method,input,"GET",status),
      send:(method,input,status)=>call("commercialFlow."+method,input,"POST",status),
      privileged:async()=> (await call("admin.privileges",undefined,"GET")).superAdmin };
  }
  const admin=await session("super"), agent=await session("agent"), buyer=await session("buyer"), other=await session("other");
  assert.ok(await admin.privileged()); assert.equal(await agent.privileged(),false);
  await buyer.query("list",{},403);
  const client="buyer@example.invalid";
  const person={customerName:"QA Buyer",customerCompany:"DEMO",customerEmail:client,customerCountry:"France",currency:"EUR"};
  const lines=[{productCode:"QA-101",productName:"Fixture A",quantity:4,fulfillmentPath:"stock",unitPrice:"12.50"},
    {productCode:"QA-102",productName:"Fixture B",quantity:2,fulfillmentPath:"production",unitPrice:"19.25"}];
  for (const [operator,locale,fail] of [[admin,"en",false],[agent,"fr",true]]) {
    const dossier=await operator.send("create",{...person,locale,lines});
    const draft={dossierId:dossier.id,lines,shippingAmount:"10.00",taxAmount:"1.50"};
    const preview=await operator.query("previewOffer",{...person,...draft,locale,reference:dossier.reference});
    assert.equal(preview.total,"100.00");
    const incomplete=await operator.send("saveOfferDraft",{...draft,lines:[lines[0],{...lines[1],unitPrice:"0"}]});
    assert.ok(incomplete.ok);
    const selection={offerId:incomplete.offerId};
    const privateDraft=(await buyer.query("mine")).find(item=>item.id===dossier.id);
    assert.deepEqual(privateDraft.offers, [], "Draft prices stay private");
    assert.equal((await operator.send("validateOffer",selection)).ok,false);
    assert.equal((await operator.send("saveOfferDraft",draft)).offerId,selection.offerId);
    assert.equal((await operator.send("publishOffer",selection)).ok,false);
    assert.ok((await operator.send("validateOffer",selection)).ok);
    assert.ok((await operator.send("saveOfferDraft",draft)).ok);
    assert.equal((await operator.send("publishOffer",selection)).ok,false);
    assert.ok((await operator.send("validateOffer",selection)).ok);
    const published=await operator.send("publishOffer",selection);
    assert.ok(published.sent, "Offer delivery: "+(published.detail??published.error));
    attachment(client,(await buyer.query("offerPdfMine",selection)).pdf);
    assert.equal((await operator.query("get",{id:dossier.id})).order,null);
    const {order}=await buyer.send("acceptMine",selection);
    assert.ok(order?.id);
    assert.equal((await buyer.send("acceptMine",selection)).order.id,order.id);
    const input={orderId:order.id,deliveryTerms:"LOCAL TEST ONLY"};
    await buyer.send("issueProforma",input,403);
    rejectNext=fail;
    const result=await operator.send("issueProforma",input);
    assert.ok(result.ok,"Create PF: "+result.error);
    assert.equal(result.sent,!fail);
    const pf=result.proforma;
    assert.equal(Number(pf.total),100);
    assert.equal((await operator.send("issueProforma",input)).ok,false);
    const mine=(await buyer.query("mine")).find(d=>d.id===dossier.id);
    assert.equal(mine.order.proformas.length,1);
    assert.equal(mine.order.proformas[0].id,pf.id);
    const {pdf}=await buyer.query("proformaPdfMine",{proformaId:pf.id});
    await other.query("proformaPdfMine",{proformaId:pf.id},404);
    const docs=await operator.query("proformas",{orderId:order.id});
    assert.equal(docs.length,1);
    assert.ok(docs[0].pdfBase64===pdf && pdf===pf.pdfBase64);
    const bytes=Buffer.from(pdf,"base64");
    const file=await PDFDocument.load(bytes);
    assert.ok(file.getPageCount()>0);
    const retry=()=>operator.send("retryDocument",{id:pf.id,kind:"proforma"});
    if (fail) { assert.equal(rejected,1); await Promise.all([retry(),retry()]); }
    assert.ok((await retry()).sent);
    const message=attachment(client,pdf);
    const html=Buffer.from(message.split("\r\n\r\n")[2].split("\r\n--")[0],"base64").toString();
    assert.ok(html.includes('lang="'+locale+'"') && html.includes(pf.number));
    const status=await pool.query("SELECT status FROM commercial_notifications WHERE id=$1 AND template='order_proforma'",[pf.id]);
    assert.deepEqual(status.rows,[{status:"sent"}]);
    console.log(locale, fail?"SMTP failure then concurrent retries":"First send", "OK: 2 lines, EUR 100, one order and proforma,",file.getPageCount(),"pages,",bytes.length,"bytes identical to customer and admin copies, other customer denied.");
  }
  if (process.argv.includes("--web")) {
    const basket=[];
    for (const line of lines) {
      const productId=randomUUID();
      await pool.query("INSERT INTO products(id,code,category,platform,name_fr,name_tr,name_ar,name_en,active) VALUES ($1,$2,'mecanique','test',$3,$3,$3,$3,true)",
        [productId,line.productCode,line.productName]);
      basket.push({...line,productId});
    }
    await browserFlow(base,buyer,client,basket);
  }
} finally {
  api?.close(); api?.closeAllConnections?.();
  smtp.close();
  try { await Promise.all([appPool?.end(), pool?.end()]); }
  finally { docker("stop","--time","2",container); }
}

// Optional after a local web build. Only static files are served by Playwright.
// Authentication, document requests and the entire commercial flow use the HTTP server above.
async function browserFlow(base, buyer, client, basket) {
  const { createRequire } = await import("node:module");
  const { chromium } = createRequire(new URL("../e2e/package.json", import.meta.url))("playwright");
  const { readFileSync, existsSync } = await import("node:fs");
  const { resolve, join } = await import("node:path");
  const { CONSENT_COOKIE, CONSENT_VERSION } = await import("../client/src/lib/cookieConsent.ts");
  const root = resolve(process.argv[process.argv.indexOf("--web")+1] || "dist/public");
  assert.ok(existsSync(join(root,".vite/manifest.json")), "Build the local client first");
  const browser = await chromium.launch({timeout:240000});
  try {
    async function login(name,width) {
      const ctx=await browser.newContext({viewport:{width,height:920},serviceWorkers:"block",locale:"en"});
      await ctx.addCookies([{name:CONSENT_COOKIE,url:base,value:encodeURIComponent(JSON.stringify({
        version:CONSENT_VERSION,analytics:false,marketing:false,savedAt:Date.now(),
      }))}]);
      const login=await ctx.request.post(base+"/trpc/auth.login",{data:{json:{email:name+"@example.invalid",password}},maxRedirects:0});
      assert.equal(login.status(),200);
      await ctx.route("**/*",async route=>{
        const req=route.request(), url=new URL(req.url());
        if (url.origin!==base) return route.abort();
        if (url.pathname.startsWith("/trpc/")) return route.continue();
        if (req.method()!=="GET") return route.abort();
        if (req.resourceType()==="document") return route.fulfill({path:join(root,"index.html")});
        if (!/^\/(?:assets|images|fonts)\/[A-Za-z0-9._/-]+$/.test(url.pathname) || url.pathname.includes("..")) return route.abort();
        for (const folder of [root,resolve("client/public")]) {
          const path=join(folder,url.pathname);
          if (existsSync(path)) return route.fulfill({path});
        }
        return route.abort();
      });
      const page=await ctx.newPage();
      page.setDefaultTimeout(60000);
      return page;
    }
    const desk=await login("super",1440), mobile=await login("buyer",390);
    const button = (page,name)=>page.getByRole("button",{name});
    const click = async (page,locator,endpoint)=>{
      const [response]=await Promise.all([
        page.waitForResponse(r=>r.url().includes("/trpc/") && r.url().includes("commercialFlow."+endpoint)), locator.click(),
      ]);
      assert.ok(response.ok(), endpoint+" failed HTTP "+response.status());
      const result=await response.json();
      const entries=Array.isArray(result)?result:[result];
      const match=entries.find(v=>endpoint==="request" ? !!v.result?.data?.json?.reference : v.result?.data?.json?.ok===true);
      assert.ok(match, endpoint+" rejected");
      return match.result.data.json;
    };
    await mobile.goto(base+"/en/hesabim/yeni-siparis",{waitUntil:"domcontentloaded"});
    await mobile.locator("#pick").fill("QA-10");
    await mobile.locator('button[aria-label$="— Fixture A"]').waitFor({timeout:30000}).catch(async err=>{
      console.log("Synthetic basket", (await mobile.locator("main").innerText()).replace(/\s+/g," ").slice(0,170));
      throw err;
    });
    for (const line of basket) {
      await mobile.locator('button[aria-label$="— '+line.productName+'"]').click();
      await mobile.locator("#q-"+line.productId).fill(String(line.quantity));
    }
    await button(mobile,/^review request/i).click();
    const doc=await click(mobile,mobile.locator('form:visible button[type="submit"]').last(),"request");
    assert.ok(doc.id && doc.notification.customerEmailSent);
    assert.deepEqual(doc.lines.map(l=>l.quantity),basket.map(l=>l.quantity));
    console.log("Browser: customer basket, two items, one quote request and acknowledgement");
    async function openAdmin() {
      await desk.goto(base+"/en/admin/parcours-commercial",{waitUntil:"domcontentloaded"});
      await button(desk.getByRole("listitem").filter({hasText:doc.reference}),/^open$/i).click();
    }
    await openAdmin();
    await button(desk,/^prepare quote$/i).click();
    await desk.getByPlaceholder("Unit price").nth(0).fill("12,50");
    await desk.getByPlaceholder("Unit price").nth(1).fill("19.25");
    await desk.getByPlaceholder("Shipping").fill("10");
    await desk.getByPlaceholder("Taxes").fill("1,50");
    await button(desk,/^preview$/i).click();
    await desk.getByText("Preview · Total 100.00 EUR",{exact:true}).waitFor();
    await click(desk,button(desk,/^save draft$/i),"saveOfferDraft");
    await click(desk,button(desk,/^validate offer$/i),"validateOffer");
    const sent=await click(desk,button(desk,/^publish and send$/i),"publishOffer");
    assert.ok(sent.sent);
    attachment(client,sent.pdf);
    console.log("Browser: submitted preview, draft, approval and quote PDF to capture");
    const dossierUrl=base+"/en/hesabim/dossiers/"+doc.id;
    await mobile.goto(dossierUrl,{waitUntil:"domcontentloaded"});
    await mobile.locator('button[aria-controls="dossier-accept-panel"]').click();
    const decision=await click(mobile,mobile.locator("#dossier-accept-confirm"),"acceptMine");
    assert.ok(decision.order?.id);
    await openAdmin();
    const issued=await click(desk,button(desk,/^create and send proforma invoice$/i),"issueProforma");
    assert.ok(issued.sent);
    assert.equal(issued.proforma.orderId,decision.order.id);
    await mobile.goto(dossierUrl,{waitUntil:"domcontentloaded"});
    const latest=mobile.getByText(issued.proforma.number,{exact:true}).first().locator("../..");
    const [download]=await Promise.all([mobile.waitForEvent("download"),button(latest,/^download pdf$/i).click()]);
    const bytes=readFileSync(await download.path());
    const ownerCopy=await buyer.query("proformaPdfMine",{proformaId:issued.proforma.id});
    assert.ok(bytes.toString("base64")===ownerCopy.pdf && ownerCopy.pdf===issued.proforma.pdfBase64);
    attachment(client,ownerCopy.pdf);
    console.log("Browser: 390px customer acceptance, order, admin issue and customer PDF download identical to SMTP, bytes="+bytes.length);
  } finally { await browser.close(); }
}
