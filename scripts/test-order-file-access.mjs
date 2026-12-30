// Only called from the disposable PostgreSQL rehearsal. All HTTP listeners
// bind to loopback. The file endpoint is a counter, not a real storage service.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { hash } from "bcryptjs";

export async function checkOrderFileAccess({query,owner,other,staff,storageKey}) {
  assert.match(process.env.DATABASE_URL ?? "", /^postgres:\/\/postgres:[0-9a-f]{48}@127\.0\.0\.1:\d+\/semel_qa$/);
  assert.equal(process.env.NODE_ENV,"test");
  const { authProvider } = await import("../server/_core/auth.ts");
  const { serveMedia, decodeShipmentPhoto } = await import("../server/media-service.ts");
  const { createOrderPhoto, listOrderDocuments } = await import("../server/db.ts");
  const password = randomBytes(24).toString("hex");
  const encoded = await hash(password, 4);
  // Exercise the regular login and session cookie on synthetic accounts.
  async function session(id) {
    const [{email}] = await query(
      "UPDATE users SET email=lower(email), password_hash=$1 WHERE id=$2 RETURNING email", [encoded,id]);
    const login = new Hono().post("/",async c=>{
      await authProvider().login(c,email,password);
      return c.body(null,204);
    });
    const result = await login.request("/",{method:"POST"});
    assert.equal(result.status,204);
    const cookie = result.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    return cookie;
  }
  const ownerCookie = await session(owner);
  const otherCookie = await session(other);
  const staffCookie = await session(staff);
  const app = new Hono();
  let reads = 0;
  app.get("/media/:id",serveMedia);
  app.all("/app-storage/*",c=>{reads++;return c.text("fixture");});
  app.get("/ready",c=>c.text("ok"));
  const orderId = storageKey.split("/")[1];
  const jpeg = readFileSync(new URL("../client/public/images/apc.jpg",import.meta.url));
  const image = decodeShipmentPhoto(jpeg.toString("base64"));
  assert.deepEqual(image,jpeg);
  assert.equal(decodeShipmentPhoto(jpeg.subarray(0,500).toString("base64")),null);
  assert.equal(decodeShipmentPhoto(Buffer.from("not a photo").toString("base64")),null);
  const photo = await createOrderPhoto({orderId,storageKey,jpeg:image,uploadedBy:staff,
    title:"Private",fileName:"proof.jpg",size:jpeg.length,contentType:"image/jpeg",locale:"tr"});
  assert.equal(photo.url,"/media/order-photo-"+photo.id);
  assert.equal(photo.storageKey,null);
  assert.ok(!("privateJpeg" in photo));
  const listed = (await listOrderDocuments(orderId)).find(doc=>doc.id === photo.id);
  assert.equal(listed.url,photo.url);
  assert.ok(!("privateJpeg" in listed));
  async function checkPhoto(cookie,status) {
    const response = await app.request(photo.url,{headers:cookie?{cookie}:{}});
    assert.equal(response.status,status);
    assert.match(response.headers.get("cache-control")??"",/no-store/);
    const result = Buffer.from(await response.arrayBuffer());
    if (status === 200) {
      assert.equal(response.headers.get("content-type"),"image/jpeg");
      assert.deepEqual(result,jpeg);
    } else assert.equal(result.length,0);
  }
  await checkPhoto(null,401);
  await checkPhoto(ownerCookie,200);
  await checkPhoto(otherCookie,404);
  await checkPhoto(staffCookie,200);
  console.log("Private shipment photo OK: authenticated byte-for-byte read, private listing and access isolation.");
  // Docker Desktop doesn't share Windows loopback with Linux containers.
  // The Linux CI below additionally runs the actual production Caddy rule.
  if (process.platform === "win32" && !process.env.CI) {
    const direct = async (cookie,status) => {
      const r = await app.request("/media/order-file-access",{headers:{
        "X-Forwarded-Uri":"/app-storage/"+storageKey,"X-Forwarded-Method":"GET",...(cookie?{cookie}:{})}});
      assert.equal(r.status,status);
    };
    await direct(null,401);
    await direct(ownerCookie,204);
    await direct(otherCookie,404);
    await direct(staffCookie,204);
    await query("UPDATE users SET role='user' WHERE id=$1",[staff]);
    await checkPhoto(staffCookie,404);
    await direct(staffCookie,404);
    console.log("Windows: checked the authorization endpoint directly. Run Linux CI to verify Caddy.");
    return;
  }
  const server = serve({fetch:app.fetch,hostname:"127.0.0.1",port:0});
  const name = "semel-file-test-"+randomBytes(8).toString("hex");
  const docker = (...args)=>execFileSync("docker",args,{encoding:"utf8",timeout:30000}).trim();
  let started = false;
  try {
    if (!server.listening) await once(server,"listening");
    // Docker Desktop runs the proxy in a VM. Keep the HTTP test server and
    // the published listener on the host loopback, including on Windows.
    const desktop = process.platform === "win32" || process.platform === "darwin";
    const backend = (desktop ? "host.docker.internal:" : "127.0.0.1:")+server.address().port;
    const reserve = createServer().listen(0,"127.0.0.1");
    await once(reserve,"listening");
    const edge = "127.0.0.1:"+reserve.address().port;
    await new Promise(resolve=>reserve.close(resolve));
    const config = readFileSync(new URL("../Caddyfile.production",import.meta.url),"utf8").replaceAll("\r\n","\n");
    const snippet = config.match(/^\(order_file_access\) \{[\s\S]*?^\}/m)?.[0];
    assert.ok(snippet);
    for(const host of ["semelsavunma.com, www.semelsavunma.com","www.semelsavunma.com.tr, semelsavunma.com.tr","193.111.76.178"]) {
      assert.ok(config.split(host+" {\n")[1]?.split("\n}")[0].includes("import order_file_access"));
    }
    const rollout = readFileSync(new URL("./rollout.sh",import.meta.url),"utf8");
    assert.ok(rollout.includes("s/forward_auth @stored_files app:3000/forward_auth @stored_files $candidate:3000/"));
    const local = `{
      admin off
      auto_https off
    }
    ${snippet.replaceAll("app:3000",backend)}
    http://${desktop ? ":8080" : edge} {
      ${desktop ? "" : "bind 127.0.0.1"}
      import order_file_access
      reverse_proxy ${backend}
    }`;
    const image = readFileSync(new URL("../docker-compose.production.yml",import.meta.url),"utf8")
      .match(/image: (caddy:[\d.]+-alpine)\b/)?.[1];
    assert.ok(image);
    const network = desktop ? ["--publish",edge+":8080"] : ["--network","host"];
    docker("run","--rm","--detach",...network,"--name",name,"--env","CONFIG="+local,
      image,"sh","-c",'printf "%s\\n" "$CONFIG" | caddy run --config - --adapter caddyfile');
    started = true;
    const url = "http://"+edge;
    let ready = false;
    for(let i=0;i<100;i++){
      if(await fetch(url+"/ready", {signal:AbortSignal.timeout(1000)}).then(r=>r.ok,()=>false)){ready=true;break;}
      await delay(100);
    }
    assert.ok(ready, "Local Caddy test proxy could not reach the isolated order fixture");
    const path = "/app-storage/"+storageKey;
    async function check(cookie,status,route=path,method="GET") {
      const previous = reads;
      const response = await fetch(url+route,{method,headers:cookie?{cookie}:{},redirect:"manual"});
      assert.equal(response.status,status);
      assert.equal(reads-previous,status===200?1:0);
      if(status!==200)assert.match(response.headers.get("cache-control")??"",/no-store/);
      await response.arrayBuffer();
    }
    await check(null,401);
    await check(ownerCookie,200);
    await check(otherCookie,404);
    await check(otherCookie,404,path,"HEAD");
    await check(staffCookie,200,path,"HEAD");
    await check(ownerCookie,404,path+".missing");
    await check(staffCookie,404,path+".missing");
    await check(ownerCookie,404,path,"POST");
    await query("UPDATE users SET role='user' WHERE id=$1",[staff]);
    await checkPhoto(staffCookie,404);
    await check(staffCookie,404);
    console.log("Order attachments OK: Caddy, sessions, owner, other customer, administrator, revoked role and missing file.");
  } finally {
    server.close();
    server.closeAllConnections();
    if (started) docker("stop","--time","2",name);
  }
}
