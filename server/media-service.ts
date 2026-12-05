// ── AGENT-OWNED: médiathèque ─────────────────────────────────────────────────
// Les images sont stockées en base (voir `media_blobs` dans le schéma) et
// servies par `/media/:id` avec un ETag fort : le navigateur les met en cache
// et ne les redemande pas à chaque page.
import { createHash } from "node:crypto";
import type { Context } from "hono";
import * as cms from "./cms";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 Mo

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml", "image/avif"]);

export class UploadError extends Error {
  constructor(
    message: string,
    readonly code: "too_large" | "bad_type" | "empty",
  ) {
    super(message);
    this.name = "UploadError";
  }
}

/** Lit les dimensions d'un PNG / JPEG / GIF / WebP sans dépendance externe. */
export function imageSize(buf: Buffer): { width: number | null; height: number | null } {
  try {
    // PNG
    if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // GIF
    if (buf.length > 10 && buf.toString("ascii", 0, 3) === "GIF") {
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    }
    // WebP (VP8X / VP8 / VP8L)
    if (buf.length > 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      const kind = buf.toString("ascii", 12, 16);
      if (kind === "VP8X") {
        const w = 1 + (buf.readUIntLE(24, 3) & 0xffffff);
        const h = 1 + (buf.readUIntLE(27, 3) & 0xffffff);
        return { width: w, height: h };
      }
      if (kind === "VP8 ") {
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      }
    }
    // JPEG : parcourt les segments jusqu'au SOFn
    if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i < buf.length - 9) {
        if (buf[i] !== 0xff) {
          i++;
          continue;
        }
        const marker = buf[i + 1];
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        }
        i += 2 + len;
      }
    }
  } catch {
    /* dimensions inconnues : pas bloquant */
  }
  return { width: null, height: null };
}

export type UploadInput = {
  filename: string;
  contentType: string;
  dataBase64: string;
  folder?: string;
  altFr?: string | null;
  altEn?: string | null;
  altAr?: string | null;
  altTr?: string | null;
  altRu?: string | null;
  altUk?: string | null;
};

/** Valide, mesure et enregistre une image téléversée. */
export async function uploadImage(input: UploadInput, actor: { id: string; email: string | null }) {
  const contentType = (input.contentType || "").toLowerCase().split(";")[0].trim();
  if (!ALLOWED.has(contentType)) {
    throw new UploadError("Format non pris en charge. Utilisez JPEG, PNG, WebP, GIF, AVIF ou SVG.", "bad_type");
  }
  const base64 = input.dataBase64.replace(/^data:[^;]+;base64,/, "");
  if (!base64) throw new UploadError("Fichier vide.", "empty");

  const buf = Buffer.from(base64, "base64");
  if (buf.length === 0) throw new UploadError("Fichier vide.", "empty");
  if (buf.length > MAX_UPLOAD_BYTES) {
    throw new UploadError("Image trop lourde (8 Mo maximum).", "too_large");
  }

  const hash = createHash("sha256").update(buf).digest("hex").slice(0, 16);
  const safeName = (input.filename || "image")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "image";
  const storageKey = `cms/${hash}-${safeName}`;

  const { width, height } = imageSize(buf);

  const row = await cms.createMedia(
    {
      storageKey,
      url: "", // rempli juste après : l'URL dépend de l'id
      filename: safeName,
      contentType,
      size: buf.length,
      width,
      height,
      folder: input.folder ?? "general",
      altFr: input.altFr ?? null,
      altEn: input.altEn ?? null,
      altAr: input.altAr ?? null,
      altTr: input.altTr ?? null,
      altRu: input.altRu ?? null,
      altUk: input.altUk ?? null,
    },
    actor,
  );

  const url = `/media/${row.id}`;
  const [updated] = await cms.updateMediaUrl(row.id, url);
  await cms.putMediaBlob(row.id, base64, contentType);
  return updated ?? { ...row, url };
}

/** Sert les octets d'un média avec cache navigateur. */
export async function serveMedia(c: Context): Promise<Response> {
  const id = c.req.param("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return c.text("Not found", 404);
  const row = await cms.getMediaById(id);
  if (!row) return c.text("Not found", 404);
  const blob = await cms.getMediaBlob(id);
  if (!blob) return c.text("Not found", 404);

  const etag = `"${createHash("sha1").update(blob.dataBase64.slice(0, 512) + blob.dataBase64.length).digest("hex")}"`;
  if (c.req.header("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  const bytes = Buffer.from(blob.dataBase64, "base64");
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": blob.contentType || row.contentType || "application/octet-stream",
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: etag,
    },
  });
}
