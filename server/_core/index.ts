import "./load-env"; // charge .env dans process.env avant que env.ts ne lise.
// Sans fichier (production), c'est un no-op : la plateforme injecte les vraies
// variables et `override` y est désactivé. MUST stay the first import.
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { realpath } from "node:fs/promises";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Readable } from "node:stream";
import { compress } from "hono/compress";
import { trpcServer } from "@hono/trpc-server";
import { appRouter } from "../routers";
import { startAgricultureTedWorker } from "../admin-agriculture-ted";
import { startDefensePartsTedWorker } from "../admin-defense-parts-ted";
import { startPosthogHealthWorker } from "../admin-posthog-health";
import { enqueueSentrySignal } from "../sentry-monitoring";
import { createContext } from "./context";
import { serveAppStorage } from "./storage";
import { serveMedia } from "../media-service";
import { getJob } from "./jobs";
import { mountClient } from "./serve";
import { env } from "./env";
import { databaseHealth } from "./health";
import { warnOnMigrationLag } from "./migration-watch";
import { authProvider } from "./auth";
import { registerOAuthRoutes } from "./oauth-routes";
import { securityHeaders } from "./security-headers";

// Single process: tRPC API + scoped storage proxy + job callbacks + (prod) SPA.
const app = new Hono();

// Compression gzip/brotli de toutes les réponses texte (HTML, JS, CSS, JSON).
// C'est le gain de chargement le plus direct : le HTML pré-rendu et les bundles
// perdent 70–85 % de leur poids sur le réseau. `compress` négocie l'encodage
// avec l'Accept-Encoding du client et ignore les réponses déjà compressées.
app.use("*", compress());

// En-têtes de sécurité (CSP, nosniff, Referrer-Policy, anti-clickjacking,
// Permissions-Policy, HSTS en production). Montés AVANT les routes pour que
// chaque réponse — HTML, JSON tRPC, octets de la médiathèque, APK — les porte.
app.use("*", securityHeaders(env.isProd));

// Le processus peut répondre alors que la base manque : `ok` décrit le
// processus, `db.status` décrit les données (ok | unconfigured | unreachable |
// migrations_pending). Les deux sont nécessaires — un 503 ici ferait redémarrer
// un serveur dont les pages publiques fonctionnent très bien.
/**
 * Réponse de `/api/health`, isolée de la construction de l'application pour
 * être testée telle quelle : c'est la seule chose qu'un opérateur regarde
 * quand le catalogue tombe en 500, et elle doit rester un 200 qui décrit
 * l'état de la base (ok | unconfigured | unreachable | migrations_pending).
 */
export async function healthPayload(): Promise<Record<string, unknown>> {
  return {
    ok: true,
    uptime: Math.round(process.uptime()),
    version: {
      app: process.env.APP_VERSION ?? "dev",
      commit: process.env.COMMIT_SHA ?? "local",
    },
    db: await databaseHealth(),
  };
}

app.get("/api/health", async (c) => {
  c.header("Cache-Control", "no-store");
  return c.json(await healthPayload());
});

// Les APK restent hors du répertoire public ; chaque paquet a sa propre règle d'accès.
function registerApkRoute(
  path: string,
  envKey: string,
  fallback: string,
  filename: string,
  audience: "admin" | "client",
) {
  app.on(["GET", "HEAD"], path, async (c) => {
    const user = await authProvider().getSession(c);
    if (!user) return c.json({ message: "Authentification requise." }, 401);
    if (audience === "admin" ? user.role !== "admin" : user.role === "admin")
      return c.json({ message: "Accès refusé." }, 403);

    const apkPath = process.env[envKey] ?? fallback;
    let file;
    let resolvedApkPath;
    try {
      resolvedApkPath = await realpath(apkPath);
      file = await stat(resolvedApkPath);
    } catch {
      return c.json({ message: "Aucun APK n’a encore été publié." }, 404);
    }
    if (!file.isFile()) return c.json({ message: "Aucun APK n’a encore été publié." }, 404);
    const range = c.req.header("range");
    let start = 0;
    let end = file.size - 1;
    let status = 200;
    if (range && c.req.method === "GET") {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2])) {
        return new Response(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${file.size}`,
            "Cache-Control": "private, no-store",
          },
        });
      }
      if (!match[1]) {
        const suffix = Number(match[2]);
        if (!suffix)
          return new Response(null, {
            status: 416,
            headers: { "Content-Range": `bytes */${file.size}` },
          });
        start = Math.max(0, file.size - suffix);
      } else {
        start = Number(match[1]);
        if (match[2]) end = Math.min(end, Number(match[2]));
      }
      if (start >= file.size || end < start)
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${file.size}` },
        });
      status = 206;
    }
    const length = end - start + 1;
    const headers: Record<string, string> = {
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(length),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    };
    if (status === 206) headers["Content-Range"] = `bytes ${start}-${end}/${file.size}`;
    return new Response(
      c.req.method === "HEAD"
        ? null
        : (Readable.toWeb(
            createReadStream(resolvedApkPath, { start, end }),
          ) as ReadableStream<Uint8Array>),
      {
        status,
        headers,
      },
    );
  });
}

