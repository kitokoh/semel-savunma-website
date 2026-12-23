// node scripts/check-public-domains.mjs [expected commit SHA]
// node scripts/check-public-domains.mjs --test
import assert from "node:assert/strict";

const hosts = ["semelsavunma.com.tr", "www.semelsavunma.com.tr",
  "semelsavunma.com", "www.semelsavunma.com"];

async function probe(host, request) {
  const origin = "https://" + host;
  let stage = "home";
  async function get(path, mime) {
    let response = await request(origin + path, {
      redirect: "manual", signal: AbortSignal.timeout(15000),
    });
    // The application redirects / to a locale. Never follow arbitrary URLs.
    if (path === "/" && [301, 302, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      const target = location && new URL(location, origin);
      if (!target || target.origin !== origin || target.username || target.password ||
          target.search || target.hash || !/^\/(tr|fr|uk|en|ar|ru)\/?$/.test(target.pathname))
        throw Error("unexpected redirect");
      response = await request(target.href, {
        redirect: "manual", signal: AbortSignal.timeout(15000),
      });
    }
    if (response.status !== 200) throw Error("HTTP " + response.status);
    if (!mime.test(response.headers.get("content-type") || "")) throw Error("MIME");
    return response;
  }
  try {
    const html = await (await get("/", /^text\/html\b/i)).text();
    const entry = html.match(/<script\b[^>]*\bsrc=["'](\/assets\/[\w.-]+\.js)["']/i);
    if (!entry || !html.includes('id="root"')) throw Error("invalid shell");
    stage = "JavaScript";
    const js = await get(entry[1], /^(application|text)\/(javascript|ecmascript)\b/i);
    const source = (await js.text()).trimStart();
    if (!source || source.startsWith("<")) throw Error("invalid bundle");
    stage = "health";
    const { ok, db, version } = await (await get("/api/health", /^application\/json\b/i)).json();
    if (ok !== true || db?.status !== "ok" || !Number.isInteger(db.expected) ||
        db.expected < 1 || db.applied !== db.expected) throw Error("database or migrations");
    if (!/^[a-f0-9]{40}$/.test(version?.commit) || !/^[\w.-]{1,80}$/.test(version?.app || ""))
      throw Error("invalid version");
    return { host, commit: version.commit, app: version.app, migrations: db.applied };
  } catch (error) {
    // Do not echo server responses or redirect targets into public CI logs.
    const reason = /^(unexpected redirect|HTTP \d{3}|MIME|invalid shell|invalid bundle|database or migrations|invalid version)$/.test(error.message)
      ? error.message : "connection or response error";
    return { host, error: stage + " / " + reason };
  }
}

async function check(request, expected) {
  const results = await Promise.all(hosts.map(host => probe(host, request)));
  const reference = results.find(row => !row.error);
  for (const row of results) {
    if (!row.error && (row.commit !== (expected || reference.commit) ||
        row.app !== reference.app || row.migrations !== reference.migrations))
      row.error = "release mismatch";
  }
  return results;
}

if (process.argv[2] === "--test") {
  const health = { ok: true, db: { status: "ok", expected: 62, applied: 62 },
    version: { app: "v1", commit: "a".repeat(40) } };
  const response = (value, mime) => new Response(value, { headers: { "Content-Type": mime } });
  const fixture = override => async (url, options) => {
    assert.equal(options.redirect, "manual");
    const { hostname, pathname } = new URL(url);
    if (hostname === hosts[2]) {
      const result = override?.(pathname);
      if (result) return result;
    }
    if (pathname === "/") return new Response(null, { status: 301, headers: { location: "/tr" } });
    if (pathname === "/tr") return response('<div id="root"></div><script type="module" src="/assets/index-abc.js"></script>', "text/html");
    if (pathname === "/assets/index-abc.js") return response("export {}", "text/javascript");
    assert.equal(pathname, "/api/health");
    return Response.json(health);
  };
  assert.ok((await check(fixture())).every(row => !row.error));
  assert.ok((await check(fixture(), "b".repeat(40))).every(row => row.error));
  for (const [path, result, reason] of [
    ["/", new Response(null, { status: 301 }), "home / unexpected redirect"],
    ["/", Response.redirect("https://semelsavunma.com.tr/tr", 301), "home / unexpected redirect"],
    ["/tr", Response.redirect("https://semelsavunma.com/tr", 302), "home / HTTP 302"],
    ["/assets/index-abc.js", response("<html>", "text/html"), "JavaScript / MIME"],
    ["/assets/index-abc.js", response("", "application/javascript"), "JavaScript / invalid bundle"],
    ["/api/health", new Response(null, { status: 404 }), "health / HTTP 404"],
    ["/api/health", Response.json({ ...health, db: { ...health.db, applied: 61 } }), "health / database or migrations"],
    ["/api/health", Response.json({ ...health, version: { ...health.version, commit: "b".repeat(40) } }), "release mismatch"],
  ]) {
    const rows = await check(fixture(p => p === path && result));
    assert.deepEqual(rows.filter(row => row.error).map(row => [row.host, row.error]), [[hosts[2], reason]]);
  }
  console.log("10 domain checks passed");
} else {
  const rows = await check(fetch, process.argv[2]);
  for (const row of rows) console.log(row.host, row.error || "OK", row.app || "", row.commit || "", row.migrations || "");
  if (rows.some(row => row.error)) process.exitCode = 1;
}
