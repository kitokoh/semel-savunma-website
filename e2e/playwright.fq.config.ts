import { defineConfig } from "playwright/test";

const port = process.env.SEMEL_FQ_PORT ?? "5197";
if (!/^[1-9]\d{3,4}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
  throw new Error("Invalid SEMEL_FQ_PORT");
}
const baseURL = `http://127.0.0.1:${port}`;

// Recette FQ (#180) : un seul fichier, aucun serveur applicatif, aucune base.
// `vite preview` sert le site compilé (`dist/public`) ; toutes les requêtes
// sont interceptées par `page.route` dans le scénario, aucune ne sort du poste.
// Configuration dédiée au lot : la configuration commune n'est pas modifiée.
export default defineConfig({
  testDir: ".",
  testMatch: ["greetings-fq.spec.ts"],
  workers: 1,
  reporter: [["list"]],
  use: { browserName: "chromium", serviceWorkers: "block", baseURL, permissions: ["clipboard-read", "clipboard-write"] },
  webServer: {
    cwd: "..",
    command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL + "/",
    reuseExistingServer: false,
  },
});
