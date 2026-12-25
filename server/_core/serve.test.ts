import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Hono } from "hono";

// A cached index.html outlived a republish: the old client ran against the new
// API and the owner saw errors nobody could reproduce on a fresh load.
// serve.ts imports env.ts, which requires the platform variables at load time,
// and mountClient serves dist/public relative to the working directory.
type Serve = typeof import("./serve");
let serve: Serve;
let HonoCtor: typeof import("hono").Hono;
let dir: string;
const cwd = process.cwd();

const BUNDLE = "assets/index-Bx1a2c3d.js";
const STYLES = "assets/index-Dq9z8y7x.css";
const IMAGE = "assets/hero-Kp4m2n1q.png";
const MANIFEST = {
  "index.html": { file: BUNDLE, css: [STYLES], assets: [IMAGE], isEntry: true },
};

function write(rel: string, body: string) {
  mkdirSync(path.dirname(path.join(dir, "dist/public", rel)), { recursive: true });
  writeFileSync(path.join(dir, "dist/public", rel), body);
}

function appNow(): Hono {
  const app = new HonoCtor();
  serve.mountClient(app);   // reads the manifest here, once
  return app;
}

beforeAll(async () => {
  Object.assign(process.env, {
    DATABASE_URL: "postgresql://u:p@h/db",
    JWT_SECRET: "j",
    APP_SLUG: "demo",
    NODE_ENV: "production",
  });
  dir = mkdtempSync(path.join(tmpdir(), "serve-test-"));
  write("index.html", "<!doctype html><title>app</title>");
  for (const f of [BUNDLE, STYLES, IMAGE]) write(f, "x");
  // From client/public: copied as it is, so its name carries no hash.
  write("assets/logo.svg", "<svg/>");
  write("favicon.svg", "<svg/>");
  write(".vite/manifest.json", JSON.stringify(MANIFEST));
  process.chdir(dir);
  ({ Hono: HonoCtor } = await import("hono"));
  serve = await import("./serve");
});

afterAll(() => {
  process.chdir(cwd);
  rmSync(dir, { recursive: true, force: true });
});

describe("which files the build hashed", () => {
  it("are the chunks, their css and their assets the manifest names", () => {
    expect(serve.hashedFiles(MANIFEST)).toEqual(new Set([
      path.join("dist/public", BUNDLE),
      path.join("dist/public", STYLES),
      path.join("dist/public", IMAGE),
    ]));
  });

  it("decide the header, not the folder", () => {
    const hashed = serve.hashedFiles(MANIFEST);
    expect(serve.cacheControlFor(`dist/public/${BUNDLE}`, hashed)).toBe("public, max-age=31536000, immutable");
    expect(serve.cacheControlFor("dist/public/assets/logo.svg", hashed)).toBe("no-cache");
    expect(serve.cacheControlFor("dist/public/index.html", hashed)).toBe("no-cache");
    expect(serve.cacheControlFor("dist/public/admin/index.html", null)).toBe("no-cache");
    expect(serve.cacheControlFor(`dist/public/${BUNDLE}`, null)).toBeUndefined();
  });
});

