import { defineConfig } from "playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: ["contact-193.spec.ts", "apk-98.spec.ts", "forward-180.spec.ts"],
  workers: 2,
  use: { browserName: "chromium", serviceWorkers: "block" },
  webServer: {
    cwd: "..",
    command: "node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5193 --strictPort",
    url: "http://127.0.0.1:5193/",
    reuseExistingServer: false,
  },
});
