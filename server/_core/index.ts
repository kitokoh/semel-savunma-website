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
import { createContext } from "./context";
import { serveAppStorage } from "./storage";
import { serveMedia } from "../media-service";
import { getJob } from "./jobs";
import { mountClient } from "./serve";
import { env } from "./env";
import { databaseHealth } from "./health";
import { authProvider } from "./auth";

// Single process: tRPC API + scoped storage proxy + job callbacks + (prod) SPA.
const app = new Hono();

// Compression gzip/brotli de toutes les réponses texte (HTML, JS, CSS, JSON).
// C'est le gain de chargement le plus direct : le HTML pré-rendu et les bundles
// perdent 70–85 % de leur poids sur le réseau. `compress` négocie l'encodage
// avec l'Accept-Encoding du client et ignore les réponses déjà compressées.
app.use("*", compress());

// Le processus peut répondre alors que la base manque : `ok` décrit le
// processus, `db.status` décrit les données (ok | unconfigured | unreachable |
// migrations_pending). Les deux sont nécessaires — un 503 ici ferait redémarrer
// un serveur dont les pages publiques fonctionnent très bien.
app.get("/api/health", async (c) => {
  c.header("Cache-Control", "no-store");
  return c.json({
    ok: true,
    uptime: Math.round(process.uptime()),
    db: await databaseHealth(),
  });
});

// Les APK mobiles restent hors des assets publics et sont réservés aux admins.
function registerAdminApkRoute(path: string, envKey: string, fallback: string, filename: string) {
  app.get(path, async (c) => {
    const user = await authProvider().getSession(c);
    if (!user) return c.json({ message: "Authentification requise." }, 401);
    if (user.role !== "admin") return c.json({ message: "Accès refusé." }, 403);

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

    return new Response(Readable.toWeb(createReadStream(resolvedApkPath)) as ReadableStream<Uint8Array>, {
      headers: {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(file.size),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}

registerAdminApkRoute(
  "/api/admin/mobile/latest.apk",
  "MOBILE_APK_PATH",
  "/opt/semel/downloads/mobile/latest.apk",
  "semel-stock-test.apk",
);
registerAdminApkRoute(
  "/api/admin/mobile/client/latest.apk",
  "MOBILE_CLIENT_APK_PATH",
  "/opt/semel/downloads/mobile/latest-client.apk",
  "semel-client-test.apk",
);


// Single process: tRPC API + scoped storage proxy + job callbacks + (prod) SPA.
const app = new Hono();

// Compression gzip/brotli de toutes les réponses texte (HTML, JS, CSS, JSON).
// C'est le gain de chargement le plus direct : le HTML pré-rendu et les bundles
// perdent 70–85 % de leur poids sur le réseau. `compress` négocie l'encodage
// avec l'Accept-Encoding du client et ignore les réponses déjà compressées.
app.use("*", compress());

// Le processus peut répondre alors que la base manque : `ok` décrit le
// processus, `db.status` décrit les données (ok | unconfigured | unreachable |
// migrations_pending). Les deux sont nécessaires — un 503 ici ferait redémarrer
// un serveur dont les pages publiques fonctionnent très bien.
app.get("/api/health", async (c) => {
  c.header("Cache-Control", "no-store");
  return c.json({
    ok: true,
    uptime: Math.round(process.uptime()),
    db: await databaseHealth(),
  });
});

// Les APK mobiles restent hors des assets publics et sont réservés aux admins.
function registerAdminApkRoute(path: string, envKey: string, fallback: string, filename: string) {
  app.get(path, async (c) => {
    const user = await authProvider().getSession(c);
    if (!user) return c.json({ message: "Authentification requise." }, 401);
    if (user.role !== "admin") return c.json({ message: "Accès refusé." }, 403);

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

    return new Response(Readable.toWeb(createReadStream(resolvedApkPath)) as ReadableStream<Uint8Array>, {
      headers: {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(file.size),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}

registerAdminApkRoute(
  "/api/admin/mobile/latest.apk",
  "MOBILE_APK_PATH",
  "/opt/semel/downloads/mobile/latest.apk",
  "semel-stock-test.apk",
);
registerAdminApkRoute(
  "/api/admin/mobile/client/latest.apk",
  "MOBILE_CLIENT_APK_PATH",
  "/opt/semel/downloads/mobile/latest-client.apk",
  "semel-client-test.apk",
);

// tRPC — all app business endpoints live under /trpc (agent writes routers.ts).
app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (_opts, c) => createContext(c),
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
  if (!hasValidJobSignature({
    jobName,
    body,
    timestamp,
    signature,
    secret: process.env.JOB_CALLBACK_SECRET,
  })) {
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
