import { defineConfig, devices } from "@playwright/test";

// Tests de rendu r\u00e9el : le serveur de production (dist/index.js) sert le SPA
// pr\u00e9-rendu et l'API sur un port d\u00e9di\u00e9, avec la base de test fournie par
// l'environnement (DATABASE_URL). Aucun serveur de d\u00e9veloppement Vite : on
// v\u00e9rifie ce qui est r\u00e9ellement d\u00e9ploy\u00e9, CSP comprise.
const PORT = Number(process.env.E2E_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "node dist/index.js",
    url: `${baseURL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      NODE_ENV: "production",
      PORT: String(PORT),
      DATABASE_URL: process.env.DATABASE_URL ?? "",
      JWT_SECRET: process.env.JWT_SECRET ?? "e2e-only-secret-not-used-in-production",
    },
  },
});
