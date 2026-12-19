import type { Context } from "hono";
import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import { authProvider } from "./_core/auth";
import { hasClientPurchase } from "./db";

export async function serveClientApk(c: Context) {
  c.header("Cache-Control", "private, no-store");
  const user = await authProvider().getSession(c);
  if (!user) return c.text("Authentification requise.", 401);
  if (user.role !== "user" || !(await hasClientPurchase(user.id))) {
    return c.text("Accès réservé aux clients ayant déjà commandé.", 403);
  }
  const path = process.env.MOBILE_CLIENT_APK_PATH ?? "/opt/semel/downloads/mobile/latest-client.apk";
  const file = await open(path, "r").catch(() => null);
  if (!file) return c.text("Application indisponible.", 404);
  try {
    const info = await file.stat();
    if (!info.isFile() || !info.size || c.req.method === "HEAD") {
      await file.close();
      if (!info.isFile() || !info.size) return c.text("Application indisponible.", 404);
    }
    c.header("Content-Type", "application/vnd.android.package-archive");
    c.header("Content-Disposition", 'attachment; filename="semel-client.apk"');
    c.header("Content-Length", String(info.size));
    c.header("X-Content-Type-Options", "nosniff");
    if (c.req.method === "HEAD") return c.body(null);
    return c.body(Readable.toWeb(file.createReadStream()) as ReadableStream<Uint8Array>);
  } catch (error) {
    await file.close();
    throw error;
  }
}
