import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {superAdminProcedure} from "./permissions";
import {privateProfile,tradeInput,readTradeCompany,readOwnSigner,saveOwnSigner,saveTradeCompany,signingImages,markChoices} from "./services/trade-profile";
import { router, protectedProcedure, publicProcedure, adminProcedure } from "./_core/trpc";
import { sendCustomerQuoteReceipt, sendQuoteNotification } from "./services/email";
import { sendPushToAdmins } from "./services/fcm";
import {
  acceptOfferByToken, acceptOfferForCustomer, allocateStockForLine, changeLineTargetDate, createDossier, createShipment,
  createCustomerDossier,
  recentCommercialDossierCount,
  declineOfferByToken, getDossier, getOfferByToken, linkLegacyDossier, listDossiers, listDossiersForEmail,
  markShipmentDelivered, publishOfferBatch, requestOfferRevisionByToken, saveOfferDraft,
  updateOrderLine, previewOfferModel, createAfterSales, updateAfterSales, listAfterSales,
  validateOffer, publishOfferValidated, resendOffer, issueProforma, listProformas, createShipmentWithLines,
  decideOfferLineByToken, customerOfferAmounts,
  declineOfferForCustomer, requestOfferRevisionForCustomer,
  getOfferPdfForCustomer, getProformaPdfForCustomer,
  retryProforma, deliverShipmentDocument, shipmentDocument, carrierDelivery, sendCarrierPacking,
  LINE_STATUSES,
} from "./services/commercial-flow";

const money = z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/, "Montant invalide.");
const locale = z.enum(["fr", "en", "ar", "tr", "ru", "uk"]).default("fr");
const currency = z.enum(["EUR", "TRY", "USD", "GBP"]).default("EUR");
const path = z.enum(["stock", "production", "procurement"]).default("stock");

const dossierLineInput = z.object({
  productCode: z.string().trim().min(1).max(80),
  productName: z.string().trim().min(1).max(300),
  quantity: z.number().int().min(1).max(9999),
  internalUnitCost: money.nullish(),
  fulfillmentPath: path,
  promisedQuantity: z.number().int().min(0).max(9999).nullish(),
  targetDate: z.iso.date().nullish(),
});

const offerLineInput = z.object({
  productCode: z.string().trim().min(1).max(80),
  productName: z.string().trim().min(1).max(300),
  quantity: z.number().int().min(1).max(9999),
  unitPrice: money,
  fulfillmentPath: path,
  promisedQuantity: z.number().int().min(0).max(9999).nullish(),
  targetDate: z.iso.date().nullish(),
});

const dossierInput = z.object({
  customerName: z.string().trim().min(2).max(160),
  customerEmail: z.email().max(254),
  customerCompany: z.string().max(160).nullish(),
  customerPhone: z.string().max(60).nullish(),
  customerAddress: z.string().max(500).nullish(),
  customerCountry: z.string().max(80).nullish(),
  customerTaxId: z.string().max(40).nullish(),
  customerTaxOffice: z.string().max(120).nullish(),
  locale,
  currency,
  customerMessage: z.string().max(4000).nullish(),
  internalNote: z.string().max(4000).nullish(),
  lines: z.array(dossierLineInput).min(1, "Ajoutez au moins une ligne.").max(50),
  legacyQuoteRequestId: z.uuid().nullish(),
  legacyCustomerOrderId: z.uuid().nullish(),
  legacyOrderId: z.uuid().nullish(),
});

