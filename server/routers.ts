// ── AGENT-OWNED: tRPC API surface ────────────────────────────────────────────
// Thin procedures: validate with zod, delegate to server/db.ts and
// server/services/*. Auth comes from _core — never reimplemented here.
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure, adminProcedure } from "./_core/trpc";
import { authProvider, registerLocalUser, AuthError, EmailTakenError } from "./_core/auth";
import * as q from "./db";
import { cmsRouter } from "./cms-router";
import { invalidateSitemapCache } from "./seo";
import {
  emailConfigured,
  quoteRecipient,
  sendOrderStatusEmail,
  sendQuoteNotification,
  sendReturnNotification,
} from "./services/email";

// ── Auth ────────────────────────────────────────────────────────────────────
const authRouter = router({
  me: publicProcedure.query(({ ctx }) => ctx.user),

  signup: publicProcedure
    .input(
      z.object({
        email: z.email(),
        password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères."),
        name: z.string().min(1).max(120).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const user = await registerLocalUser(input.email, input.password, input.name);
        await authProvider().login(ctx.c, input.email, input.password);
        return user;
      } catch (e: unknown) {
        if (e instanceof EmailTakenError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),

  login: publicProcedure
    .input(z.object({ email: z.email(), password: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await authProvider().login(ctx.c, input.email, input.password);
      } catch (e) {
        if (e instanceof AuthError) throw new TRPCError({ code: "UNAUTHORIZED", message: e.message });
        throw e;
      }
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    await authProvider().logout(ctx.c);
    return { ok: true };
  }),
});

// ── Catalogue (public read, admin write) ────────────────────────────────────
const productInput = z.object({
  code: z.string().min(2).max(40),
  nsn: z.string().max(40).nullish(),
  partNumber: z.string().max(80).nullish(),
  stockCode: z.string().max(40).nullish(),
  category: z.enum(["hydraulique", "mecanique", "electromecanique", "transmission", "structure"]),
  platform: z.string().min(1).max(120),
  categorySlugs: z.array(z.string().max(60)).max(20).optional(),
  material: z.string().max(200).nullish(),
  nameFr: z.string().min(1).max(200),
  nameTr: z.string().min(1).max(200),
  nameEn: z.string().max(200).nullish(),
  nameAr: z.string().min(1).max(200),
  nameRu: z.string().max(200).nullish(),
  specFr: z.string().max(300).nullish(),
  specTr: z.string().max(300).nullish(),
  specAr: z.string().max(300).nullish(),
  imageKey: z.string().max(300).nullish(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

const productsRouter = router({
  list: publicProcedure.query(() => q.listActiveProducts()),

  /** Les 20 rameaux du catalogue (M-1117, M48A5/M60/MOLF, 5-TON…). */
  categories: publicProcedure.query(() => q.listProductCategories()),

  /** Page de catalogue : filtre par rameau, recherche NSN/P/N, pagination. */
  paged: publicProcedure
    .input(
      z.object({
        categorySlug: z.string().max(60).nullish(),
        term: z.string().max(80).nullish(),
        page: z.number().int().min(1).max(500).optional(),
        pageSize: z.number().int().min(1).max(100).optional(),
      }),
    )
    .query(({ input }) => q.listProductsPaged(input)),

  search: publicProcedure
    .input(z.object({ term: z.string().min(1).max(80) }))
    .query(({ input }) => q.searchActiveProducts(input.term)),

  /** Fiche d'une référence : `/urun/<code>` (code stock, NSN ou code interne). */
  detail: publicProcedure
    .input(z.object({ code: z.string().min(1).max(80) }))
    .query(async ({ input }) => {
      const product = await q.getProductByCode(input.code);
      if (!product) return null;
      const related = await q.listRelatedProducts(product.categorySlugs?.[0] ?? null, product.code, 4);
      return { product, related };
    }),

  /** Avis publiés sur une fiche (« Yorumlar » du site d'origine). */
  reviews: publicProcedure.input(z.object({ productId: z.uuid() })).query(({ input }) => q.listProductReviews(input.productId)),

  addReview: protectedProcedure
    .input(
      z.object({
        productId: z.uuid(),
        rating: z.number().int().min(1).max(5),
        body: z.string().min(10, "Décrivez votre expérience en quelques mots.").max(2000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const product = await q.getProductById(input.productId);
      if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Référence introuvable." });
      return q.createProductReview({
        productId: product.id,
        userId: ctx.user.id,
        authorName: ctx.user.name?.trim() || ctx.user.email.split("@")[0],
        email: ctx.user.email,
        rating: input.rating,
        body: input.body,
      });
    }),

  adminList: adminProcedure.query(() => q.listAllProducts()),

  create: adminProcedure.input(productInput).mutation(async ({ input }) => {
    try {
      const row = await q.createProduct(input);
      invalidateSitemapCache(); // le sitemap doit voir la nouvelle fiche
      return row;
    } catch (e) {
      if (e instanceof q.DuplicateCodeError) throw new TRPCError({ code: "CONFLICT", message: e.message });
      throw e;
    }
  }),

  update: adminProcedure
    .input(z.object({ id: z.uuid(), patch: productInput.partial() }))
    .mutation(async ({ input }) => {
      try {
        const row = await q.updateProduct(input.id, input.patch);
        if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Référence introuvable." });
        invalidateSitemapCache(); // `<lastmod>` relu à la prochaine demande
        return row;
      } catch (e) {
        if (e instanceof q.DuplicateCodeError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),
});

// ── Demandes de devis ───────────────────────────────────────────────────────
const quoteInput = z.object({
  fullName: z.string().min(2, "Indiquez votre nom.").max(160),
  company: z.string().max(160).nullish(),
  email: z.email("Adresse e-mail invalide."),
  phone: z.string().max(60).nullish(),
  country: z.string().max(80).nullish(),
  productCode: z.string().max(40).nullish(),
  quantity: z.string().max(40).nullish(),
  message: z.string().min(10, "Décrivez votre besoin en quelques mots.").max(4000),
  locale: z.enum(["fr", "en", "ar", "tr", "ru", "uk"]).default("fr"),
});

const quotesRouter = router({
  /** Public: stores the request, then really tries to e-mail the sales desk. */
  submit: publicProcedure.input(quoteInput).mutation(async ({ input }) => {
    const recent = await q.recentQuoteCount(input.email, 10);
    if (recent >= 3) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Trop de demandes envoyées récemment depuis cette adresse. Réessayez dans quelques minutes.",
      });
    }

    const row = await q.createQuote(input);
    const reference = `DEV-${new Date().getFullYear()}-${row.id.slice(0, 6).toUpperCase()}`;

    const outcome = await sendQuoteNotification({ ...input, reference });
    await q.markQuoteEmail(row.id, outcome.sent, outcome.sent ? null : outcome.detail);

    return {
      id: row.id,
      reference,
      emailSent: outcome.sent,
      // The UI must be able to say the truth: stored, but not mailed.
      emailReason: outcome.sent ? null : outcome.reason,
      emailDetail: outcome.sent ? null : outcome.detail,
    };
  }),

  /** Public: lets the contact page state whether mail delivery is wired. */
  deliveryStatus: publicProcedure.query(() => ({
    configured: emailConfigured(),
    recipient: quoteRecipient(),
  })),

  adminList: adminProcedure
    .input(z.object({ status: z.enum(["new", "read", "quoted", "closed"]).optional() }).optional())
    .query(({ input }) => q.listQuotes(input?.status)),

  setStatus: adminProcedure
    .input(z.object({ id: z.uuid(), status: z.enum(["new", "read", "quoted", "closed"]) }))
    .mutation(async ({ input }) => {
      const row = await q.setQuoteStatus(input.id, input.status);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
      return row;
    }),

  stats: adminProcedure.query(() => q.quoteStats()),
});

// ── Demandes de retour / annulation ──────────────────────────────────────────
// Reprise du formulaire `/iade-ve-iptal-formu` du site d'origine : l'e-mail et
// le numéro de commande suffisent à ouvrir un dossier.
const returnInput = z.object({
  email: z.email("Adresse e-mail invalide."),
  orderReference: z.string().min(3, "Indiquez votre numéro de commande.").max(60),
  kind: z.enum(["panne", "iade", "iptal"]).default("iade"),
  message: z.string().max(4000).nullish(),
  locale: z.enum(["fr", "en", "ar", "tr", "ru", "uk"]).default("tr"),
});

const returnsRouter = router({
  submit: publicProcedure.input(returnInput).mutation(async ({ input }) => {
    const recent = await q.recentReturnCount(input.email, 10);
    if (recent >= 3) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: "Trop de demandes envoyées récemment depuis cette adresse. Réessayez dans quelques minutes.",
      });
    }

    const row = await q.createReturnRequest(input);
    const reference = `IADE-${new Date().getFullYear()}-${row.id.slice(0, 6).toUpperCase()}`;

    const outcome = await sendReturnNotification({ ...input, reference });
    await q.markReturnEmail(row.id, outcome.sent, outcome.sent ? null : outcome.detail);

    return {
      id: row.id,
      reference,
      emailSent: outcome.sent,
      emailReason: outcome.sent ? null : outcome.reason,
      emailDetail: outcome.sent ? null : outcome.detail,
    };
  }),

  deliveryStatus: publicProcedure.query(() => ({
    configured: emailConfigured(),
    recipient: quoteRecipient(),
  })),
});

// ── Commandes client ────────────────────────────────────────────────────────
const ordersRouter = router({
  mine: protectedProcedure.query(({ ctx }) => q.listOrdersByUser(ctx.user.id)),

  mineCount: protectedProcedure.query(({ ctx }) => q.countOrdersByUser(ctx.user.id)),

  byId: protectedProcedure
    .input(z.object({ id: z.uuid() }))
    .query(async ({ ctx, input }) => {
      const order = await q.getOrderForUser(input.id, ctx.user.id);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Commande introuvable." });
      return order;
    }),

  /** Notification de virement bancaire pour une de ses commandes. */
  transferNotice: protectedProcedure
    .input(
      z.object({
        orderId: z.uuid(),
        payerName: z.string().min(2, "Indiquez le nom du payeur.").max(160),
        amount: z.string().min(1, "Indiquez le montant.").max(60),
        bank: z.string().max(120).nullish(),
        transferDate: z.string().max(20).nullish(),
        note: z.string().max(1000).nullish(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const order = await q.getOrderForUser(input.orderId, ctx.user.id);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Commande introuvable." });
      return q.createTransferNotice({
        userId: ctx.user.id,
        orderId: order.id,
        orderReference: order.reference,
        payerName: input.payerName,
        amount: input.amount,
        bank: input.bank ?? null,
        transferDate: input.transferDate ?? null,
        note: input.note ?? null,
      });
    }),

  create: protectedProcedure
    .input(
      z.object({
        items: z
          .array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(9999) }))
          .min(1, "Ajoutez au moins une référence.")
          .max(50),
        customerNote: z.string().max(2000).nullish(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        return await q.createOrder({ userId: ctx.user.id, ...input });
      } catch (e) {
        if (e instanceof q.EmptyOrderError || e instanceof q.UnknownProductError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
        }
        throw e;
      }
    }),
});

// ── Administration ──────────────────────────────────────────────────────────
const adminRouter = router({
  orders: adminProcedure
    .input(z.object({ status: z.enum(q.ORDER_STATUSES).optional() }).optional())
    .query(({ input }) => q.listAllOrders(input?.status)),

  orderById: adminProcedure.input(z.object({ id: z.uuid() })).query(async ({ input }) => {
    const order = await q.getOrderById(input.id);
    if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Commande introuvable." });
    return order;
  }),

  setOrderStatus: adminProcedure
    .input(
      z.object({
        orderId: z.uuid(),
        status: z.enum(q.ORDER_STATUSES),
        note: z.string().max(1000).nullish(),
        adminNote: z.string().max(2000).nullish(),
        notify: z.boolean().default(true),
      }),
    )
    .mutation(async ({ input }) => {
      let updated;
      try {
        updated = await q.updateOrderStatus(input);
      } catch (e) {
        if (e instanceof q.OrderNotFoundError) throw new TRPCError({ code: "NOT_FOUND", message: e.message });
        throw e;
      }

      // Notify the customer — and report honestly whether it went out.
      let email: { sent: boolean; detail: string | null } = { sent: false, detail: null };
      if (input.notify) {
        const full = await q.getOrderById(input.orderId);
        const customer = await q.getOrderCustomerEmail(input.orderId);
        if (customer) {
          const outcome = await sendOrderStatusEmail({
            to: customer.email,
            customerName: customer.name,
            reference: updated.reference,
            statusLabel: input.status,
            note: input.note ?? null,
          });
          email = { sent: outcome.sent, detail: outcome.sent ? null : outcome.detail };
        }
        void full;
      }
      return { order: updated, email };
    }),

  stats: adminProcedure.query(async () => ({
    quotes: await q.quoteStats(),
    orders: await q.orderStats(),
  })),

  // ── Parité : avis, virements, newsletter ──
  reviews: adminProcedure.query(() => q.listAllReviews()),

  setReviewStatus: adminProcedure
    .input(z.object({ id: z.uuid(), status: z.enum(["published", "hidden"]) }))
    .mutation(async ({ input }) => {
      const row = await q.setReviewStatus(input.id, input.status);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Avis introuvable." });
      return row;
    }),

  transfers: adminProcedure.query(() => q.listTransferNotices()),

  setTransferStatus: adminProcedure
    .input(z.object({ id: z.uuid(), status: z.enum(["new", "read", "confirmed"]) }))
    .mutation(async ({ input }) => {
      const row = await q.setTransferStatus(input.id, input.status);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Notification introuvable." });
      return row;
    }),

  newsletter: adminProcedure.query(() => q.listNewsletterSubscribers()),
});

const newsletterRouter = router({
  subscribe: publicProcedure
    .input(
      z.object({
        email: z.email("Adresse e-mail invalide."),
        locale: z.enum(["tr", "fr", "en", "ar", "ru"]).default("tr"),
      }),
    )
    .mutation(({ input }) => q.subscribeNewsletter(input.email, input.locale)),
});

export const appRouter = router({
  auth: authRouter,
  cms: cmsRouter,
  products: productsRouter,
  quotes: quotesRouter,
  returns: returnsRouter,
  orders: ordersRouter,
  newsletter: newsletterRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
