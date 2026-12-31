import { z } from "zod";
import { decimalInput } from "./decimal-input";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, publicProcedure, adminProcedure } from "./_core/trpc";
import {
  acceptOffer, createCustomerOrder, getCustomerOrder, getDocumentByTokenDetailed, getOrderDocumentPdf,
  getCustomerOrderPdfForEmail, listCustomerOrders, listCustomerOrdersForEmail,
  markDocumentSentManually, recordOfferAcceptance, sendInvoice, sendOffer, sendProforma,
  signProforma, updateCustomerOrderLines,
} from "./services/order-flow";
import { efaturaStatus } from "./services/efatura";
import { importOrderFromPdf } from "./services/order-pdf-import";
import {
  getPackingListPdf, markPackingListSentManually, savePackingList, sendPackingList,
} from "./services/packing-list";

const lineInput = z.object({
  productCode: z.string().trim().min(1).max(80),
  productName: z.string().trim().min(1).max(300),
  quantity: z.number().int().min(1).max(9999),
  unitPrice: z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/, "Prix unitaire invalide."),
});

const orderInput = z.object({
  customerName: z.string().trim().min(2).max(160),
  customerEmail: z.email().max(254),
  customerCompany: z.string().max(160).nullish(),
  customerPhone: z.string().max(60).nullish(),
  customerAddress: z.string().max(500).nullish(),
  customerCountry: z.string().max(80).nullish(),
  customerTaxId: z.string().max(40).nullish(),
  customerTaxOffice: z.string().max(120).nullish(),
  locale: z.enum(["fr", "en", "ar", "tr", "ru", "uk"]).default("fr"),
  currency: z.enum(["EUR", "TRY", "USD", "GBP"]).default("EUR"),
  items: z.array(lineInput).min(1, "Ajoutez au moins une ligne.").max(50),
  note: z.string().max(2000).nullish(),
});

