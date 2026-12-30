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

// Réponses locales simulées du scénario #98 (aucun serveur, aucun fichier réel).
it("refuses a page served with status 200 under an HTML content type", () => {
  expect(check(200, "text/html; charset=utf-8", "512")).toEqual({state:"error"});
  expect(check(200, "TEXT/HTML", "512")).toEqual({state:"error"});
});
it("refuses an empty Android package and a package without declared size", () => {
  expect(check(200, mime, "0")).toEqual({state:"error"});
  expect(apkStatus({status:200, headers:new Headers({"Content-Type": mime})})).toEqual({state:"error"});
});
it("ignores access headers that do not match the status code", () => {
  // Un 401 qui porterait un type APK reste une session expirée ; un 200 sans
  // type APK reste une erreur, même s'il annonce une taille plausible.
  expect(apkStatus({status:401, headers:new Headers({"Content-Type": mime, "Content-Length": "128"})})).toEqual({state:"login"});
  expect(apkStatus({status:403, headers:new Headers({"Content-Type": mime, "Content-Length": "128"})})).toEqual({state:"denied"});
  expect(apkStatus({status:200, headers:new Headers({"Content-Length": "1250000"})})).toEqual({state:"error"});
});
it("accepts a valid Client APK of 1.25 MB and reports its exact size", () => {
  expect(check(200, mime, "1250000")).toEqual({state:"ready", size:1250000});
  expect(check(200, mime.toUpperCase() + "; charset=binary", "1250000")).toEqual({state:"ready", size:1250000});
});
it("keeps the size of a small package exact", () => {
  // apkStatus ne voit que la réponse ; l'URL Client interrogée par l'écran
  // (jamais le paquet Stock) est vérifiée dans ClientMobileApp.test.tsx.
  expect(apkStatus({status:200, headers:new Headers({"Content-Type": mime, "Content-Length": "42"})}))
    .toEqual({state:"ready", size:42});
});
