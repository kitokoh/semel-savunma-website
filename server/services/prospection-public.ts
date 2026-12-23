import { lookup } from "node:dns/promises";
import { get } from "node:https";
import { isIPv4, isIP } from "node:net";

export function publicDestination(raw:string) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.port || u.username || u.password || raw.length > 500 ||
        isIP(u.hostname) || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) ||
        /\.(local|internal|localhost|test|invalid|arpa)$/i.test(u.hostname)) return null;
    return u.href;
  } catch { return null; }
}

export function publicV4(address:string) {
  if (!isIPv4(address)) return false;
  const [a,b,c] = address.split(".").map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113));
}

// Pin the checked address while retaining hostname verification and TLS SNI.
// No redirect following, cookies, proxies, compressed bodies or private IPs.
export async function publicHtml(raw:string) {
  const safe = publicDestination(raw);
  if (!safe) throw new Error("invalid_destination");
  const target = new URL(safe);
  const records = await lookup(target.hostname,{family:4,all:true});
  if (!records.length || records.some(r=>!publicV4(r.address))) throw new Error("invalid_destination");
  const req = get(target,{
    agent:false, family:4,  signal:AbortSignal.timeout(8000),
    headers:{"User-Agent":"SemelProspection/1.0","Accept":"text/html","Accept-Encoding":"identity"},
    lookup:(_host,_opts,cb)=>cb(null,records[0].address,4),
  });
  const res = await new Promise<import("node:http").IncomingMessage>((ok,fail)=>{
    req.once("response",ok);
    req.once("error",fail);
  });
  if(res.statusCode !== 200 || !/^text\/html\b/i.test(res.headers["content-type"] ?? "") ||
     Number(res.headers["content-length"]) > 400000) {
    res.destroy();
    return "";
  }
  let n=0;
  const chunks:Buffer[]=[];
  for await (const chunk of res) {
    n+=chunk.length;
    if(n>400000) break;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}