async function notifyCustomerDossier(input: {
  dossier: Awaited<ReturnType<typeof createCustomerDossier>>;
  customerName: string;
  customerEmail: string;
  locale: string;
  customerMessage?: string | null;
}) {
  const { dossier } = input;
  const message = [input.customerMessage?.trim(), ...dossier.lines.map((line) => `${line.productCode} · ${line.productName} × ${line.quantity}`)].filter(Boolean).join("\n");
  const [customerEmail, adminEmail, push] = await Promise.all([
    sendCustomerQuoteReceipt({
      to: input.customerEmail,
      customerName: input.customerName,
      reference: dossier.reference,
      locale: input.locale,
      lines: dossier.lines.map((line) => ({ productCode: line.productCode, productName: line.productName, quantity: line.quantity })),
    }).catch((error) => ({ sent: false as const, reason: "provider_error" as const, detail: error instanceof Error ? error.message : "Email delivery failed." })),
    sendQuoteNotification({
      fullName: input.customerName,
      email: input.customerEmail,
      company: dossier.customerCompany,
      phone: dossier.customerPhone,
      country: dossier.customerCountry,
      message,
      locale: input.locale,
      reference: dossier.reference,
      productCode: dossier.lines.length === 1 ? dossier.lines[0]?.productCode : `${dossier.lines.length} items`,
      quantity: dossier.lines.length === 1 ? String(dossier.lines[0]?.quantity) : null,
    }).catch((error) => ({ sent: false as const, reason: "provider_error" as const, detail: error instanceof Error ? error.message : "Email delivery failed." })),
    sendPushToAdmins({ title: "Nouvelle demande de devis", body: `${dossier.reference} · ${input.customerName}`, data: { kind: "commercial_request", reference: dossier.reference } })
      .catch((error) => ({ sent: 0, failed: 1, detail: error instanceof Error ? error.message : "Push delivery failed." })),
  ]);
  return {
    customerEmailSent: customerEmail.sent,
    internalEmailSent: adminEmail.sent,
    adminPushSent: push.sent,
  };
}