export const customerOrdersRouter = router({
  // ── Admin ────────────────────────────────────────────────────────────────
  list: adminProcedure
    .input(z.object({ status: z.string().max(40).optional(), term: z.string().max(80).optional() }).optional())
    .query(({ input }) => listCustomerOrders(input)),

  get: adminProcedure.input(z.object({ id: z.uuid() })).query(async ({ input }) => {
    const order = await getCustomerOrder(input.id);
    if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Commande introuvable." });
    return order;
  }),

  create: adminProcedure.input(orderInput).mutation(({ ctx, input }) =>
    createCustomerOrder({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  updateLines: adminProcedure
    .input(z.object({ orderId: z.uuid(), items: z.array(lineInput).min(1).max(50) }))
    .mutation(({ ctx, input }) => updateCustomerOrderLines({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  sendOffer: adminProcedure
    .input(z.object({
      orderId: z.uuid(),
      amount: z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/, "Montant invalide."),
      currency: z.enum(["EUR", "TRY", "USD", "GBP"]).optional(),
      validUntil: z.iso.date().optional(),
      note: z.string().trim().max(1500).nullish(),
    }))
    .mutation(({ ctx, input }) => sendOffer({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  recordOfferAcceptance: adminProcedure
    .input(z.object({
      orderId: z.uuid(),
      customerName: z.string().trim().min(2).max(160),
      evidence: z.string().trim().min(12).max(2000),
    }))
    .mutation(({ ctx, input }) => recordOfferAcceptance({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  sendProforma: adminProcedure
    .input(z.object({
      orderId: z.uuid(),
      amount: z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/).optional(),
      validUntil: z.iso.date().nullish(),
      note: z.string().trim().max(1500).nullish(),
    }))
    .mutation(({ ctx, input }) => sendProforma({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  sendInvoice: adminProcedure
    .input(z.object({ orderId: z.uuid() }))
    .mutation(({ ctx, input }) => sendInvoice({ orderId: input.orderId, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  documentPdf: adminProcedure.input(z.object({ documentId: z.uuid() })).query(async ({ input }) => {
    const pdf = await getOrderDocumentPdf(input.documentId);
    if (!pdf) throw new TRPCError({ code: "NOT_FOUND", message: "Document introuvable." });
    return { pdf };
  }),

  efaturaStatus: adminProcedure.query(() => efaturaStatus()),

  // ── Import depuis un PDF (brouillon à confirmer) ─────────────────────────
  importFromPdf: adminProcedure
    .input(z.object({ filename: z.string().max(200).optional(), base64: z.string().min(20).max(6_000_000) }))
    .mutation(({ input }) => importOrderFromPdf(input.base64)),

  // ── Envoi manuel (sans SMTP) ─────────────────────────────────────────────
  markDocumentSent: adminProcedure
    .input(z.object({ documentId: z.uuid() }))
    .mutation(({ ctx, input }) => markDocumentSentManually({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  // ── Packing list (après facture) ─────────────────────────────────────────
  savePackingList: adminProcedure
    .input(z.object({
      orderId: z.uuid(),
      partnerType: z.enum(["forwarder", "carrier"]).default("forwarder"),
      partnerName: z.string().trim().min(2).max(160),
      partnerEmail: z.email().max(254).nullish(),
      partnerContact: z.string().max(160).nullish(),
      partnerAddress: z.string().max(500).nullish(),
      trackingNumber: z.string().max(120).nullish(),
      incoterm: z.string().max(40).nullish(),
      packages: z.number().int().min(1).max(9999).default(1),
      grossWeightKg: decimalInput(9, 2),
      netWeightKg: decimalInput(9, 2),
      notes: z.string().max(1500).nullish(),
    }))
    .mutation(({ ctx, input }) => savePackingList({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  sendPackingList: adminProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(({ ctx, input }) => sendPackingList({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  markPackingListSent: adminProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(({ ctx, input }) => markPackingListSentManually({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  packingListPdf: adminProcedure.input(z.object({ id: z.uuid() })).query(async ({ input }) => {
    const pdf = await getPackingListPdf(input.id);
    if (!pdf) throw new TRPCError({ code: "NOT_FOUND", message: "Packing list introuvable." });
    return { pdf };
  }),

  // ── Espace client connecte : offres, proformas et factures du dossier ────
  mine: protectedProcedure.query(({ ctx }) => listCustomerOrdersForEmail(ctx.user.email ?? "")),

  myDocumentPdf: protectedProcedure
    .input(z.object({ documentId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const pdf = await getCustomerOrderPdfForEmail(input.documentId, ctx.user.email ?? "");
      if (!pdf) throw new TRPCError({ code: "NOT_FOUND", message: "Document introuvable." });
      return { pdf };
    }),

  // ── Public par jeton (lien envoyé au client) ─────────────────────────────
  // Une offre remplacée, expirée ou jamais envoyée ne livre plus de données.
  // Seul un jeton réellement valide ouvre la lecture ; l'historique privé
  // (list/get admin, espace client connecté) reste inchangé.
  byToken: publicProcedure.input(z.object({ token: z.string().min(20).max(128) })).query(async ({ input }) => {
    const found = await getDocumentByTokenDetailed(input.token);
    if (!found.ok) throw new TRPCError({ code: "NOT_FOUND", message: "Lien invalide ou expiré." });
    return {
      kind: found.doc.kind,
      number: found.doc.number,
      amount: found.doc.amount,
      currency: found.doc.currency,
      validUntil: found.doc.validUntil,
      acceptedAt: found.doc.acceptedAt,
      signedAt: found.doc.signedAt,
      documentId: found.doc.id,
      order: {
        reference: found.order.reference,
        customerName: found.order.customerName,
        customerEmail: found.order.customerEmail,
        customerCompany: found.order.customerCompany,
        locale: found.order.locale,
        currency: found.order.currency,
        items: found.order.items,
        status: found.order.status,
      },
    };
  }),

  accept: publicProcedure
    .input(z.object({ token: z.string().min(20).max(128), name: z.string().trim().min(2).max(160) }))
    .mutation(({ input, ctx }) => acceptOffer({ token: input.token, name: input.name, ip: clientIp(ctx) })),

  signProforma: publicProcedure
    .input(z.object({ token: z.string().min(20).max(128), name: z.string().trim().min(2).max(160) }))
    .mutation(({ input, ctx }) => signProforma({ token: input.token, name: input.name, ip: clientIp(ctx) })),
});

function clientIp(ctx: { c: { req: { header: (name: string) => string | undefined } } }): string | null {
  const forwarded = ctx.c.req.header("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return ctx.c.req.header("x-real-ip") ?? null;
}