// serveStatic builds its Response before onFound runs, so a header set there
// never reached the client. These read the response a browser gets.
describe("informational sitemap", () => {
  it("advertises only the informational sitemap through robots GET and serves both URLs on HEAD", async () => {
    const app = appNow();
    const headers = { host: "semelsavunma.com" };
    const robots = await app.request("/robots.txt", { headers });
    expect(robots.status).toBe(200);
    expect(robots.headers.get("content-type")).toMatch(/^text\/plain/);
    const advertised = (await robots.text()).split(/\r?\n/).filter((line) => /^sitemap:/i.test(line));
    expect(advertised).toEqual(["Sitemap: https://semelsavunma.com/sitemap-informations.xml"]);

    const paths = ["/robots.txt", new URL(advertised[0].slice("Sitemap: ".length)).pathname];
    for (const [index, pathname] of paths.entries()) {
      const head = await app.request(pathname, { headers, method: "HEAD" });
      expect(head.status, pathname).toBe(200);
      expect(head.headers.get("content-type"), pathname)
        .toMatch(index === 0 ? /^text\/plain/ : /^application\/xml/);
      expect(await head.text(), pathname).toBe("");
    }
  });

  it("serves only canonical privacy and data-protection pages", async () => {
    const res = await appNow().request("/sitemap-informations.xml", {
      headers: { host: "semelsavunma.com" },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^application\/xml/);
    const xml = await res.text();
    const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
    expect(urls).toHaveLength(12);
    for (const locale of ["ar", "en", "fr", "ru", "tr", "uk"]) {
      for (const slug of ["gizlilik-ve-guvenlik", "kisisel-veriler-politikasi"]) {
        expect(urls).toContain("https://semelsavunma.com/" + locale + "/yasal/" + slug);
      }
    }
    expect(xml).toContain('hreflang="x-default"');
    expect(xml).not.toMatch(/\/(?:urunler|urun|admin|hesabim)\b/);
  });
});

describe(".com.tr public web alias", () => {
  const apex = "semelsavunma.com.tr";
  const canonical = "https://semelsavunma.com";
  const sitemap = "/sitemap-informations.xml";
  const paths = [sitemap, ...["ar", "en", "fr", "ru", "tr", "uk"].flatMap((locale) =>
    ["gizlilik-ve-guvenlik", "kisisel-veriler-politikasi"].map((slug) => "/" + locale + "/yasal/" + slug),
  )];

  it.each([apex, "www." + apex].flatMap((host) => ["GET", "HEAD"].map((method) => [host, method])))(
    "redirects public pages for %s via %s",
    async (host, method) => {
      const app = appNow();
      for (const pathname of [...paths, "/tr/urunler", "/en/kurumsal"]) {
        const res = await app.request(pathname + "/?ref=private-fixture", { method, headers: { host } });
        expect(res.status, pathname).toBe(301);
        expect(res.headers.get("Location"), pathname).toBe(canonical + pathname + "/?ref=private-fixture");
      }
    },
  );

  it("does not use forwarded hosts, redirect other paths or redirect writes", async () => {
    const app = appNow();
    for (const host of ["semelsavunma.com", "www.semelsavunma.com", "semelsavunma.com.example.test", "semelsavunma.com:8443"]) {
      const res = await app.request(sitemap, { headers: { host, "x-forwarded-host": apex, forwarded: "host=" + apex } });
      expect(res.status, host).toBe(200);
      expect(res.headers.get("Location"), host).toBeNull();
    }
    for (const pathname of ["/api/health", "/trpc/user.me", "/app-storage/file.pdf", "/mobile-updates/v1/stock.json", "/media/order-file-access"]) {
      const res = await app.request(pathname, { headers: { host: apex } });
      expect(res.headers.get("Location"), pathname).toBeNull();
    }
    const write = await app.request(sitemap, { method: "POST", headers: { host: apex } });
    expect(write.headers.get("Location")).toBeNull();
    const overridingForward = await app.request(sitemap, { headers: { host: apex, "x-forwarded-host": "other.example.test" } });
    expect(overridingForward.headers.get("Location")).toBe(canonical + sitemap);
  });
});

describe("canonical host selection", () => {
  it("indexes only the .com host family and redirects public .com.tr pages", () => {
    expect(serve.isCanonicalHost("semelsavunma.com")).toBe(true);
    expect(serve.isCanonicalHost("www.semelsavunma.com")).toBe(true);
    expect(serve.isCanonicalHost("semelsavunma.com.tr")).toBe(false);
    expect(serve.isCanonicalHost("www.semelsavunma.com.tr")).toBe(false);
  });
});

describe("responses the browser gets", () => {
  it("/ redirects permanently to the default locale", async () => {
    const res = await appNow().request("/");
    expect(res.status).toBe(301);
    expect(res.headers.get("Location")).toBe("/tr");
  });

  it("/index.html is revalidated", async () => {
    const res = await appNow().request("/index.html");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-cache");
  });

  // Une route publique connue : index.html est servi, puis enrichi par le
  // renderer SEO (titre/canonical/hreflang), donc le <title> d'origine est
  // remplacé — on vérifie le document, pas le titre du gabarit.
  it.each(["/tr/urunler", "/fr/iletisim"])(
    "a known client route %s falls back to index.html, revalidated",
    async (url) => {
      const res = await appNow().request(url);
      expect(res.status).toBe(200);
      expect(await res.text()).toContain("<!doctype html>");
      expect(res.headers.get("Cache-Control")).toBe("no-cache");
    },
  );

  // Une route privée répond 200 + noindex : le rendu SEO la laisse intacte.
  it("a private route falls back to index.html, revalidated", async () => {
    const res = await appNow().request("/admin");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("<title>app</title>");
    expect(res.headers.get("Cache-Control")).toBe("no-cache");
  });

  it("an unknown public path answers 404, not a blank 200", async () => {
    const res = await appNow().request("/tr/route-qui-nexiste-pas");
    expect(res.status).toBe(404);
  });

  it.each([BUNDLE, STYLES, IMAGE])("hashed %s is kept for a year", async (f) => {
    const res = await appNow().request(`/${f}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
  });

  it.each(["/assets/logo.svg", "/favicon.svg"])(
    "%s, copied from client/public, is revalidated", async (url) => {
      const res = await appNow().request(url);
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-cache");
    });

  it("a build without a manifest keeps nothing for good", async () => {
    rmSync(path.join(dir, "dist/public/.vite"), { recursive: true });
    try {
      const app = appNow();
      expect((await app.request(`/${BUNDLE}`)).headers.get("Cache-Control")).toBeNull();
      expect((await app.request("/index.html")).headers.get("Cache-Control")).toBe("no-cache");
    } finally {
      write(".vite/manifest.json", JSON.stringify(MANIFEST));
    }
  });
});
