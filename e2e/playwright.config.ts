import { defineConfig } from "playwright/test";

const port = process.env.SEMEL_E2E_PORT ?? "5193";
if (!/^[1-9]\d{3,4}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) {
  throw new Error("Invalid SEMEL_E2E_PORT");
}
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: ".",
  testMatch: ["contact-193.spec.ts", "apk-98.spec.ts", "forward-180.spec.ts", "prospection-184.spec.ts", "catalogue-186.spec.ts", "public-documents.spec.ts", "vehicle-home.spec.ts", "commercial-draft.spec.ts"],
  workers: 2,
  use: { browserName: "chromium", serviceWorkers: "block", baseURL },
  webServer: {
    cwd: "..",
    command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL + "/",
    reuseExistingServer: false,
  },
});
