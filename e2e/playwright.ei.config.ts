import { defineConfig } from "playwright/test";

const port = process.env.SEMEL_EI_PORT ?? "5195";
if (!/^[1-9]\d{3,4}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
  throw new Error("Invalid SEMEL_EI_PORT");
}
const baseURL = `http://127.0.0.1:${port}`;

// Recette EI (#189) : un seul fichier, aucune base, aucune requête sortante.
// `vite preview` sert le site compilé (`dist/public`) ; les appels tRPC, les
// images et les vidéos sont simulés par `page.route` dans le scénario.
export default defineConfig({
  testDir: ".",
  testMatch: ["hero-ei.spec.ts"],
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
