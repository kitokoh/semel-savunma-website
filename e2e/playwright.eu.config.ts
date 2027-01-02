import { defineConfig } from "playwright/test";

const port = process.env.SEMEL_EU_PORT ?? "5194";
if (!/^[1-9]\d{3,4}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
  throw new Error("Invalid SEMEL_EU_PORT");
}
const baseURL = `http://127.0.0.1:${port}`;

// Recette EU · Entreprise : un seul fichier, aucune base, aucune requête sortante.
// Le serveur de développement Vite sert `client/` ; les appels tRPC et les
// images sont simulés par `page.route` dans le scénario.
export default defineConfig({
  testDir: ".",
  testMatch: ["corporate-eu.spec.ts"],
  workers: 1,
  reporter: [["list"]],
  use: { browserName: "chromium", serviceWorkers: "block", baseURL },
  webServer: {
    cwd: "..",
    command: `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL + "/",
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
