// ── Supports de communication (#docs PDF) ─────────────────────────────────────
// Documents PDF privés, déposés par l'administration dans l'onglet « Supports de
// communication » pour être retrouvés et téléchargés facilement. Aucun fichier
// n'est exposé publiquement : lecture et téléchargement passent par adminProcedure.

import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { adminProcedure, router } from "./_core/trpc";
import {
  deleteCommunicationSupport,
  getCommunicationSupportFile,
  insertCommunicationSupport,
  listCommunicationSupports,
} from "./communication-supports-store";

export const MAX_SUPPORT_PDF_BYTES = 5 * 1024 * 1024;
const MAX_SUPPORT_PDF_BASE64 = Math.ceil((MAX_SUPPORT_PDF_BYTES * 4) / 3) + 64;

/** Nom de fichier sûr pour un téléchargement (sans chemin ni caractère de contrôle). */
export function safeSupportFilename(raw: string): string | null {
  const name = raw.trim().replace(/[\\/\r\n\0]/g, "_").replace(/\.{2,}/g, ".").slice(0, 200);
  return /^[^<>:"|?*]+\.pdf$/i.test(name) ? name : null;
}

/** Valide un PDF : extension, base64 canonique, signature %PDF- et taille bornée. */
export function decodeSupportPdf(dataBase64: string, filename: string) {
  const clean = dataBase64.trim().replace(/^data:application\/pdf;base64,/i, "");
  if (!safeSupportFilename(filename) || !clean || clean.length > MAX_SUPPORT_PDF_BASE64) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) return null;
  const bytes = Buffer.from(clean, "base64");
  if (bytes.length === 0 || bytes.length > MAX_SUPPORT_PDF_BYTES) return null;
  if (bytes.toString("base64") !== clean) return null;
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") return null;
  return { base64: clean, size: bytes.length };
}

// Checking the header alone would accept incomplete files.
async function readablePdf(data: string): Promise<boolean> {
  try {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(Buffer.from(data, "base64"), { updateMetadata: false });
    return !doc.isEncrypted && doc.getPageCount() > 0;
  } catch {
    return false;
  }
}

export const communicationSupportsRouter = router({
  list: adminProcedure
    .input(z.object({
      query: z.string().trim().max(160).optional(),
      category: z.string().trim().max(60).optional(),
    }).optional())
    .query(({ input }) => listCommunicationSupports(input ?? {})),

  upload: adminProcedure
    .input(z.object({
      title: z.string().trim().min(1).max(160),
      category: z.string().trim().min(1).max(60).default("Général"),
      filename: z.string().trim().min(1).max(255),
      dataBase64: z.string().min(1).max(MAX_SUPPORT_PDF_BASE64 + 32),
    }))
    .mutation(async ({ ctx, input }) => {
      const filename = safeSupportFilename(input.filename);
      const pdf = decodeSupportPdf(input.dataBase64, input.filename);
      if (!filename || !pdf || !(await readablePdf(pdf.base64))) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Seuls les fichiers PDF valides de 5 Mo maximum sont acceptés.",
        });
      }
      return insertCommunicationSupport({
        title: input.title,
        category: input.category,
        filename,
        size: pdf.size,
        pdfBase64: pdf.base64,
        actor: { id: ctx.user.id, email: ctx.user.email },
      });
    }),

  download: adminProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ input }) => {
      const file = await getCommunicationSupportFile(input.id);
      if (!file) throw new TRPCError({ code: "NOT_FOUND", message: "Support introuvable." });
      return file;
    }),

  remove: adminProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      const row = await deleteCommunicationSupport(input.id, {
        id: ctx.user.id,
        email: ctx.user.email,
      });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Support introuvable." });
      return { ok: true as const };
    }),
});