export const commercialFlowRouter = router({
  tradeCompany:superAdminProcedure.query(()=>readTradeCompany()),
  saveTradeCompany:superAdminProcedure.input(tradeInput).mutation(({ctx,input})=>saveTradeCompany(ctx.user.id,input)),
  mySigner:adminProcedure.query(({ctx})=>readOwnSigner(ctx.user.id)),
  saveMySigner:adminProcedure.input(privateProfile).mutation(({ctx,input})=>saveOwnSigner(ctx.user.id,input)),
  signingDefaults:adminProcedure.query(async({ctx})=>{
    const s=await readOwnSigner(ctx.user.id);
    return {signature:Boolean(s.signature),stamp:Boolean(s.stamp),defaults:s.defaults,byType:s.byType??{}};
  }),
  // ── Admin : dossiers ──────────────────────────────────────────────────────
  list: adminProcedure
    .input(z.object({ status: z.string().max(40).optional(), term: z.string().max(80).optional() }).optional())
    .query(({ input }) => listDossiers(input)),

  get: adminProcedure.input(z.object({ id: z.uuid() })).query(async ({ input }) => {
    const dossier = await getDossier(input.id);
    if (!dossier) throw new TRPCError({ code: "NOT_FOUND", message: "Dossier introuvable." });
    return dossier;
  }),

  create: adminProcedure.input(dossierInput).mutation(({ ctx, input }) =>
    createDossier({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  linkLegacy: adminProcedure
    .input(z.object({
      dossierId: z.uuid(),
      legacyQuoteRequestId: z.uuid().nullish(),
      legacyCustomerOrderId: z.uuid().nullish(),
      legacyOrderId: z.uuid().nullish(),
    }))
    .mutation(({ ctx, input }) => linkLegacyDossier({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  // ── Admin : offres versionnées ────────────────────────────────────────────
  saveOfferDraft: adminProcedure
    .input(z.object({
      dossierId: z.uuid(),
      lines: z.array(offerLineInput).min(1).max(50),
      currency: currency.optional(),
      shippingAmount: money.nullish(),
      taxAmount: money.nullish(),
      validUntil: z.iso.date().nullish(),
      customerMessage: z.string().max(4000).nullish(),
      internalNote: z.string().max(4000).nullish(),
    }))
    .mutation(({ ctx, input }) => saveOfferDraft({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  validateOffer: adminProcedure
    .input(z.object({ offerId: z.uuid(), note: z.string().max(2000).nullish() }))
    .mutation(({ ctx, input }) => validateOffer({
      ...input, actorId: ctx.user.id, actorEmail: ctx.user.email, actorRole: ctx.user.role ?? "user",
    })),

  publishOffer: adminProcedure
    .input(z.object({ offerId: z.uuid(), validUntil: z.iso.date().nullish(),marks:markChoices.optional() }))
    .mutation(({ ctx, input }) => publishOfferValidated({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  resendOffer: adminProcedure
    .input(z.object({ offerId: z.uuid() }))
    .mutation(({ ctx, input }) => resendOffer({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  issueProforma: adminProcedure
    .input(z.object({
      marks:markChoices.optional(),
      orderId: z.uuid(),
      deliveryTerms: z.string().max(2000).nullish(),
      validUntil: z.iso.date().nullish(),
    }))
    .mutation(({ ctx, input }) => issueProforma({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  proformas: adminProcedure
    .input(z.object({ orderId: z.uuid() }))
    .query(({ input }) => listProformas(input.orderId)),

  retryDocument: adminProcedure
    .input(z.object({id:z.uuid(), kind:z.enum(["proforma","packing"])}))
    .mutation(async ({input})=>({sent:input.kind==="packing"
      ? (await deliverShipmentDocument(input.id))===true : await retryProforma(input.id)})),

  carrierDelivery: adminProcedure
    .input(z.object({ shipmentId: z.uuid() }))
    .query(({input}) => carrierDelivery(input.shipmentId)),

  sendCarrierPacking: adminProcedure
    .input(z.strictObject({
      shipmentId: z.uuid(), carrier: z.string().trim().min(1).max(160),
      recipient: z.string().trim().pipe(z.email().max(254)), confirmed: z.literal(true),
    }))
    .mutation(({ctx, input}) => sendCarrierPacking({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  packingListPdf: adminProcedure
    .input(z.object({shipmentId:z.uuid()}))
    .query(async ({input})=>{
      const doc=await shipmentDocument(input.shipmentId,{admin:true});
      if(!doc) throw new TRPCError({code:"NOT_FOUND"});
      return {pdf:doc.pdf,fileName:doc.fileName};
    }),

  packingListPdfMine: protectedProcedure
    .input(z.object({shipmentId:z.uuid()}))
    .query(async ({ctx,input})=>{
      const doc=await shipmentDocument(input.shipmentId,{customerEmail:customerEmail(ctx)});
      if(!doc) throw new TRPCError({code:"NOT_FOUND"});
      return {pdf:doc.pdf,fileName:doc.fileName};
    }),

  createShipmentWithLines: adminProcedure
    .input(z.object({
      marks:markChoices.optional(),
      orderId: z.uuid(),
      carrier: z.string().max(160).nullish(),
      trackingNumber: z.string().max(120).nullish(),
      shippedAt: z.string().max(40).nullish(),
      proofReference: z.string().max(500).nullish(),
      note: z.string().max(1000).nullish(),
      packages:z.number().int().min(1).max(9999).optional(),
      dimensions:z.string().trim().max(240).nullish(),
      incoterm:z.string().trim().max(120).nullish(),
      grossWeightKg:z.string().regex(/^\d{1,7}(?:\.\d{1,3})?$/).nullish(),
      netWeightKg:z.string().regex(/^\d{1,7}(?:\.\d{1,3})?$/).nullish(),
      lines: z.array(z.object({ orderLineId: z.uuid(), quantity: z.number().int().min(1).max(9999) })).min(1).max(100),
    }))
    .mutation(({ ctx, input }) => createShipmentWithLines({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  // ── Admin : exécution par ligne ───────────────────────────────────────────
  updateLine: adminProcedure
    .input(z.object({
      lineId: z.uuid(),
      status: z.enum(LINE_STATUSES).optional(),
      shippedQuantity: z.number().int().min(0).max(9999).optional(),
      deliveredQuantity: z.number().int().min(0).max(9999).optional(),
      targetDate: z.iso.date().nullish(),
      actualDate: z.iso.date().nullish(),
      owner: z.string().max(160).nullish(),
      note: z.string().max(2000).nullish(),
    }))
    .mutation(({ ctx, input }) => updateOrderLine({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  allocateStock: adminProcedure
    .input(z.object({ lineId: z.uuid(), quantity: z.number().int().min(1).max(9999), note: z.string().max(1000).nullish() }))
    .mutation(({ ctx, input }) => allocateStockForLine({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  createShipment: adminProcedure
    .input(z.object({
      orderId: z.uuid(),
      carrier: z.string().max(160).nullish(),
      trackingNumber: z.string().max(120).nullish(),
      shippedAt: z.string().max(40).nullish(),
      proofReference: z.string().max(500).nullish(),
      note: z.string().max(1000).nullish(),
    }))
    .mutation(({ ctx, input }) => createShipment({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  markShipmentDelivered: adminProcedure
    .input(z.object({ shipmentId: z.uuid(), proofReference: z.string().max(500).nullish(), deliveredAt: z.string().max(40).nullish() }))
    .mutation(({ ctx, input }) => markShipmentDelivered({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  changeTargetDate: adminProcedure
    .input(z.object({
      lineId: z.uuid(),
      newDate: z.iso.date(),
      reasonInternal: z.string().max(2000).nullish(),
      customerMessage: z.string().max(2000).nullish(),
    }))
    .mutation(({ ctx, input }) => changeLineTargetDate({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  // ── Prévisualisation, envoi groupé isolé, après-vente ─────────────────────
  previewOffer: adminProcedure
    .input(z.object({
      reference: z.string().max(80),
      customerName: z.string().max(160),
      customerEmail: z.email().max(254),
      customerCompany: z.string().max(160).nullish(),
      customerAddress: z.string().max(500).nullish(),
      locale,
      currency,
      lines: z.array(offerLineInput).min(1).max(50),
      shippingAmount: money.nullish(),
      taxAmount: money.nullish(),
      validUntil: z.iso.date().nullish(),
      customerMessage: z.string().max(4000).nullish(),
    }))
    .query(({ input }) => previewOfferModel(input)),

  publishOfferBatch: adminProcedure
    .input(z.object({ offerIds: z.array(z.uuid()).min(1).max(50) }))
    .mutation(({ ctx, input }) => publishOfferBatch({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  afterSalesList: adminProcedure
    .input(z.object({ orderId: z.uuid() }))
    .query(({ input }) => listAfterSales(input.orderId)),

  afterSalesCreate: adminProcedure
    .input(z.object({
      orderId: z.uuid(),
      lineId: z.uuid().nullish(),
      kind: z.enum(["return", "repair", "warranty", "complaint"]).default("return"),
      message: z.string().max(2000).nullish(),
      attachmentReference: z.string().max(500).nullish(),
    }))
    .mutation(({ ctx, input }) => createAfterSales({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  afterSalesUpdate: adminProcedure
    .input(z.object({
      id: z.uuid(),
      status: z.enum(["open", "in_review", "resolved", "closed"]),
      resolution: z.string().max(2000).nullish(),
    }))
    .mutation(({ ctx, input }) => updateAfterSales({ ...input, actorId: ctx.user.id, actorEmail: ctx.user.email })),

  // ── Espace client connecté ────────────────────────────────────────────────
  mine: protectedProcedure.query(({ ctx }) => listDossiersForEmail(ctx.user.email ?? "")),

  /** Customer basket entry point. The caller identity, product names and
   * reference codes are always resolved on the server. This is a quote request,
   * never a purchase or stock reservation.
   */
  request: protectedProcedure
    .input(z.object({
      locale,
      currency: currency.optional(),
      customerMessage: z.string().trim().max(4000).nullish(),
      lines: z.array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(9999) })).min(1).max(50),
    }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.user.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Un compte avec e-mail est nécessaire." });
      if (await recentCommercialDossierCount(ctx.user.email, 10) >= 3) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Trop de demandes récentes. Réessayez dans quelques minutes." });
      }
      try {
        const dossier = await createCustomerDossier({
          customerId: ctx.user.id,
          customerName: ctx.user.name?.trim() || ctx.user.email,
          customerEmail: ctx.user.email,
          locale: input.locale,
          currency: input.currency,
          customerMessage: input.customerMessage,
          lines: input.lines,
        });
        return {
          ...dossier,
          notification: await notifyCustomerDossier({
            dossier, customerName: ctx.user.name?.trim() || ctx.user.email, customerEmail: ctx.user.email,
            locale: input.locale, customerMessage: input.customerMessage,
          }),
        };
      } catch (error) {
        if (error instanceof Error && error.message === "One or more requested products are unavailable.") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Un produit demandé n’est plus disponible dans le catalogue." });
        }
        throw error;
      }
    }),

  requestPublic: publicProcedure
    .input(z.object({
      fullName: z.string().trim().min(2).max(160),
      email: z.email().max(254),
      company: z.string().trim().max(160).nullish(),
      phone: z.string().trim().max(60).nullish(),
      country: z.string().trim().max(80).nullish(),
      locale,
      customerMessage: z.string().trim().max(4000).nullish(),
      lines: z.array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(9999) })).min(1).max(50),
    }))
    .mutation(async ({ input }) => {
      const email = input.email.trim().toLowerCase();
      if (await recentCommercialDossierCount(email, 10) >= 3) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Trop de demandes récentes. Réessayez dans quelques minutes." });
      }
      try {
        const dossier = await createCustomerDossier({
          customerName: input.fullName,
          customerEmail: email,
          customerCompany: input.company,
          customerPhone: input.phone,
          customerCountry: input.country,
          locale: input.locale,
          customerMessage: input.customerMessage,
          lines: input.lines,
        });
        return {
          ...dossier,
          notification: await notifyCustomerDossier({
            dossier, customerName: input.fullName, customerEmail: email,
            locale: input.locale, customerMessage: input.customerMessage,
          }),
        };
      } catch (error) {
        if (error instanceof Error && error.message === "One or more requested products are unavailable.") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Un produit demandé n’est plus disponible dans le catalogue." });
        }
        throw error;
      }
    }),

  acceptMine: protectedProcedure
    .input(z.object({ offerId: z.uuid(),images:signingImages.optional() }))
    .mutation(async ({ ctx, input }) => {
      const email = customerEmail(ctx);
      const result = await acceptOfferForCustomer({
        images:input.images,
        offerId: input.offerId,
        customerId: ctx.user.id,
        email,
        name: ctx.user.name?.trim() || email,
        ip: clientIp(ctx),
      });
      if (!result.ok) throw new TRPCError({ code: "BAD_REQUEST", message: result.error });
      return {ok:true as const,already:result.already,order:result.order};
    }),

  declineMine: protectedProcedure
    .input(z.object({ offerId: z.uuid(), reason: z.string().max(1000).nullish() }))
    .mutation(async ({ ctx, input }) => {
      const result = await declineOfferForCustomer({
        offerId: input.offerId, customerId: ctx.user.id, email: customerEmail(ctx), reason: input.reason ?? null,
      });
      if (!result.ok) throw new TRPCError({ code: "BAD_REQUEST", message: result.error });
      return result;
    }),

  requestRevisionMine: protectedProcedure
    .input(z.object({ offerId: z.uuid(), message: z.string().trim().min(2).max(2000) }))
    .mutation(async ({ ctx, input }) => {
      const result = await requestOfferRevisionForCustomer({
        offerId: input.offerId, customerId: ctx.user.id, email: customerEmail(ctx), message: input.message,
      });
      if (!result.ok) throw new TRPCError({ code: "BAD_REQUEST", message: result.error });
      return result;
    }),

  offerPdfMine: protectedProcedure
    .input(z.object({ offerId: z.uuid(),accepted:z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      const result = await getOfferPdfForCustomer({ ...input, email: customerEmail(ctx) });
      if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Document introuvable." });
      return result;
    }),

  proformaPdfMine: protectedProcedure
    .input(z.object({ proformaId: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const result = await getProformaPdfForCustomer({ proformaId: input.proformaId, email: customerEmail(ctx) });
      if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Document introuvable." });
      return result;
    }),

  // ── Public par jeton (lien envoyé au client) ──────────────────────────────
  byToken: publicProcedure.input(z.object({ token: z.string().min(20).max(128) })).query(async ({ input }) => {
    const found = await getOfferByToken(input.token);
    if (!found) throw new TRPCError({ code: "NOT_FOUND", message: "Lien invalide ou expiré." });
    return {
      offer: {
        id: found.offer.id, revision: found.offer.revision, number: found.offer.number,
        status: found.offer.status, currency: found.offer.currency,
        requestCustomerMark:found.offer.requestCustomerMark,
        ...customerOfferAmounts(found.offer, found.lines), validUntil: found.offer.validUntil,
        customerMessage: found.offer.customerMessage, acceptedAt: found.offer.acceptedAt,
        declinedAt: found.offer.declinedAt,
      },
      dossier: {
        reference: found.dossier.reference, customerName: found.dossier.customerName,
        customerEmail: found.dossier.customerEmail, customerCompany: found.dossier.customerCompany,
        locale: found.dossier.locale, currency: found.dossier.currency, status: found.dossier.status,
      },
      lines: found.lines.map((line) => ({
        id: line.id,
        productCode: line.productCode, productName: line.productName, quantity: line.quantity,
        unitPrice: line.unitPrice, lineTotal: line.lineTotal, fulfillmentPath: line.fulfillmentPath,
        promisedQuantity: line.promisedQuantity, targetDate: line.targetDate,
        decision: line.decision, decidedAt: line.decidedAt, decisionReason: line.decisionReason,
      })),
    };
  }),

  decideLine: publicProcedure
    .input(z.object({
      token: z.string().min(20).max(128),
      lineId: z.uuid(),
      decision: z.enum(["accepted", "declined"]),
      reason: z.string().max(1000).nullish(),
    }))
    .mutation(({ input }) => decideOfferLineByToken({
      token: input.token, lineId: input.lineId, decision: input.decision, reason: input.reason ?? null,
    })),

  accept: publicProcedure
    .input(z.object({ token: z.string().min(20).max(128), name: z.string().trim().min(2).max(160),images:signingImages.optional() }))
    .mutation(async ({ input, ctx }) => {
      const result=await acceptOfferByToken({ ...input, ip: clientIp(ctx) });
      if(!result.ok) return result;
      return {ok:true as const,already:result.already};
    }),

  decline: publicProcedure
    .input(z.object({ token: z.string().min(20).max(128), reason: z.string().max(1000).nullish() }))
    .mutation(({ input }) => declineOfferByToken({ token: input.token, reason: input.reason ?? null })),

  requestRevision: publicProcedure
    .input(z.object({ token: z.string().min(20).max(128), message: z.string().trim().min(2).max(2000) }))
    .mutation(({ input }) => requestOfferRevisionByToken({ token: input.token, message: input.message })),
});

function customerEmail(ctx: { user: { email?: string | null } }): string {
  if (!ctx.user.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Un compte avec e-mail est nécessaire." });
  return ctx.user.email;
}

function clientIp(ctx: { c: { req: { header: (name: string) => string | undefined } } }): string | null {
  const forwarded = ctx.c.req.header("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return ctx.c.req.header("x-real-ip") ?? null;
}
