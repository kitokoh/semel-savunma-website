import { describe, expect, it } from "vitest";
import { Hono } from "hono";
import { applyCspNonce, securityHeaders } from "./security-headers";

// Les en-têtes de sécurité sont une régression silencieuse : rien ne casse
// quand ils disparaissent, le site continue de fonctionner — et devient
// encadrable, sans nosniff, avec l'URL complète dans le Referer. Ces tests
// lisent la réponse telle qu'elle est servie.
async function appWith(isProd: boolean) {
  const app = new Hono();
  app.use("*", securityHeaders(isProd));
  app.get("/page", (c) => c.html("<html></html>"));
  app.get("/media", (c) => {
    // Une route qui pose sa propre CSP ne doit pas être écrasée.
    c.header("Content-Security-Policy", "default-src 'none'; sandbox");
    return c.body("bytes");
  });
  return app;
}

describe("securityHeaders", () => {
  it("pose les en-têtes de base sur une réponse HTML", async () => {
    const res = await (await appWith(false)).request("/page");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(res.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("Permissions-Policy")).toContain("camera=()");
    expect(res.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin-allow-popups");
  });

  it("écrit une CSP qui autorise le site et refuse le cadrage tiers", async () => {
    const res = await (await appWith(false)).request("/page");
    const csp = res.headers.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    // Google Tag Manager n'est chargé qu'après consentement, mais la CSP doit
    // l'autoriser sinon la mesure d'audience échoue silencieusement.
    expect(csp).toContain("https://www.googletagmanager.com");
  });

  it("n'ajoute HSTS et upgrade-insecure-requests qu'en production", async () => {
    const dev = await (await appWith(false)).request("/page");
    expect(dev.headers.get("Strict-Transport-Security")).toBeNull();
    expect(dev.headers.get("Content-Security-Policy")).not.toContain("upgrade-insecure-requests");

    const prod = await (await appWith(true)).request("/page");
    expect(prod.headers.get("Strict-Transport-Security")).toContain("max-age=31536000");
    expect(prod.headers.get("Content-Security-Policy")).toContain("upgrade-insecure-requests");
  });

  it("n'autorise plus 'unsafe-inline' dans script-src et pose un nonce par requête", async () => {
    const app = await appWith(true);
    const a = await app.request("/page");
    const b = await app.request("/page");
    const cspA = a.headers.get("Content-Security-Policy") ?? "";
    const cspB = b.headers.get("Content-Security-Policy") ?? "";
    const scriptSrc = cspA.split(";").find((d) => d.trim().startsWith("script-src")) ?? "";
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    const nonceA = /'nonce-([^']+)'/.exec(scriptSrc)?.[1];
    const nonceB = /'nonce-([^']+)'/.exec(
      cspB.split(";").find((d) => d.trim().startsWith("script-src")) ?? "",
    )?.[1];
    expect(nonceA).toBeTruthy();
    expect(nonceB).toBeTruthy();
    expect(nonceA).not.toBe(nonceB);
  });

  it("pose le nonce sur les scripts inline et les styles, pas sur les scripts externes", () => {
    const html =
      '<style>body{}</style><script>inline()</script><script type="application/ld+json">{}</script><script src="/a.js"></script>';
    const out = applyCspNonce(html, "abc123");
    expect(out).toContain('<style nonce="abc123">');
    expect(out).toContain('<script nonce="abc123">inline()</script>');
    expect(out).toContain('<script nonce="abc123" type="application/ld+json">');
    expect(out).toContain('<script src="/a.js"></script>');
    // Idempotent : un second passage n'ajoute pas un second attribut.
    expect(applyCspNonce(out, "abc123")).toBe(out);
  });

  it("ne remplace pas une CSP posée par la route", async () => {
    const res = await (await appWith(true)).request("/media");
    expect(res.headers.get("Content-Security-Policy")).toBe("default-src 'none'; sandbox");
    // Les autres en-têtes restent appliqués.
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});
