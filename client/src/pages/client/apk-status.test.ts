import { expect, it } from "vitest";
import { apkStatus } from "./apk-status";

const mime = "application/vnd.android.package-archive";
function check(status: number, type = mime, length = "128") {
  return apkStatus({status, headers: new Headers({"Content-Type": type, "Content-Length": length})});
}
it("only offers a complete Android package", () => {
  expect(check(200, mime + "; charset=binary")).toEqual({state:"ready", size:128});
  expect(check(200, "text/html").state).toBe("error");
  for (const length of ["", "0", "-1", "1.2", "1e3", "9007199254740992"])
    expect(check(200, mime, length).state).toBe("error");
});
it("distinguishes access decisions from missing files and server failures", () => {
  expect(check(401).state).toBe("login");
  expect(check(403).state).toBe("denied");
  expect(check(404).state).toBe("missing");
  for (const status of [206, 302, 500]) expect(check(status).state).toBe("error");
});