registerApkRoute(
  "/api/admin/mobile/latest.apk",
  "MOBILE_APK_PATH",
  "/opt/semel/downloads/mobile/latest.apk",
  "semel-stock-test.apk",
  "admin",
);
registerApkRoute(
  "/api/mobile/client/latest.apk",
  "MOBILE_CLIENT_APK_PATH",
  "/opt/semel/downloads/mobile/latest-client.apk",
  "semel-client-test.apk",
  "client",
);
registerApkRoute(
  "/api/admin/mobile/client/latest.apk",
  "MOBILE_CLIENT_APK_PATH",
  "/opt/semel/downloads/mobile/latest-client.apk",
  "semel-client-test.apk",
  "admin",
);

// Connexion via fournisseur d identité (Google, Facebook, Microsoft…). Les
// identifiants sont saisis dans l espace d administration, jamais dans le code.
registerOAuthRoutes(app);

// tRPC — all app business endpoints live under /trpc (agent writes routers.ts).
app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (_opts, c) => createContext(c),
    onError({ error }) {
      if (error.code === "INTERNAL_SERVER_ERROR") enqueueSentrySignal("apiInternal");
    },
  }),
);

// Médiathèque du CMS : octets servis depuis la base, cache navigateur long.
app.get("/media/:id", (c) => serveMedia(c));

// Scoped per-app file storage (DESIGN §5.6): 307 → short-lived signed S3 URL.
app.all("/app-storage/*", (c) => serveAppStorage(c));

// Signed scheduled-job callback (DESIGN §8.4). The platform sends a Unix
// timestamp and HMAC-SHA256 over `${timestamp}.${jobName}.${body}` using the
// shared JOB_CALLBACK_SECRET. Reject stale signatures to limit replay attacks.
function hasValidJobSignature(input: {
  jobName: string;
  body: string;
  timestamp: string | undefined;
  signature: string | undefined;
  secret: string | undefined;
}): boolean {
  const { jobName, body, timestamp, signature, secret } = input;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) return false;
  if (!timestamp || !/^\d{10}$/.test(timestamp) || !signature) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds)) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - timestampSeconds) > 300) return false;

  const suppliedHex = signature.startsWith("sha256=") ? signature.slice(7) : signature;
  if (!/^[a-f0-9]{64}$/i.test(suppliedHex)) return false;

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${jobName}.${body}`, "utf8")
    .digest();
  const supplied = Buffer.from(suppliedHex, "hex");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

app.post("/api/_jobs/:name", async (c) => {
  const jobName = c.req.param("name");
  const body = await c.req.text();
  const signature = c.req.header("x-platform-signature");
  const timestamp = c.req.header("x-platform-timestamp");
  if (
    !hasValidJobSignature({
      jobName,
      body,
      timestamp,
      signature,
      secret: process.env.JOB_CALLBACK_SECRET,
    })
  ) {
    return c.text("unauthorized (job callback signature required — DESIGN §8.4)", 401);
  }
  const handler = getJob(jobName);
  if (!handler) return c.text("no such job", 404);
  try {
    await handler();
    return c.json({ ok: true });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[jobs] "${jobName}" failed`, err);
    return c.text("job failed", 500);
  }
});

// Client: prod serves built SPA here; dev is served by Vite (which proxies API).
mountClient(app);

const port = env.isProd ? env.port : env.apiPort;

if (!env.isProd && !env.databaseConfigured) {
  // Visible dans les logs de démarrage : le mode dégradé ne doit pas être une
  // surprise découverte sur la page catalogue.
  // eslint-disable-next-line no-console
  console.warn(
    "[server] DATABASE_URL absente : catalogue, CMS, comptes, devis et commandes désactivés (voir /api/health).",
  );
}

// Disponibilité : une requête qui échoue (base momentanément indisponible,
// timeout, erreur tRPC non capturée) ne doit JAMAIS arrêter le processus. Sans
// ces garde-fous, un seul rejet non géré tue le serveur et le site entier tombe
// en 502 — alors que la page publique, elle, n'a pas besoin de la base.
process.on("unhandledRejection", (reason) => {
  // eslint-disable-next-line no-console
  console.error("[server] unhandled rejection (process kept alive)", reason);
});
process.on("uncaughtException", (err) => {
  // eslint-disable-next-line no-console
  console.error("[server] uncaught exception (process kept alive)", err);
});

const server = serve({ fetch: app.fetch, port });
server.once("listening", () => {
  startPosthogHealthWorker();
  // Base en retard de migrations ou injoignable : on le dit ici, une fois, au
  // lieu de laisser un 500 sur `products.list` servir de diagnostic.
  void warnOnMigrationLag();
});
server.once("listening", startAgricultureTedWorker);
server.once("listening", startDefensePartsTedWorker);
// Un port déjà pris échouait silencieusement : `serve` lève de façon
// asynchrone, et le garde-fou `uncaughtException` ci-dessus gardait le process
// en vie SANS rien écouter — un `pnpm run dev` qui semble démarré mais dont
// l'API ne répond sur aucun port, avec un proxy Vite en ECONNREFUSED pour seul
// indice. Ici l'échec est dit sur la console et rend la main.
server.on("error", (err: NodeJS.ErrnoException) => {
  // eslint-disable-next-line no-console
  console.error(
    `[server] impossible d'écouter sur :${port}${err.code ? ` (${err.code})` : ""}`,
    err.message,
  );
  process.exit(1);
});
// eslint-disable-next-line no-console
console.log(`[server] listening on :${port} (${env.isProd ? "prod" : "dev-api"})`);
