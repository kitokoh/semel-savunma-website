import { defineConfig } from "vitest/config";
import path from "node:path";

// Vitest needs its OWN config: vite.config.ts sets `root: client/` (so the dev
// server serves the SPA), and vitest would inherit that root and silently never
// discover `server/**/*.test.ts` — exactly the tests AGENT.md tells the agent to
// write. Keep the repo root as the test root and spell the include globs out.
//
// environment: "node" — tests target the business seams (routers/db/services),
// not the DOM; jsdom is deliberately not a dependency.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client/src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  test: {
    root: import.meta.dirname,
    environment: "node",
    setupFiles: [path.resolve(import.meta.dirname, "vitest.setup.ts")],
    include: [
      "client/src/**/*.test.{ts,tsx}",
      "server/**/*.test.ts",
      "shared/**/*.test.ts",
    ],
    // Les tests d'infrastructure (server/_core/db.test.ts, auth.none.test.ts)
    // ouvrent de vraies connexions PostgreSQL et partagent un budget de 5 s.
    // Exécutés en parallèle sur une machine chargée, ils dépassent ce délai et
    // échouent alors qu'ils passent seuls : on les sérialise.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
