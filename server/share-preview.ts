import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

// A small public rendition for chat clients. Never fetch a URL supplied by a
// visitor. Only bytes already served by the public CMS enter the converter.
const cache = new Map<string, Buffer>();
const inFlight = new Map<string, Promise<Buffer>>();
const script = resolve("scripts/python/share_preview.py");
const types = new Set(["image/webp", "image/jpeg", "image/png", "image/gif", "image/avif"]);

export async function sharePreview(source: Buffer, type: string) {
  if (!types.has(type) || !source.length || source.length > 8 * 1024 * 1024) return null;
  const key = createHash("sha256").update(source).digest("hex");
  const cached = cache.get(key);
  if (cached) return cached;
  const running = inFlight.get(key);
  if (running) return running;
  if (inFlight.size >= 2) throw new Error("preview capacity");
  const task = new Promise<Buffer>((resolveImage, reject) => {
    const proc = execFile(process.env.PYTHON_BIN || (process.platform === "win32" ? "python" : "python3"),
      ["-I", script], { encoding: "buffer", timeout: 12000, maxBuffer: 512000, windowsHide: true },
      (error, bytes) => {
        if (error || bytes.length < 16 || bytes[0] !== 255 || bytes[1] !== 216) {
          reject(new Error("preview unavailable"));
          return;
        }
        if (cache.size >= 24) cache.delete(cache.keys().next().value!);
        cache.set(key, bytes);
        resolveImage(bytes);
      });
    proc.stdin?.on("error", () => reject(new Error("preview input unavailable")));
    proc.stdin?.end(source);
  }).finally(() => inFlight.delete(key));
  inFlight.set(key, task);
  return task;
}
