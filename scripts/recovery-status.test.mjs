import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const workflow = readFileSync(new URL("../.github/workflows/recovery-check.yml", import.meta.url), "utf8");
const verdict = workflow.replaceAll("\r\n", "\n").split("# Final backup verdict\n")[1];
const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
const healthy = "ready|ready|t|t|t|t";
for (const [name, daily, key, report, status] of [
  ["recent success", "true", "true", healthy, 0],
  ["paused", "false", "true", healthy, 1],
  ["missing configuration", "", "true", healthy, 1],
  ["missing key", "true", "false", healthy, 1],
  ["failed or stale", "true", "true", "ready|ready|t|t|t|f", 1],
  ["disabled in admin", "true", "true", "ready|ready|t|t|f|t", 1],
]) {
  test("recovery status - " + name, () => {
    assert.ok(verdict);
    const result = spawnSync(bash, ["-eu", "-c", verdict], {
      encoding: "utf8",
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
        DAILY: daily, BACKUP_KEY_PRESENT: key, report, GITHUB_STEP_SUMMARY: "/dev/null" },
    });
    assert.equal(result.status, status, result.stderr);
    assert.equal(result.stdout.includes("::error::"), status === 1);
  });
}
