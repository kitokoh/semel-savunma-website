import { defineConfig, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { parse } from "dotenv";
import { readFileSync } from "node:fs";
import path from "node:path";

// Dev model (DESIGN §5.1 / M1): Vite serves the SPA on PORT (default 3000) with
// native HMR; API calls to /trpc and /app-storage are proxied to the Hono API
// process (dev:api on API_PORT, default 3001). In prod there is NO Vite — the
// single Hono process (dist/index.js) serves the built client from dist/public
// AND the API. Keeping runtime fs to that one prod shim (server/_core/serve.ts)
// is what keeps the template edge-portable (§5.7.3).
//
// base: '/' — the template ASSUMES a per-app origin at the root path. It does
// NOT support being mounted under a shared-host path prefix (DESIGN §5.1 / #13).
// Vite ne recopie pas `.env` dans process.env : on lit le fichier nous-mêmes
// pour que PORT/API_PORT s'appliquent AUSSI au serveur de dev. Sans ça, l'API
// (lancée par dotenv) écouterait sur 3111 et le proxy du front pointerait sur
// 3001 — deux ports différents pour la même paire de process.
//
// Le fichier passe avant l'environnement : un hôte de développement (IDE,
// orchestrateur) peut exporter son propre PORT, qui n'a rien à voir avec ce que
// doit écouter ce projet. `loadEnv` ne convient pas ici : il laisse justement
// process.env gagner sur le fichier.
function readEnvFile(): Record<string, string> {
  try {
    return parse(readFileSync(path.resolve(import.meta.dirname, ".env"), "utf-8"));
  } catch {
    return {}; // pas de .env (production) : l'environnement fait foi
  }
}
const fileEnv = readEnvFile();
const WEB_PORT = Number(fileEnv.PORT ?? process.env.PORT ?? 3000);
const API_PORT = Number(fileEnv.API_PORT ?? process.env.API_PORT ?? 3001);
// A local reviewer can run the last verified commit alongside a developer's API.
// This opt-in file is ignored by Git. Never forward a cookie to a URL from it.
async function reviewApi() {
  let local: Record<string, string>;
  try {
    local = parse(readFileSync(path.resolve(import.meta.dirname, "client/.env.development.local"), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  if (!local.SEMEL_REVIEW_API_PORT && !local.SEMEL_REVIEW_API_SHA) return;
  const port = Number(local.SEMEL_REVIEW_API_PORT);
  const sha = local.SEMEL_REVIEW_API_SHA ?? "";
  if (!Number.isInteger(port) || port < 1024 || port > 65535 || port === WEB_PORT || !/^[a-f0-9]{40}$/.test(sha)) {
    throw new Error("Invalid local review settings. Check SEMEL_REVIEW_API_PORT and SEMEL_REVIEW_API_SHA.");
  }
  const target = `http://127.0.0.1:${port}`;
  const app = `local-${sha.slice(0, 8)}`;
  // A slow review API must never silently put the UI on a different build.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
    try {
      const response = await fetch(target + "/api/health", {
        signal: AbortSignal.timeout(12000), redirect: "error",
      });
      if (!response.ok) continue;
      const health = await response.json();
      if (health?.ok === true && health.db?.status === "ok" && health.db.applied != null &&
          health.db.applied === health.db.expected && health.version?.commit === sha && health.version.app === app) {
        return { target, sha, app };
      }
    } catch {
      // Startup or a temporary database outage. Retry this same loopback API only.
    }
  }
  throw new Error(`Review API ${app} on port ${port} is unavailable or mismatched. Restart it or clear both SEMEL_REVIEW_API settings before starting normal development.`);
}

export default defineConfig(async ({ command, mode, isPreview }): Promise<UserConfig> => {
  const review = command === "serve" && mode === "development" && !isPreview ? await reviewApi() : undefined;
  const apiProxy = { target: review?.target ?? `http://localhost:${API_PORT}`, changeOrigin: true };
  return {
  define: review ? {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(review.app),
    "import.meta.env.VITE_COMMIT_SHA": JSON.stringify(review.sha),
  } : undefined,
  base: "/",
  // Tailwind v4 runs as a Vite plugin (no tailwind.config / postcss / autoprefixer);
  // it auto-detects content, theme tokens live in client/src/index.css (@theme).
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client/src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  server: {
    port: WEB_PORT,
    host: true,
    // This dev server is reachable from the public internet: a preview share
    // link (platform-side `create_preview_share_link`) proxies straight to this
    // port, and the holder is by definition someone outside the project. Both
    // options below are load-bearing because of that, not general hardening.
    //
    // allowedHosts — Vite's default is `[]`, which 403s every Host header that
    // is not an IP or localhost. Previews work today only because the upstream
    // proxy happens to rewrite Host before the request reaches this process:
    // somebody else's implementation detail standing in for configuration. If
    // that ever changes, every preview turns into "Blocked request" at once,
    // and the failure is invisible from this repo. Naming the domains makes the
    // dependency explicit and survives the day the upstream stops rewriting.
    // Leading dot = that host and any subdomain (Vite's `isHostAllowed`).
    allowedHosts: [
      ".preview.teamily.run",
      ".preview.chainopera.run",
      ".proxy.daytona.works",
    ],
    // fs.allow — the default is the workspace root, i.e. the WHOLE app tree, so
    // `/@fs/<app>/server/routers.ts` hands the server source (auth wiring, tRPC
    // procedure definitions, schema) to anyone holding a preview link. `.env`
    // is denied either way by `fs.deny`, so no credential leaks; what leaks is
    // the map of which procedures are unauthenticated — which is exactly the
    // thing a share-link visitor would need it for.
    //
    // The client only ever needs its own tree plus `shared/` (the `@shared/*`
    // alias). `server/` reaches the client through `import type` alone, which
    // esbuild erases, so it never enters the module graph. Narrowing the list
    // does not break real imports: import analysis marks each resolved module
    // path safe as it is served, which is how node_modules deps stay reachable.
    fs: {
      allow: [
        path.resolve(import.meta.dirname, "client"),
        path.resolve(import.meta.dirname, "shared"),
      ],
    },
    proxy: {
      // Local read requests must fail in time for the catalogue's retry action.
      // Keep long uploads, writes and APK downloads on their original timeouts.
      "^/trpc/(?:[^?]*,)?products[.](?:paged|facets|categories)(?:,|[?]|$)": {
        ...apiProxy,
        proxyTimeout: 15000,
      },
      "/trpc": apiProxy,
      "/app-storage": {
        ...apiProxy,
        // Mirror the Caddy authorization check on the local SPA origin.
        async bypass(req, res) {
          const authorized = await fetch(apiProxy.target + "/media/order-file-access", {
            headers: {
              Cookie: req.headers.cookie ?? "",
              "X-Forwarded-Uri": req.url ?? "",
              "X-Forwarded-Method": req.method ?? "",
            },
            redirect: "manual",
            signal: AbortSignal.timeout(5000),
          }).then(r => r.status === 204).catch(() => false);
          if (authorized) return;
          res?.setHeader("Cache-Control", "private, no-store");
          return false;
        },
      },
      "/api": apiProxy,
      "/media": apiProxy,
    },
  },
  build: {
    // Client build lands in dist/public; the prod server serves it statically.
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    // Lists every file the build named by its content hash, so the prod server
    // (server/_core/serve.ts) caches those for good and nothing else: a file
    // from client/public keeps its name, even under assets/, and must be asked
    // for again after a republish.
    manifest: true,
    // Découpage : le public (accueil, catalogue, contact) ne doit pas télécharger
    // le code de l'admin ni du portail client. Ces deux zones sont chargées à la
    // demande (React.lazy dans App.tsx) ; on isole aussi les libs tierces dans
    // leur propre chunk pour qu'elles restent en cache entre deux déploiements.
    rollupOptions: {
      output: {
        // Rolldown (Vite 8) n'accepte que la forme fonction.
        manualChunks(id: string) {
          if (id.includes("node_modules")) {
            if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react";
            if (/node_modules\/(@trpc|@tanstack)\//.test(id)) return "trpc";
          }
          return undefined;
        },
      },
    },
  },
  };
});
