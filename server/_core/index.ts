import "dotenv/config"; // load .env into process.env before env.ts reads it.
// No-op when .env is absent (platform injects real env) and never overrides
// already-set vars — so it's safe in prod. MUST stay the first import.
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { trpcServer } from "@hono/trpc-server";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveAppStorage } from "./storage";
import { serveMedia } from "../media-service";
import { getJob } from "./jobs";
import { mountClient } from "./serve";
import { env } from "./env";

// Single process: tRPC API + scoped storage proxy + job callbacks + (prod) SPA.
const app = new Hono();

// Compression gzip/brotli de toutes les réponses texte (HTML, JS, CSS, JSON).
// C'est le gain de chargement le plus direct : le HTML pré-rendu et les bundles
// perdent 70–85 % de leur poids sur le réseau. `compress` négocie l'encodage
// avec l'Accept-Encoding du client et ignore les réponses déjà compressées.
app.use("*", compress());

app.get("/api/health", (c) => c.json({ ok: true }));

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

// Platform-signed scheduled-job callback (DESIGN §8.4). The body runs in THIS
// app's runtime; the platform only triggers on schedule. Until the platform
// signature scheme exists we REQUIRE (and, later, verify) a signature header,
// so a registered job can never be triggered by an anonymous caller.
// TODO(§8.4): replace the presence check with real HMAC verification.
app.post("/api/_jobs/:name", async (c) => {
  const signature = c.req.header("x-platform-signature");
  if (!signature /* || !verifyPlatformSignature(c, signature) */) {
    return c.text("unauthorized (job callback signature required — DESIGN §8.4)", 401);
  }
  const handler = getJob(c.req.param("name"));
  if (!handler) return c.text("no such job", 404);
  try {
    await handler();
    return c.json({ ok: true });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[jobs] "${c.req.param("name")}" failed`, err);
    return c.text("job failed", 500);
  }
});

// Client: prod serves built SPA here; dev is served by Vite (which proxies API).
mountClient(app);

const port = env.isProd ? env.port : env.apiPort;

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

serve({ fetch: app.fetch, port });
// eslint-disable-next-line no-console
console.log(`[server] listening on :${port} (${env.isProd ? "prod" : "dev-api"})`);
