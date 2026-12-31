import { defineConfig } from "playwright/test";

const port = process.env.SEMEL_E2E_PORT ?? "5193";
if (!/^[1-9]\d{3,4}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
  throw new Error("Invalid SEMEL_E2E_PORT");
}
const baseURL = `http://127.0.0.1:${port}`;

// Recette BQ : un seul fichier, aucun serveur applicatif, aucune base.
// `vite preview` sert le site compilé (`dist/public`) ; les appels tRPC sont
// interceptés par `page.route` dans le scénario.
export default defineConfig({
  testDir: ".",
  testMatch: ["bq-179.spec.ts"],
  workers: 1,
  reporter: [["list"]],
  use: { browserName: "chromium", serviceWorkers: "block", baseURL },
  webServer: {
    cwd: "..",
    command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL + "/",
    reuseExistingServer: false,
  },
});
