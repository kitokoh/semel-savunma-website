import { loginSecurityAuditRouter, recordPasswordLogin } from "./login-security-audit";
import { startLoginRetentionWorker } from "./login-security-retention";
import { startProspectionWorker } from "./prospection-worker";
import { activityIp, activityUserAgent } from "./activity-context";
import { comparerAvecKkairis, brouillonDepuisKkairis } from "./kkairis-parite";
import { inboundRequestsRouter } from "./admin-inbound-requests";
import { adminInterfaceLabelsRouter } from "./admin-interface-labels-router";
import { adminCommunicationRouter } from "./admin-communication";
import { greetingsCampaignRouter } from "./greetings-campaign-router";
import { communicationSupportsRouter } from "./communication-supports";
import { defensePartsTedRouter } from "./admin-defense-parts-ted";
import { prospectionRouter } from "./prospection";
import { prospectionVeilleRouter } from "./prospection-veille";
import { posthogMonitoringRouter } from "./admin-posthog-health";
import { sentryMonitoringRouter } from "./sentry-monitoring-router";
import { operationsHealthRouter } from "./operations-health-router";
import { activity } from "./services/activity";
import { campaignInput, draftCampaign } from "./services/marketing";
import { kickQuoteMail, startQuoteMailWorker } from "./services/quote-mail";
import { validPdf } from "./services/vds-mail";
import { sendDeskReply } from "./services/email";
import { notifySignup } from "./services/email";
import {uploadImage,UploadError,decodeShipmentPhoto} from "./media-service";
import { supportRouter } from "./support";
import { mailboxRouter } from "./mailbox";
import { stockBulletinRouter } from "./stock-bulletin-router";
import { buildPriceListXlsx, buildSeoAuditXlsx, priceListFilename, seoAuditFilename } from "./services/catalogue-xlsx";
import { userActivityRouter } from "./user-activity";
import { storefrontActivityRouter } from "./storefront-activity";
import { prospectCrmRouter } from "./prospect-crm";
import { type UserActivityEvent, type UserActivityMethod } from "@shared/userActivity";
import {superAdminProcedure,isSuperAdmin} from "./permissions";
import { clientPushRouter } from "./client-push";
import { customerOrdersRouter } from "./customer-orders-router";
import { commercialFlowRouter } from "./commercial-flow-router";
import { distributorRouter, startDistributorExpiryWorker } from "./distributor-router";
import { emailChangeRouter } from "./email-change-router";
// ── AGENT-OWNED: tRPC API surface ────────────────────────────────────────────
// Thin procedures: validate with zod, delegate to server/db.ts and
// server/services/*. Auth comes from _core — never reimplemented here.
import { z } from "zod";
import { productionBackupStatus, setProductionBackupEnabled } from "./services/production-backups";
import { dispatchConfigured, dispatchRelease, readDispatchResult, verifyReleaseSelection } from "./services/release-dispatch";
import {
  activeDecision,
  finishDecision,
  listDecisions,
  listReleaseCandidates,
  readMaintenance,
  requestReleaseAction,
  setMaintenance,
} from "./services/release-control";
import { assertWritesAllowed, clearMaintenanceCache } from "./services/maintenance-guard";
import { deploymentModel, generateLocalMailDraft, LocalMailDraftError, localMailDraftInput } from "./services/local-mail-draft";
import { CloudDraftError, cloudMailDraftInput, generateCloudMailDraft } from "./services/cloud-mail-draft";
import { activeCloudDraftRoute, CloudDraftConfigurationError, cloudDraftSettingsStatus, updateCloudDraftSettings, updateCloudDraftSettingsInput } from "./services/cloud-mail-draft-settings";
import { defaultMailDraftPreferences, mailDraftPreferencesInput } from "../shared/mail-draft-preferences";
import { readMailDraftPreferences, saveMailDraftPreferences } from "./services/mail-draft-preferences";
import { TRPCError } from "@trpc/server";
import { createHash, randomBytes } from "node:crypto";
import { compare, hash as bcryptHash } from "bcryptjs";
import {
  router,
  middleware,
  publicProcedure as basePublicProcedure,
  protectedProcedure as baseProtectedProcedure,
  adminProcedure as baseAdminProcedure,
} from "./_core/trpc";
import { authProvider, registerLocalUser, AuthError, EmailTakenError } from "./_core/auth";
import * as q from "./db";
import { retryPublicRead } from "./public-read";
import { db } from "./_core/db";
import { users, userIdentities } from "../drizzle/schema";
import { and, eq } from "drizzle-orm";
import { cmsRouter } from "./cms-router";
import { blogRouter } from "./blog-router";
import { invalidateSitemapCache } from "./seo";
import { canActivateProduct } from "../shared/product-translations";
import { catalogueStudio as catalogueStudioRouter } from "./catalogue-studio";
import { normalizeSuggestion, suggestMobileProduct } from "./services/mobile-product-ai";
import { getLatestRelease, getMainRevision } from "./services/github-release";
import { listIntegrationStatuses, readIntegration, saveIntegration, type IntegrationProvider } from "./services/integration-settings";
import { isProviderId, readProviders, publicProviders } from "./_core/oauth";
import { sendIntegrationTestEmail, sendOrderPhotoNotification } from "./services/email";
import { sendWhatsAppTest, sendAdminNewOrderWhatsApp, sendCustomerStatusWhatsApp, sendCustomerPhotoWhatsApp } from "./services/whatsapp";
import { sendPushToAdmins, sendPushToUser, orderPushContent, orderPhotoPushContent, quotationReadyPushContent, testPushForUser } from "./services/fcm";
import { StorageError, storageCommit, storagePutUrl, storageDeleteOwned } from "./_core/storage";
import {
  emailDeliveryStatus,
  sendNewOrderNotification,
  sendOrderStatusEmail,
  sendQuoteNotification,
  sendCustomerQuotation,
  sendReturnNotification,
} from "./services/email";

// Maintenance mode: every mutation is refused while the switch is on, except
// the documented exemptions (sign-in, the release control itself). Queries keep
// serving so the public site and the admin screen stay readable.
const maintenanceGuard = middleware(async ({ type, path, next }) => {
  if (type === "mutation") await assertWritesAllowed(path);
  return next();
});

const publicProcedure = basePublicProcedure.use(maintenanceGuard);
const protectedProcedure = baseProtectedProcedure.use(maintenanceGuard);
const adminProcedure = baseAdminProcedure.use(maintenanceGuard);

// ── Journal de connexion et d'activité (événements explicites uniquement) ────
export { trustedActivityIp } from "./activity-context";

async function journalActivity(entry: {
  event: UserActivityEvent;
  userId?: string | null;
  email?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  method?: UserActivityMethod | null;
}) {
  try {
    await q.recordUserActivity(entry);
  } catch {
    // The journal must never block sign-in or an account action.
  }
}

// ── Auth ────────────────────────────────────────────────────────────────────
const authRouter = router({
  me: publicProcedure.query(({ ctx }) => ctx.user),

  notificationPreferences: protectedProcedure.query(({ ctx }) => q.getNotificationPreferences(ctx.user.id)),

  registerPushDevice: protectedProcedure.input(z.object({
    token: z.string().trim().min(10).max(256), app: z.enum(["stock", "client"]),
  })).mutation(async ({ ctx, input }) => {
    // Cloisonnement par rôle et application (#75) : un appareil Stock n'est
    // inscrit que pour un administrateur ou un compte autorisé au magasin ;
    // un appareil Client n'est inscrit que pour un compte client.
    if (input.app === "stock") {
      const inventoryRole = ctx.user.role === "admin" ? "manager" : await q.inventoryRoleForUser(ctx.user.id);
      if (inventoryRole !== "operator" && inventoryRole !== "manager") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Ce compte n’a pas accès à l’application Stock." });
      }
    } else if (ctx.user.role === "admin") {
      throw new TRPCError({ code: "FORBIDDEN", message: "Un compte administrateur n’inscrit pas d’appareil Client." });
    }
    return q.registerPushDevice({ userId: ctx.user.id, ...input });
  }),

  unregisterPushDevice: protectedProcedure.input(z.object({ token: z.string().trim().min(10).max(256) }))
    .mutation(({ ctx, input }) => q.unregisterPushDevice(ctx.user.id, input.token)),

  updateNotificationPreferences: protectedProcedure.input(z.object({
    emailEnabled: z.boolean(), whatsappEnabled: z.boolean(), whatsappPhone: z.string().trim().max(30).nullish(),
  })).mutation(async ({ ctx, input }) => {
    if (input.whatsappEnabled && !/^\+[1-9]\d{7,14}$/.test(input.whatsappPhone ?? "")) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Pour WhatsApp, indiquez un numéro au format international +..." });
    }
    return q.saveNotificationPreferences({ ...input, userId: ctx.user.id });
  }),

  updateProfile: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(120).nullish(),
        phone: z.string().max(60).nullish(),
        company: z.string().max(160).nullish(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await q.updateUserProfile(ctx.user.id, {
        name: input.name === undefined ? undefined : input.name,
        phone: input.phone === undefined ? undefined : input.phone,
        company: input.company === undefined ? undefined : input.company,
      });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Compte introuvable." });
      return row;
    }),

  changePassword: protectedProcedure
    .input(z.object({ current: z.string(), next: z.string().min(8) }))
    .mutation(async ({ ctx, input }) => {
      const [row] = await db.select().from(users).where(eq(users.id, ctx.user.id)).limit(1);
      if (!row?.passwordHash) throw new TRPCError({ code: "BAD_REQUEST", message: "Compte sans mot de passe." });
      const ok = await compare(input.current, row.passwordHash);
      if (!ok) throw new TRPCError({ code: "UNAUTHORIZED", message: "Mot de passe actuel incorrect." });
      const hash = await bcryptHash(input.next, 10);
      await q.setUserPasswordHash(ctx.user.id, hash);
      await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "password.change", entity: "user", entityId: ctx.user.id });
      await journalActivity({ event: "passwordChanged", userId: ctx.user.id, email: ctx.user.email, ip: activityIp(ctx), userAgent: activityUserAgent(ctx), method: "session_cookie" });
      return { ok: true };
    }),

  requestPasswordReset: publicProcedure
    .input(z.object({ email: z.email() }))
    .mutation(async ({ input }) => {
      // Réponse neutre : on ne révèle jamais si l'adresse existe.
      const [row] = await db.select().from(users).where(eq(users.email, input.email.toLowerCase())).limit(1);
      if (row) {
        const token = randomBytes(32).toString("hex");
        const tokenHash = createHash("sha256").update(token).digest("hex");
        const expiresAt = new Date(Date.now() + 30 * 60_000);
        await q.createPasswordReset(row.id, tokenHash, expiresAt);
        // En l'absence d'un service mail dédié, on renvoie le jeton pour le flux dev.
        // En prod, envoyer par e-mail et ne pas l'exposer.
        return { ok: true, resetToken: process.env.NODE_ENV === "production" ? null : token };
      }
      return { ok: true, resetToken: null };
    }),

  resetPassword: publicProcedure
    .input(z.object({ token: z.string().min(20), password: z.string().min(8) }))
    .mutation(async ({ ctx, input }) => {
      const tokenHash = createHash("sha256").update(input.token).digest("hex");
      const row = await q.findPasswordReset(tokenHash);
      if (!row || row.usedAt || new Date(row.expiresAt) < new Date()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Jeton invalide ou expiré." });
      }
      const hash = await bcryptHash(input.password, 10);
      await q.setUserPasswordHash(row.userId, hash);
      await q.consumePasswordReset(row.id);
      await journalActivity({ event: "passwordReset", userId: row.userId, ip: activityIp(ctx), userAgent: activityUserAgent(ctx), method: "password_reset_token" });
      return { ok: true };
    }),

  signup: publicProcedure
    .input(
      z.object({
        email: z.email(),
        password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères."),
        name: z.string().min(1).max(120).optional(),
        /** Langue de l'interface : sert aux e-mails de suivi de commande. */
        locale: z.enum(["tr", "fr", "en", "ar", "ru", "uk"]).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      try {
        const user = await registerLocalUser(input.email, input.password, input.name, input.locale);
        await authProvider().login(ctx.c, input.email, input.password);
        await journalActivity({ event: "login", userId: user.id, email: user.email, ip: activityIp(ctx), userAgent: activityUserAgent(ctx), method: "password" });
        void notifySignup().catch(() => console.warn("signup.mail unavailable"));
        return user;
      } catch (e: unknown) {
        if (e instanceof EmailTakenError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),

  login: publicProcedure
    .input(z.object({ email: z.email(), password: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const ip = activityIp(ctx);
      try {
        const user = await authProvider().login(ctx.c, input.email, input.password);
        await recordPasswordLogin(user.id, ctx.c);
        await journalActivity({ event: "login", userId: user.id, email: user.email, ip, userAgent: activityUserAgent(ctx), method: "password" });
        return user;
      } catch (e) {
        if (e instanceof AuthError) {
          await journalActivity({ event: "loginFailed", email: input.email.trim().toLowerCase(), ip, userAgent: activityUserAgent(ctx), method: "password" });
          throw new TRPCError({ code: "UNAUTHORIZED", message: e.message });
        }
        throw e;
      }
    }),

  /** Fournisseurs liés au compte connecté (aucun secret renvoyé). */
  myIdentities: protectedProcedure.query(async ({ ctx }) => {
    const rows = await db
      .select({ provider: userIdentities.provider, email: userIdentities.email, createdAt: userIdentities.createdAt })
      .from(userIdentities)
      .where(eq(userIdentities.userId, ctx.user.id));
    return rows;
  }),

  /** Fournisseurs proposés sur le site (pour savoir lesquels peuvent être liés). */
  availableProviders: publicProcedure.query(async () => {
    try {
      return await publicProviders();
    } catch {
      return [];
    }
  }),

  /** Détache un fournisseur du compte connecté. Refusé s il ne reste aucun
   *  moyen de se connecter : sans mot de passe et sans fournisseur, le compte
   *  deviendrait inaccessible. */
  unlinkIdentity: protectedProcedure
    .input(z.object({ provider: z.string().min(1).max(40) }))
    .mutation(async ({ ctx, input }) => {
      const [row] = await db.select().from(users).where(eq(users.id, ctx.user.id)).limit(1);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Compte introuvable." });
      const links = await db.select().from(userIdentities).where(eq(userIdentities.userId, ctx.user.id));
      const remaining = links.filter((l) => l.provider !== input.provider).length;
      if (!row.passwordHash && remaining === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Définissez d abord un mot de passe : sans lui et sans fournisseur, vous ne pourriez plus vous connecter.",
        });
      }
      await db.delete(userIdentities).where(and(eq(userIdentities.userId, ctx.user.id), eq(userIdentities.provider, input.provider)));
      await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "oauth.unlink", entity: "user", entityId: ctx.user.id });
      return { ok: true };
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    const user = ctx.user;
    await authProvider().logout(ctx.c);
    if (user) await journalActivity({ event: "logout", userId: user.id, email: user.email, ip: activityIp(ctx), userAgent: activityUserAgent(ctx), method: "session_cookie" });
    return { ok: true };
  }),
});

// ── Catalogue (public read, admin write) ────────────────────────────────────
const productInput = z.object({
  code: z.string().min(2).max(40),
  nsn: z.string().max(40).nullish(),
  partNumber: z.string().max(80).nullish(),
  stockCode: z.string().max(40).nullish(),
  barcode: z.string().trim().max(80).nullish(),
  category: z.enum(["hydraulique", "mecanique", "electromecanique", "transmission", "structure", "logiciel"]),
  platform: z.string().min(1).max(120),
  categorySlugs: z.array(z.string().max(60)).max(20).optional(),
  material: z.string().max(200).nullish(),
  nameFr: z.string().min(1).max(200),
  nameTr: z.string().min(1).max(200),
  nameEn: z.string().max(200).nullish(),
  nameAr: z.string().min(1).max(200),
  nameRu: z.string().max(200).nullish(),
  nameUk: z.string().max(200).nullish(),
  specFr: z.string().max(300).nullish(),
  specTr: z.string().max(300).nullish(),
  specAr: z.string().max(300).nullish(),
  specEn: z.string().max(300).nullish(),
  specRu: z.string().max(300).nullish(),
  specUk: z.string().max(300).nullish(),
  imageKey: z.string().max(300).nullish(),
  active: z.boolean().optional(),
  /** Quantité minimum de commande : 1 = pas de minimum, 1 seul = échantillon/numune. */
  minOrderQty: z.number().int().min(1).max(9999).optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

const categoryInput = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "L’identifiant est obligatoire.")
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Identifiant : lettres minuscules, chiffres et tirets uniquement."),
  nameTr: z.string().trim().min(1).max(120),
  nameFr: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().min(1).max(120),
  nameAr: z.string().trim().min(1).max(120),
  nameRu: z.string().trim().max(120).nullish(),
  nameUk: z.string().trim().max(120).nullish(),
  imageKey: z.string().trim().max(300).nullish(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

async function checkActivation(id: string, patch: Partial<z.infer<typeof productInput>>) {
  if (patch.active === false) return;
  if (!patch.active && !Object.keys(patch).some(k => /^(code|nsn|(?:name|spec)(Fr|Tr|Ar|Uk|En|Ru))$/.test(k))) return;
  const current = await q.getProductById(id);
  if (!current) throw new TRPCError({ code: "NOT_FOUND" });
  if ((patch.active ?? current.active) && !canActivateProduct({ ...current, ...patch }))
    throw new TRPCError({ code: "BAD_REQUEST", message: "Référence incomplète : activation refusée." });
}

const productsRouter = router({
  list: publicProcedure.query(() => q.listActiveProducts()),

  /** Références déjà choisies dans le panier, indépendantes de la page de recherche. */
  byIds: publicProcedure
    .input(z.object({ ids: z.array(z.uuid()).max(100) }))
    .query(async ({ input }) => {
      const rows = await Promise.all(input.ids.map((id) => q.getProductById(id)));
      const active = rows.filter((product): product is NonNullable<typeof product> => Boolean(product?.active));
      return q.withPublicPrices(active);
    }),

  /** Fiches de plusieurs references (code, code stock ou NSN), pour les lignes client. */
  byCodes: publicProcedure
    .input(z.object({ codes: z.array(z.string().trim().min(1).max(80)).max(60) }))
    .query(async ({ input }) => {
      const unique = [...new Set(input.codes)];
      const rows = await Promise.all(unique.map((code) => q.getProductByCode(code)));
      return rows.filter((product): product is NonNullable<typeof product> => Boolean(product));
    }),

  /** Les 20 rameaux du catalogue (M-1117, M48A5/M60/MOLF, 5-TON…). */
  categories: publicProcedure.query(() => retryPublicRead(() => q.listProductCategories())),

  /** Édition des catégories (Admin → Catégories), avec le nombre de fiches. */
  categoriesAdmin: adminProcedure.query(async () => {
    const [rows, counts] = await Promise.all([q.listProductCategories(), q.countProductsByCategorySlug()]);
    return rows.map((row) => ({ ...row, productCount: counts[row.slug] ?? 0 }));
  }),

  createCategory: adminProcedure.input(categoryInput).mutation(async ({ ctx, input }) => {
    try {
      const row = await q.createProductCategory(input);
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: "category.create",
        entity: "product_category",
        entityId: row.id,
        after: { slug: row.slug, nameTr: row.nameTr },
      });
      return row;
    } catch (e) {
      if (e instanceof q.DuplicateCategorySlugError) throw new TRPCError({ code: "CONFLICT", message: e.message });
      throw e;
    }
  }),

  updateCategory: adminProcedure
    .input(z.object({ id: z.uuid(), patch: categoryInput.partial() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const row = await q.updateProductCategory(input.id, input.patch);
        if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Catégorie introuvable." });
        await q.writeAudit({
          actorId: ctx.user.id,
          actorEmail: ctx.user.email,
          action: "category.update",
          entity: "product_category",
          entityId: row.id,
          after: { slug: row.slug, nameTr: row.nameTr },
        });
        invalidateSitemapCache();
        return row;
      } catch (e) {
        if (e instanceof q.DuplicateCategorySlugError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),

  deleteCategory: adminProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    try {
      const row = await q.deleteProductCategory(input.id);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Catégorie introuvable." });
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: "category.delete",
        entity: "product_category",
        entityId: row.id,
        before: { slug: row.slug, nameTr: row.nameTr },
      });
      invalidateSitemapCache();
      return { ok: true };
    } catch (e) {
      if (e instanceof q.CategoryInUseError) throw new TRPCError({ code: "CONFLICT", message: e.message });
      throw e;
    }
  }),

  /**
   * Parité avec le site fournisseur kkairis.com : liste ce que kkairis publie
   * et que notre catalogue ne contient pas encore, et pré-remplit la fiche.
   * Lecture seule — aucune fiche n'est créée ici.
   */
  kkairisComparer: adminProcedure
    .input(z.object({ limite: z.number().int().min(0).max(5000).optional() }))
    .query(({ input }) => comparerAvecKkairis(input.limite ?? 0)),

  kkairisBrouillon: adminProcedure
    .input(z.object({ url: z.string().url().max(300) }))
    .query(async ({ input }) => {
      const url = input.url;
      if (!/^https:\/\/kkairis\.com\/product\//i.test(url)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Page kkairis attendue (/product/…)." });
      }
      const resultat = await brouillonDepuisKkairis(url);
      if (!resultat) throw new TRPCError({ code: "NOT_FOUND", message: "Page kkairis illisible." });
      return resultat;
    }),

  /** Page de catalogue : filtre par rameau, recherche NSN/P/N, pagination. */
  paged: publicProcedure
    .input(
      z.object({
        categorySlug: z.string().max(60).nullish(),
        term: z.string().max(80).nullish(),
        family: z.enum(["hydraulique", "mecanique", "electromecanique", "transmission", "structure", "logiciel"]).nullish(),
        sort: z.enum(["pertinence", "code", "recent"]).nullish(),
        page: z.number().int().min(1).max(500).optional(),
        pageSize: z.number().int().min(1).max(6000).optional(),
      }),
    )
    .query(({ input }) => retryPublicRead(() => q.listProductsPaged(input))),

  /**
   * Poids des facettes du catalogue : références actives par rameau et par
   * famille technique. Public comme le catalogue.
   */
  facets: publicProcedure.query(async () => ({
    byCategory: await q.countProductsByCategorySlug(),
    byFamily: await q.countProductsByFamily(),
  })),

  search: publicProcedure
    .input(z.object({ term: z.string().min(1).max(80) }))
    .query(({ input }) => q.searchActiveProducts(input.term)),

  /**
   * Recherche globale produit / NSN depuis la vitrine, l'espace client et
   * l'administration. Ouverte à tous ; un administrateur voit en plus les
   * références désactivées (statut `active` renvoyé sur chaque fiche).
   */
  globalSearch: publicProcedure
    .input(
      z.object({
        term: z.string().trim().min(1).max(80),
        limit: z.number().int().min(1).max(50).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const includeInactive = ctx.user?.role === "admin";
      const items = await q.searchGlobalProducts(input.term, {
        limit: input.limit,
        includeInactive,
      });
      return { term: input.term, items, includeInactive };
    }),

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

  /** Couverture des traductions du catalogue (écran admin). */
  translationStats: adminProcedure.query(() => q.productTranslationStats()),

  adminList: adminProcedure.query(() => q.listAllProducts()),

  adminPaged: adminProcedure
    .input(
      z.object({
        page: z.number().int().min(1).optional(),
        pageSize: z.number().int().min(1).max(6000).optional(),
        term: z.string().max(80).optional(),
        status: z.enum(["active", "inactive", "all"]).optional(),
        imageStatus: z.enum(["all", "present", "missing"]).optional(),
        categorySlug: z.string().max(60).optional(),
        /** Fiches dont le nom ou la description manque dans cette langue. */
        missing: z.enum(["tr", "fr", "en", "ar", "ru", "uk"]).optional(),
        missingField: z.enum(["name", "description"]).optional(),
      }).optional(),
    )
    .query(({ input }) => q.listProductsAdminPaged(input ?? {})),

  /** Audit de provenance des images des fiches actives (#187). */
  imageAudit: adminProcedure
    .input(
      z.object({
        status: z.enum(["all", "missing", "family", "brand", "unverified", "unknown", "review"]).optional(),
        page: z.number().int().min(1).optional(),
        pageSize: z.number().int().min(1).max(200).optional(),
      }).optional(),
    )
    .query(({ input }) => q.productImageAudit(input ?? {})),

  /** Rapport SEO factuel des fiches actives (#156). */
  seoAudit: adminProcedure
    .input(
      z.object({
        page: z.number().int().min(1).optional(),
        pageSize: z.number().int().min(1).max(200).optional(),
      }).optional(),
    )
    .query(({ input }) => q.productSeoAudit(input ?? {})),

  /** Export XLSX du rapport SEO interne (toutes les fiches actives à corriger). */
  exportSeoAudit: adminProcedure.mutation(async ({ ctx }) => {
    const report = await q.productSeoAudit({ page: 1, pageSize: 6000 });
    const generatedAt = new Date().toISOString();
    const buffer = buildSeoAuditXlsx({ totalActive: report.totalActive, items: report.items });
    await q.writeAudit({
      actorId: ctx.user.id,
      actorEmail: ctx.user.email,
      action: "catalogue.seoExport",
      entity: "product",
      after: { totalActive: report.totalActive, affected: report.totalWithIssues },
    });
    return {
      filename: seoAuditFilename(generatedAt),
      base64: buffer.toString("base64"),
      rows: report.totalWithIssues,
    };
  }),

  bulkUpdate: adminProcedure
    .input(
      z.object({
        ids: z.array(z.uuid()).min(1).max(200),
        active: z.boolean().optional(),
        categorySlugs: z.array(z.string().max(60)).max(20).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.active === true) {
        // Activation en masse : chaque fiche est contrôlée avant l'écriture,
        // sinon la règle de l'écran admin serait contournable en un appel.
        const ids = [...new Set(input.ids)];
        const rows = await q.getProductsForActivation(ids);
        if (rows.length !== ids.length || rows.some(row => !canActivateProduct(row)))
          throw new TRPCError({ code: "BAD_REQUEST", message: "Référence incomplète : activation refusée." });
      }
      const n = await q.bulkUpdateProducts(input.ids, { active: input.active, categorySlugs: input.categorySlugs });
      await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "product.bulkUpdate", entity: "product", after: input });
      return { updated: n };
    }),

  bulkDelete: adminProcedure
    .input(z.object({ ids: z.array(z.uuid()).min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const n = await q.bulkDeleteProducts(input.ids);
      await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "product.bulkDelete", entity: "product", after: { ids: input.ids } });
      return { deleted: n };
    }),

  // ── Favoris client (CLI-07) ──
  favoriteIds: protectedProcedure.query(({ ctx }) => q.listFavoriteProductIds(ctx.user.id)),

  favorites: protectedProcedure.query(({ ctx }) => q.listFavoritesWithProducts(ctx.user.id)),

  toggleFavorite: protectedProcedure
    .input(z.object({ productId: z.uuid(), on: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      if (input.on) await q.addFavorite(ctx.user.id, input.productId);
      else await q.removeFavorite(ctx.user.id, input.productId);
      return { ok: true };
    }),

  create: adminProcedure.input(productInput).mutation(async ({ input }) => {
    // La même règle que l'écran admin, appliquée ici : une fiche ne peut être
    // active que si elle porte une référence et au moins un couple nom +
    // description dans une même langue (#186). Un appel direct au routeur ne
    // contourne donc plus le contrôle de l'interface.
    if ((input.active ?? true) && !canActivateProduct(input))
      throw new TRPCError({ code: "BAD_REQUEST", message: "Référence incomplète : activation refusée." });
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
      await checkActivation(input.id, input.patch);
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

// ── Stock mobile ───────────────────────────────────────────────────────────
const inventoryProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  const role = ctx.user.role === "admin" ? "manager" : await q.inventoryRoleForUser(ctx.user.id);
  if (role !== "manager" && role !== "operator" && role !== "viewer") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Ce compte n’a pas accès au magasin." });
  }
  return next({ ctx: { ...ctx, inventoryRole: role } });
});

const inventoryOperatorProcedure = inventoryProcedure.use(({ ctx, next }) => {
  if (ctx.inventoryRole !== "operator" && ctx.inventoryRole !== "manager") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Le rôle magasin en lecture seule ne peut pas modifier le stock." });
  }
  return next({ ctx });
});

const inventoryManagerProcedure = inventoryProcedure.use(({ ctx, next }) => {
  if (ctx.inventoryRole !== "manager") throw new TRPCError({ code: "FORBIDDEN", message: "Réservé au responsable magasin." });
  return next({ ctx });
});

const inventoryRouter = router({
  catalog: inventoryOperatorProcedure.input(z.object({term:z.string().max(80),page:z.number().int().positive()}))
    .query(({input})=>q.listProductsAdminPaged({...input,pageSize:24})),
  saveProduct: inventoryOperatorProcedure.input(z.object({id:z.uuid().optional(),product:productInput}))
    .mutation(async ({ctx,input})=>{
      if (input.id) await checkActivation(input.id, input.product);
      else if ((input.product.active ?? true) && !canActivateProduct(input.product))
        throw new TRPCError({ code: "BAD_REQUEST", message: "Référence incomplète : activation refusée." });
      const row=input.id?await q.updateProduct(input.id,input.product):await q.createProduct(input.product);
      if(!row) throw new TRPCError({code:"NOT_FOUND"});
      invalidateSitemapCache();
      await q.writeAudit({actorId:ctx.user.id,actorEmail:ctx.user.email,action:input.id?"product.update":"product.create",entity:"product",entityId:row.id,after:{code:row.code}});
      return row;
    }),
  attachMedia: inventoryOperatorProcedure.input(z.object({id:z.uuid(),filename:z.string().min(1).max(200),contentType:z.enum(["image/jpeg","image/png","image/webp","video/mp4"]),dataBase64:z.string().min(1).max(11184812)}))
    .mutation(async ({ctx,input})=>{
      const row=await q.getProductById(input.id);
      if(!row) throw new TRPCError({code:"NOT_FOUND"});
      try{return await uploadImage({...input,folder:"produit-"+(row.stockCode??row.code)},ctx.user)}
      catch(e){if(e instanceof UploadError) throw new TRPCError({code:"BAD_REQUEST",message:e.message});throw e}
    }),
  me: inventoryProcedure.query(({ ctx }) => ({ user: ctx.user, role: ctx.inventoryRole })),
  settings: inventoryProcedure.query(() => q.getInventorySettings()),
  saveSettings: inventoryManagerProcedure
    .input(z.object({
      lotsEnabled: z.boolean(),
      serialsEnabled: z.boolean(),
      locationsEnabled: z.boolean(),
      enabledCodeTypes: z.array(z.enum(["qrCode", "dataMatrix", "code128"])).min(1).max(3),
    }))
    .mutation(({ ctx, input }) => q.saveInventorySettings({ ...input, updatedBy: ctx.user.id })),
  products: inventoryProcedure
    .input(z.object({ term: z.string().max(100).optional(), limit: z.number().int().min(1).max(100).default(50), offset: z.number().int().min(0).max(100000).default(0) }))
    .query(({ input }) => q.listInventoryProducts(input.term, input.limit, input.offset)),
  balances: inventoryProcedure
    .input(z.object({ term: z.string().max(100).optional(), limit: z.number().int().min(1).max(200).default(150),
      offset: z.number().int().min(0).max(2147483647).default(0) }))
    .query(({ input }) => q.listInventoryBalances(input.term, input.limit, input.offset)),
  summary: inventoryProcedure.query(() => q.getInventorySummary()),
  movements: inventoryProcedure.input(z.object({ limit: z.number().int().min(1).max(100).default(50) }))
    .query(({ input }) => q.listInventoryMovements(input.limit)),
  locations: inventoryProcedure.query(() => q.listInventoryLocations()),
  createLocation: inventoryManagerProcedure
    .input(z.object({ code: z.string().trim().min(1).max(60), name: z.string().trim().min(1).max(120) }))
    .mutation(async ({ ctx, input }) => {
      try { return await q.createInventoryLocation({ ...input, createdBy: ctx.user.id }); }
      catch (error) {
        if (error instanceof q.DuplicateInventoryLocationError) throw new TRPCError({ code: "CONFLICT", message: "Ce code d’emplacement existe déjà." });
        throw error;
      }
    }),
  setLocationActive: inventoryManagerProcedure.input(z.object({ id: z.uuid(), active: z.boolean() }))
    .mutation(async ({ input }) => {
      const row = await q.setInventoryLocationActive(input.id, input.active);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Emplacement introuvable." });
      return row;
    }),
  record: inventoryOperatorProcedure
    .input(z.object({
      operationId: z.uuid(),
      productId: z.uuid(),
      action: z.enum(["opening", "receipt", "production", "transfer", "issue", "adjustment_add", "adjustment_remove", "return"]),
      quantity: z.number().int().min(1).max(100000),
      lotCode: z.string().trim().max(100).refine((v) => !v.includes("|"), "Le caractère | n’est pas accepté dans un lot.").nullish(),
      serialCodes: z.array(z.string().trim().min(1).max(80).refine((v) => !v.includes("|"), "Le caractère | n’est pas accepté dans un numéro de série.")).max(500).optional(),
      fromLocationId: z.uuid().nullish(),
      toLocationId: z.uuid().nullish(),
      reference: z.string().trim().max(120).nullish(),
      note: z.string().trim().max(1000).nullish(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (input.action === "transfer" && (input.fromLocationId ?? null) === (input.toLocationId ?? null)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Choisissez deux emplacements distincts." });
      }
      const result = await q.applyInventoryOperation({ ...input, serialCodes: input.serialCodes ?? [] }, ctx.user.id);
      const message = typeof result.error === "string" ? result.error : null;
      if (message) {
        const messages: Record<string, string> = {
          QUANTITY_INVALID: "La quantité doit être supérieure à zéro.",
          ACTION_INVALID: "Type de mouvement invalide.",
          SERIAL_COUNT_MISMATCH: "Le nombre de numéros de série doit correspondre à la quantité.",
          SERIAL_DUPLICATE_IN_REQUEST: "Un numéro de série est répété dans cette saisie.",
          SERIAL_EMPTY: "Un numéro de série est vide.",
          SERIAL_NOT_FOUND: "Une pièce de cette série est introuvable dans le stock sélectionné.",
          STOCK_INSUFFICIENT: "La quantité disponible est insuffisante.",
          SERIAL_ALREADY_EXISTS: "Un de ces numéros de série existe déjà dans le stock.",
          REFERENCE_NOT_FOUND: "La référence ou l’emplacement est introuvable.",
        };
        throw new TRPCError({ code: "BAD_REQUEST", message: messages[message] ?? "Le mouvement n’a pas pu être enregistré." });
      }
      return result;
    }),
  // Création mobile : une photo et un nom suffisent. L'IA propose les champs,
  // l'opérateur confirme, le serveur valide et enregistre.
  suggestProduct: inventoryOperatorProcedure
    .input(z.object({ image: z.string().min(60).max(11184860), name: z.string().trim().min(2).max(160) }))
    .mutation(async ({ input }) => {
      const conf = await readIntegration("catalogue.openai");
      if (!conf.secret) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "AI_KEY_REQUIRED" });
      return suggestMobileProduct(input, conf.secret);
    }),
  createProductFromPhoto: inventoryOperatorProcedure
    .input(z.object({
      image: z.string().min(60).max(11184860),
      name: z.string().trim().min(2).max(160),
      suggestion: z.record(z.string(), z.unknown()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const fields = normalizeSuggestion(input.suggestion ?? {}, input.name);
      const code = "SEM-" + randomBytes(5).toString("hex").toUpperCase();
      const barcode = "SEM-" + randomBytes(6).toString("hex").toUpperCase();
      const product = {
        code,
        barcode,
        nsn: fields.nsn || null,
        partNumber: fields.partNumber || null,
        category: fields.category,
        platform: fields.platform || "Diğer Ürünler",
        nameTr: fields.nameTr,
        nameFr: fields.nameFr,
        nameEn: fields.nameEn,
        nameAr: fields.nameAr,
        nameRu: fields.nameRu,
        nameUk: fields.nameUk,
        specTr: fields.specTr || null,
        specFr: fields.specFr || null,
        specEn: fields.specEn || null,
        specAr: fields.specAr || null,
        specRu: fields.specRu || null,
        specUk: fields.specUk || null,
        active: true,
      };
      let row;
      try {
        row = await q.createProduct(product);
      } catch (error) {
        if (error instanceof q.DuplicateCodeError) {
          throw new TRPCError({ code: "CONFLICT", message: "Ce code existe déjà, réessayez." });
        }
        throw error;
      }
      const imageType = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(input.image)?.[1] ?? "image/jpeg";
      const imageExt = imageType === "image/png" ? "png" : imageType === "image/webp" ? "webp" : "jpg";
      try {
        const uploaded = await uploadImage({
          filename: "produit-" + code + "." + imageExt,
          contentType: imageType,
          dataBase64: input.image,
          folder: "produit-" + code,
          altFr: fields.nameFr,
          altTr: fields.nameTr,
          altEn: fields.nameEn,
          altAr: fields.nameAr,
          altRu: fields.nameRu,
          altUk: fields.nameUk,
        }, ctx.user);
        const updated = await q.updateProduct(row.id, { imageKey: uploaded.url });
        if (updated) row = updated;
      } catch (error) {
        if (error instanceof UploadError) {
          throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
        }
        throw error;
      }
      invalidateSitemapCache();
      await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "product.create", entity: "product", entityId: row.id, after: { code: row.code, source: "mobile-ai" } });
      return row;
    }),
  access: inventoryManagerProcedure.query(() => q.listInventoryAccess()),
  grantAccess: inventoryManagerProcedure.input(z.object({ email: z.email(), role: z.enum(["viewer", "operator", "manager"]) }))
    .mutation(async ({ ctx, input }) => {
      try { return await q.grantInventoryAccess({ ...input, grantedBy: ctx.user.id }); }
      catch (error) {
        if (error instanceof q.InventoryUserNotFoundError) throw new TRPCError({ code: "NOT_FOUND", message: "Ce compte doit d’abord être créé sur le site." });
        throw error;
      }
    }),
  revokeAccess: inventoryManagerProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ input }) => ({ removed: await q.revokeInventoryAccess(input.id) })),
});

// ── Demandes de devis ───────────────────────────────────────────────────────
startQuoteMailWorker();
startProspectionWorker();
startLoginRetentionWorker();
startDistributorExpiryWorker();
const quoteInput = z.object({
  /** Identifiant d'envoi du formulaire : un double clic ne crée qu'une demande. */
  submissionId: z.uuid().optional(),
  contactReceipt: z.boolean().optional(),
  fullName: z.string().trim().min(2, "Indiquez votre nom.").max(160),
  company: z.string().max(160).nullish(),
  email: z.email("Adresse e-mail invalide.").max(254),
  phone: z.string().max(60).nullish(),
  country: z.string().max(80).nullish(),
  productCode: z.string().max(40).nullish(),
  quantity: z.string().max(40).nullish(),
  message: z.string().trim().max(4000).default(""),
  locale: z.enum(["fr", "en", "ar", "tr", "ru", "uk"]).default("fr"),
  /** Lignes de la sélection (catalogue → liste), pour une demande en lot. */
  items: z
    .array(z.object({ productCode: z.string().trim().min(1).max(80), quantity: z.number().int().min(1).max(9999) }))
    .max(50)
    .optional(),
}).refine(input => !!input.items?.length || input.message.length >= 10, {
  path: ["message"], message: "Décrivez votre besoin en quelques mots.",
});

const quotationLineInput = z.object({
  id: z.uuid(),
  amount: z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/, "Saisissez un prix positif avec deux décimales au maximum."),
  currency: z.enum(["EUR", "TRY", "USD", "GBP"]).default("EUR"),
  validUntil: z.iso.date(),
  note: z.string().trim().max(1500).optional(),
});

async function deliverQuotation(input: z.infer<typeof quotationLineInput>, adminId: string) {
  const row = await q.getQuoteById(input.id);
  if (!row) return { id: input.id, sent: false, detail: "Demande introuvable." };
  const requestedParts = await q.getQuoteRequestedParts(row.id);
  if (requestedParts && requestedParts.length > 1) {
    return { id: input.id, sent: false, detail: "Cette demande contient plusieurs références. Établissez une offre multi-lignes dans Commandes clients avant de l’envoyer." };
  }
  if (!row.productCode?.trim()) return { id: input.id, sent: false, detail: "La demande ne contient pas de référence produit." };
  if (Number(input.amount) <= 0) return { id: input.id, sent: false, detail: "Le prix doit être supérieur à zéro." };
  if (input.validUntil < new Date().toISOString().slice(0, 10)) return { id: input.id, sent: false, detail: "La date de validité est déjà passée." };
  const published = await q.saveQuoteResponse({ id: row.id, amount: input.amount, currency: input.currency,
    validUntil: input.validUntil, note: input.note });
  if (!published) throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
  const result = await sendCustomerQuotation({ to: row.email, customerName: row.fullName, productCode: row.productCode,
    quantity: row.quantity, reference: row.id, unitPrice: input.amount, currency: input.currency,
    validUntil: input.validUntil, adminNote: input.note, locale: row.locale })
    .catch(() => ({sent:false as const, detail:"Notification e-mail indisponible."}));
  if (result.sent && result.id && published.quotationSentAt)
    await q.markQuotationEmail(row.id, published.quotationSentAt, result.id);
  await q.writeAudit({ actorId: adminId, action: "quote.send", entity: "quote", entityId: row.id,
    after: { amount: input.amount, currency: input.currency, validUntil: input.validUntil, emailSent: result.sent } });
  const customerId = await q.findUserIdByEmail(row.email);
  if (customerId) {
    try {
      await sendPushToUser(customerId, {
        ...quotationReadyPushContent({ productCode: row.productCode, quoteId: row.id, locale: row.locale }),
      });
    } catch (error) {
      console.error("[push] quote notification failed", error instanceof Error ? error.message : "unknown");
    }
  }
  return { id: input.id, published: true, sent: result.sent, detail: result.sent ? null : result.detail };
}

/**
 * Recherche du sélecteur de tarif (#160) : des fiches de catalogue, jamais des
 * tarifs. `list` ne rend que les produits déjà tarifés ; une pièce jamais
 * tarifée n'y figure pas et ne peut donc pas recevoir de prix.
 *
 * La recherche est littérale (code, code stock, NSN, P/N, désignation) et le
 * résultat est borné côté serveur : 8 lignes, la taille du sélecteur.
 */
const priceSearchRouter = router({
  search: adminProcedure
    .input(z.object({ term: z.string().trim().max(80).optional() }).optional())
    .query(({ input }) => q.searchPriceProducts(input?.term ?? "")),
});

const commercialPricesRouter = router({
  candidates: adminProcedure.input(z.object({ term: z.string().trim().min(1).max(80) }))
    .query(({ input }) => q.priceCandidates(input.term)),
  list: adminProcedure.input(z.object({ term: z.string().max(100).optional() }).optional())
    .query(({ input }) => q.listProductPriceHistory(input?.term)),
  create: adminProcedure.input(z.object({
    productCode: z.string().trim().min(1).max(80),
    productId: z.uuid().optional(),
    amount: z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/),
    currency: z.enum(["EUR", "TRY", "USD", "GBP"]),
    validFrom: z.iso.date(), validUntil: z.iso.date().nullish(), note: z.string().trim().max(1000).nullish(),
    /** Prix affiché dans le catalogue public. Faux par défaut. */
    publicVisible: z.boolean().optional(),
    /** Prix échantillon/numune (quantité 1 sous le minimum), optionnel. */
    sampleAmount: z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/).nullish(),
    /** Quantité minimale propre à cette ligne de prix (#186), optionnelle. */
    minQty: z.number().int().min(1).max(1_000_000).nullish(),
  }).refine((v) => !v.validUntil || v.validUntil >= v.validFrom, { message: "La fin de validité doit être postérieure au début." }))
    .mutation(async ({ ctx, input }) => {
      if (Number(input.amount) <= 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Le prix doit être supérieur à zéro." });
      if (input.sampleAmount != null && Number(input.sampleAmount) <= 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Le prix échantillon doit être supérieur à zéro." });
      try {
        const row = await q.createProductPrice({ ...input, createdBy: ctx.user.id });
        if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Référence catalogue introuvable." });
        await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "price.create", entity: "product_price", entityId: row.id,
          after: { productCode: row.productCode, amount: input.amount, currency: input.currency, validFrom: input.validFrom, validUntil: input.validUntil,
            publicVisible: input.publicVisible ?? false, sampleAmount: input.sampleAmount ?? null, minQty: input.minQty ?? null } });
        return row;
      } catch (error) {
        if (error instanceof q.ProductPriceOverlapError || error instanceof q.ProductPriceReferenceError)
          throw new TRPCError({ code: "CONFLICT", message: error.message });
        throw error;
      }
    }),
  /** Correction d'une ligne de prix et publication explicite (#186). Admin uniquement ; la période et la devise restent immuables. */
  update: adminProcedure.input(z.object({
    id: z.string().uuid(),
    amount: z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/).optional(),
    note: z.string().trim().max(1000).nullable().optional(),
    publicVisible: z.boolean().optional(),
    sampleAmount: z.string().trim().regex(/^\d{1,12}(?:\.\d{1,2})?$/).nullable().optional(),
    minQty: z.number().int().min(1).max(1_000_000).nullable().optional(),
  }))
    .mutation(async ({ ctx, input }) => {
      if (input.amount !== undefined && Number(input.amount) <= 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Le prix doit être supérieur à zéro." });
      if (input.sampleAmount != null && Number(input.sampleAmount) <= 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Le prix échantillon doit être supérieur à zéro." });
      const { id, ...patch } = input;
      const row = await q.updateProductPrice(id, patch);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Ligne de prix introuvable." });
      await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "price.update", entity: "product_price", entityId: row.id,
        after: { productCode: row.productCode, ...patch } });
      return row;
    }),
  /** Export XLSX de la liste interne des tarifs (#186), filtrée par la recherche. */
  exportXlsx: adminProcedure
    .input(z.object({ term: z.string().max(100).optional() }).optional())
    .mutation(async ({ ctx, input }) => {
      const rows = await q.listProductPriceHistory(input?.term, 5000);
      const generatedAt = new Date().toISOString();
      const buffer = buildPriceListXlsx(rows);
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: "price.export",
        entity: "product_price",
        after: { term: input?.term ?? null, rows: rows.length },
      });
      return {
        filename: priceListFilename(generatedAt),
        base64: buffer.toString("base64"),
        rows: rows.length,
        internal: true as const,
      };
    }),
});

const quotesRouter = router({
  /** Public: stores the request, then really tries to e-mail the sales desk. */
  submit: publicProcedure.input(quoteInput).mutation(async ({ ctx, input }) => {
    const recent = await q.recentQuoteCount(input.email, 10);
    const tooMany = () => new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Trop de demandes envoyées récemment depuis cette adresse. Réessayez dans quelques minutes.",
    });
    if (recent >= 3 && !input.submissionId) throw tooMany();

    const items = input.items ?? [];
    const parts = items.length ? await q.catalogueQuoteParts(items, input.locale) : [];
    if (parts.length !== items.length) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Sélection indisponible. Vérifiez les références du catalogue." });
    }
    const only = parts.length === 1 ? parts[0] : undefined;
    const request = parts.length ? {
      ...input,
      productCode: only?.code ?? null,
      quantity: only ? String(only.quantity) : null,
      message: [input.message, ...parts.map(p => `${p.code} x ${p.quantity} — ${p.name}` + (p.minOrderQty && p.quantity < p.minOrderQty ? ` (échantillon/numune — minimum ${p.minOrderQty})` : ""))].filter(Boolean).join("\n"),
    } : input;
    const receiptOnly = !parts.length && input.contactReceipt === true;
    // The third accepted request can be retried even after reaching the quota.
    const row = recent >= 3
      ? await q.replayQuote(request, parts, receiptOnly)
      : ctx.user?.email && ctx.user.email.toLowerCase() === input.email.toLowerCase()
        ? await q.createQuote(request, parts, receiptOnly, ctx.user.id)
        : await q.createQuote(request, parts, receiptOnly);
    if (!row) throw tooMany();
    const reference = `DEV-${(row.createdAt ?? new Date()).getUTCFullYear()}-${row.id.slice(0, 6).toUpperCase()}`;
    if (row.duplicate) {
      // Double clic ou rejeu : la demande existe déjà, ne pas renvoyer d'e-mail.
      return { id: row.id, reference, emailSent: row.emailSent ?? false, emailReason: null, emailDetail: null };
    }
    if (parts.length || receiptOnly) kickQuoteMail(row.id);

    const outcome = await sendQuoteNotification({ ...request, reference })
      .catch(() => ({sent:false as const, reason:"provider_error" as const, detail:"Notification interne indisponible."}));
    await q.markQuoteEmail(row.id, outcome.sent, outcome.sent ? null : outcome.detail)
      .catch(() => console.warn("quote.office.status_failed"));
    try {
      await sendPushToAdmins({ title: "Yeni teklif talebi", body: "Yeni talebi Semel Stock uygulamasında inceleyin.", data: { kind: "new_quote", quoteId: row.id } });
    } catch (error) {
      console.error("[push] quote alert failed", error instanceof Error ? error.message : "unknown");
    }

    return {
      id: row.id,
      reference,
      emailSent: outcome.sent,
      // The UI must be able to say the truth: stored, but not mailed.
      emailReason: outcome.sent ? null : outcome.reason,
      emailDetail: null, // Provider diagnostics stay in the internal record.
    };
  }),

  /** Download only the buyer's first successfully mailed PDF. */
  initialProforma: protectedProcedure.input(z.object({ quoteId:z.uuid() }))
    .query(async ({ctx,input}) => {
      const file = await q.accountQuotePdf(ctx.user.id,input.quoteId);
      if (!file) throw new TRPCError({code:"NOT_FOUND"});
      return file;
    }),

  mineByEmail: protectedProcedure
    .input(z.object({ email: z.email() }))
    .query(async ({ ctx, input }) => {
      // On ne renvoie que les demandes de l'adresse du compte connecté : une
      // adresse fournie par le client ne peut pas servir à lire celles d'autrui.
      if (!ctx.user.email || ctx.user.email.toLowerCase() !== input.email.toLowerCase()) {
        return [];
      }
      const rows = await q.listAccountQuotes(ctx.user.id);
      return rows.map((r) => ({
        id: r.id,
        reference: `DEV-${new Date(r.createdAt).getFullYear()}-${r.id.slice(0, 6).toUpperCase()}`,
        createdAt: r.createdAt,
        productCode: r.productCode,
        quantity: r.quantity,
        items: r.items?.length
          ? r.items.map(({code, name, quantity}) => ({productCode: code, name, quantity}))
          : r.productCode ? [{productCode: r.productCode, name: null, quantity: r.quantity}] : [],
        status: r.status,
        initialProforma: r.initialProforma ?? null,
        quotationUnitPrice: r.quotationSentAt ? r.quotationUnitPrice : null,
        quotationCurrency: r.quotationSentAt ? r.quotationCurrency : null,
        quotationValidUntil: r.quotationSentAt ? r.quotationValidUntil : null,
        quotationSentAt: r.quotationSentAt,
        quotationNote: r.quotationSentAt ? r.quotationAdminNote : null,
        expired: !!r.quotationSentAt && !!r.quotationValidUntil && r.quotationValidUntil < new Date().toISOString().slice(0, 10),
      }));
    }),

  /** Public: lets the contact page state whether mail delivery is wired.
   *  L'adresse de réception configurée est un réglage admin : elle n'est
   *  exposée qu'aux administrateurs, jamais aux visiteurs anonymes. */
  deliveryStatus: publicProcedure.query(async ({ ctx }) => {
    const status = await emailDeliveryStatus();
    return {
      configured: status.configured,
      recipient: ctx.user?.role === "admin" ? status.recipient : null,
      enabled: status.notifyQuotes,
    };
  }),

  adminList: adminProcedure
    .input(
      z
        .object({
          status: z.enum(["new", "read", "quoted", "closed"]).optional(),
          term: z.string().max(80).optional(),
        })
        .optional(),
    )
    .query(({ input }) => q.listQuotesFiltered({ status: input?.status, term: input?.term })),

  setStatus: adminProcedure
    .input(z.object({ id: z.uuid(), status: z.enum(["new", "read", "quoted", "closed"]) }))
    .mutation(async ({ input }) => {
      const row = await q.setQuoteStatus(input.id, input.status);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Demande introuvable." });
      return row;
    }),

  reply: adminProcedure.input(z.object({id:z.uuid(), message:z.string().trim().min(1).max(4000),
    pdf:z.string().max(2800000).refine(validPdf).optional()}).strict()).mutation(async ({input,ctx})=>{
      const row = await q.getQuoteById(input.id);
      if (!row) throw new TRPCError({code:"NOT_FOUND"});
      const ref = "DEV-"+new Date(row.createdAt).getFullYear()+"-"+row.id.slice(0,6).toUpperCase();
      const result = await sendDeskReply(row.email,input.message,ref,input.pdf);
      await q.writeAudit({actorId:ctx.user.id,action:input.pdf?"quote.proforma":"quote.reply",entity:"quote",entityId:row.id,
        after:{accepted:result.sent,messageId:result.sent?result.id:null}}).catch(()=>console.warn("quote.reply audit failed"));
      return result;
    }),
  sendQuotation: adminProcedure.input(quotationLineInput).mutation(({ ctx, input }) => deliverQuotation(input, ctx.user.id)),

  sendQuotationBatch: adminProcedure.input(z.object({ items: z.array(quotationLineInput).min(1).max(50) }))
    .mutation(async ({ ctx, input }) => {
      const results = [];
      for (const item of input.items) results.push(await deliverQuotation(item, ctx.user.id));
      return { sent: results.filter((r) => r.sent).length, failed: results.filter((r) => !r.sent).length, results };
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
      emailDetail: null, // Provider diagnostics stay in the internal record.
    };
  }),

  deliveryStatus: publicProcedure.query(async ({ ctx }) => {
    const status = await emailDeliveryStatus();
    return {
      configured: status.configured,
      recipient: ctx.user?.role === "admin" ? status.recipient : null,
      enabled: status.notifyReturns,
    };
  }),
});

// ── Commandes client ────────────────────────────────────────────────────────
const ordersRouter = router({
  mine: protectedProcedure.query(({ ctx }) => q.listOrdersByUser(ctx.user.id)),

  minePaged: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1).optional(),
        pageSize: z.number().int().min(1).max(50).optional(),
        status: z.string().max(40).optional(),
        term: z.string().max(80).optional(),
      }).optional(),
    )
    .query(({ ctx, input }) => q.listOrdersByUserPaged(ctx.user.id, input ?? {})),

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
      const order = await q.createOrder({ userId: ctx.user.id, ...input });
        let email: { sent: boolean; detail: string | null } = { sent: false, detail: null };
        try {
          const outcome = await sendNewOrderNotification({
            reference: order.reference,
            customerName: ctx.user.name,
            customerEmail: ctx.user.email,
            locale: ctx.user.locale,
            note: input.customerNote ?? null,
          });
          email = { sent: outcome.sent, detail: outcome.sent ? null : outcome.detail };
        } catch (e) {
          email = { sent: false, detail: e instanceof Error ? e.message : "Échec de notification." };
        }
        let whatsapp: { sent: boolean; detail: string | null } = { sent: false, detail: null };
        try {
          const outcome = await sendAdminNewOrderWhatsApp({ reference: order.reference, customerName: ctx.user.name ?? ctx.user.email });
          whatsapp = { sent: outcome.sent, detail: outcome.sent ? null : outcome.detail };
        } catch (e) {
          whatsapp = { sent: false, detail: e instanceof Error ? e.message : "Échec de notification WhatsApp." };
        }
        let push = { sent: 0, failed: 0, detail: null as string | null };
        try {
          const results = await Promise.all([
            sendPushToAdmins({ title: "Yeni sipariş", body: "Yeni siparişi Semel Stock uygulamasında inceleyin.", data: { kind: "new_order", reference: order.reference } }),
            sendPushToUser(ctx.user.id, orderPushContent({ reference: order.reference, locale: ctx.user.locale })),
          ]);
          push = { sent: results.reduce((sum, item) => sum + item.sent, 0), failed: results.reduce((sum, item) => sum + item.failed, 0), detail: results.find((item) => item.detail)?.detail ?? null };
        } catch (error) {
          push = { sent: 0, failed: 0, detail: error instanceof Error ? error.message : "Échec de notification push." };
        }
        return { ...order, notificationEmail: email, notificationWhatsApp: whatsapp, notificationPush: push };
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
  loginSecurityAudit: loginSecurityAuditRouter,
  releaseControl: adminProcedure.query(async ({ ctx }) => {
    const [maintenance, decisions, pending, candidates] = await Promise.all([
      readMaintenance(),
      listDecisions(50),
      activeDecision(),
      listReleaseCandidates(process.env.COMMIT_SHA ?? null),
    ]);
    const completed = pending && await readDispatchResult(pending);
    if (pending && completed)
      await finishDecision({id:pending.id,status:completed,detail:pending.detail});
    const active = completed ? null : pending;
    return {
      maintenance,
      decisions: completed ? await listDecisions(50) : decisions,
      dispatchEnabled: dispatchConfigured(),
      installed: {
        version: process.env.APP_VERSION ?? null,
        commit: process.env.COMMIT_SHA ?? null,
      },
      active: active
        ? { id: active.id, action: active.action, tag: active.tag, status: active.status, createdAt: active.createdAt }
        : null,
      candidates: candidates.candidates,
      main: candidates.main,
      canManage: isSuperAdmin(ctx.user.id),
    };
  }),
  setMaintenance: superAdminProcedure
    .input(z.object({
      active: z.boolean(),
      message: z.string().max(300).optional(),
      until: z.string().datetime().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const result = await setMaintenance({
        active: input.active,
        message: input.message ?? null,
        until: input.until ? new Date(input.until) : null,
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
      });
      clearMaintenanceCache();
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: input.active ? "release.maintenance_on" : "release.maintenance_off",
        entity: "production_release_control",
        entityId: "1",
        after: { active: result.active, message: result.message, until: result.until },
      });
      return result;
    }),
  requestReleaseAction: superAdminProcedure
    .input(z.object({
      action: z.enum(["deploy", "rollback"]),
      tag: z.string().max(80),
      confirmTag: z.string().max(80),
      expectedCommit: z.string().regex(/^[0-9a-f]{40}$/).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (input.action !== "deploy" || !input.expectedCommit || input.tag !== input.confirmTag)
        throw new TRPCError({ code: "PRECONDITION_FAILED", message:"RELEASE_CONFIRMATION_MISMATCH" });
      const target = {tag:input.tag,commit:input.expectedCommit};
      await verifyReleaseSelection(target);
      const result = await requestReleaseAction({
        action: input.action,
        tag: input.tag,
        confirmTag: input.confirmTag,
        expectedCommit: input.expectedCommit,
        deployedCommit: process.env.COMMIT_SHA ?? null,
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
      });
      const sent = await dispatchRelease(target);
      await finishDecision({ id:result.decision.id,...sent });
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: `release.${input.action}_requested`,
        entity: "production_release_decisions",
        entityId: result.decision.id,
        after: { tag: result.candidate.tag, commit: result.candidate.commit, status: sent.status, detail: sent.detail },
      });
      return {
        decision: {
          id: result.decision.id,
          action: result.decision.action,
          tag: result.decision.tag,
          commitSha: result.decision.commitSha,
          status: sent.status,
          createdAt: result.decision.createdAt,
        },
        candidate: result.candidate,
      };
    }),
  finishReleaseDecision: superAdminProcedure
    .input(z.object({
      id: z.uuid(),
      status: z.enum(["failed", "rejected"]),
      detail: z.string().max(500).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const row = await finishDecision({ id: input.id, status: input.status, detail: input.detail ?? null, manual:true });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "RELEASE_DECISION_NOT_FOUND" });
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: "release.decision_finished",
        entity: "production_release_decisions",
        entityId: input.id,
        after: { status: input.status },
      });
      return { id: row.id, status: row.status };
    }),
  releaseStatus: adminProcedure.query(() => getLatestRelease()),
  mainRevision: adminProcedure.query(() => getMainRevision()),

  orders: adminProcedure
    .input(
      z
        .object({
          status: z.enum(q.ORDER_STATUSES).optional(),
          term: z.string().max(80).optional(),
          page: z.number().int().min(1).optional(),
          pageSize: z.number().int().min(1).max(100).optional(),
        })
        .optional(),
    )
    .query(({ input }) => q.listAllOrdersPaged(input ?? {})),

  orderById: adminProcedure.input(z.object({ id: z.uuid() })).query(async ({ input }) => {
    const order = await q.getOrderById(input.id);
    if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Commande introuvable." });
    return order;
  }),

  prepareOrderPhotoUpload: adminProcedure.input(z.object({ orderId: z.uuid(), fileName: z.string().trim().min(1).max(120), privatePhoto: z.boolean().optional() }))
    .mutation(async ({ ctx, input }) => {
      const order = await q.getOrderById(input.orderId);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Commande introuvable." });
      const suffix = randomBytes(18).toString("hex");
      const storageKey = `orders/${input.orderId}/${suffix}.jpg`;
      if (input.privatePhoto) return { storageKey, privatePhoto: true, uploadUrl: null };
      try {
        const upload = await storagePutUrl(storageKey, "image/jpeg", { ownerId: ctx.user.id });
        return { storageKey, uploadUrl: upload.uploadUrl };
      } catch (error) {
        if (error instanceof StorageError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: error.message });
        throw error;
      }
    }),

  commitOrderPhoto: adminProcedure.input(z.object({ orderId: z.uuid(), storageKey: z.string().min(1).max(500), photoBase64: z.string().min(1).max(11184812).base64().optional(), fileName: z.string().trim().min(1).max(120), title: z.string().trim().min(1).max(160), locale: z.enum(["fr", "en", "tr", "ar", "ru", "uk"]).default("tr") }))
    .mutation(async ({ ctx, input }) => {
      if (!input.storageKey.startsWith(`orders/${input.orderId}/`)) throw new TRPCError({ code: "FORBIDDEN", message: "Fichier hors de cette commande." });
      try {
        const jpeg = input.photoBase64 ? decodeShipmentPhoto(input.photoBase64) : undefined;
        if (jpeg === null) throw new TRPCError({ code: "BAD_REQUEST", message: "JPEG invalide ou trop volumineux." });
        const file = jpeg ? { contentType: "image/jpeg", size: jpeg.length }
          : await storageCommit(input.storageKey, { ownerId: ctx.user.id, name: input.fileName });
        if (!file.contentType?.startsWith("image/") || file.size > 8 * 1024 * 1024) {
          await storageDeleteOwned(ctx.user.id, input.storageKey);
          throw new TRPCError({ code: "BAD_REQUEST", message: "La photo doit être une image de 8 Mo maximum." });
        }
        const document = await q.createOrderPhoto({ orderId: input.orderId, title: input.title, fileName: input.fileName,
          storageKey: input.storageKey, jpeg, size: file.size, contentType: file.contentType, locale: input.locale, uploadedBy: ctx.user.id });
        if (!document) throw new TRPCError({ code: "NOT_FOUND", message: "Commande introuvable." });
        await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "order.photo", entity: "order", entityId: input.orderId, after: { fileName: input.fileName } });
        const customer = await q.getOrderCustomerEmail(input.orderId);
        const path = document.url;
        const preferences = customer ? await q.getNotificationPreferences(customer.id) : null;
        // Le détail dit la vérité au moment de l'envoi : null = parti, sinon
        // la raison exacte (clé absente, adresse refusée…). Le type l'admet.
        let email: { sent: boolean; detail: string | null } = { sent: false, detail: "Le client a désactivé les e-mails." };
        let whatsapp: { sent: boolean; detail: string | null } = { sent: false, detail: "WhatsApp non activé par le client." };
        if (customer && preferences?.emailEnabled) {
          const result = await sendOrderPhotoNotification({ to: customer.email, customerName: customer.name, reference: document.orderReference, orderId: document.orderId, locale: customer.locale || input.locale });
          email = { sent: result.sent, detail: result.sent ? null : ("detail" in result ? result.detail ?? "Échec e-mail." : "Échec e-mail.") };
        }
        if (customer && preferences?.whatsappEnabled && preferences.whatsappPhone) {
          const result = await sendCustomerPhotoWhatsApp({ to: preferences.whatsappPhone, reference: document.orderReference, jpeg, locale: customer.locale || input.locale });
          whatsapp = { sent: result.sent, detail: result.sent ? null : ("detail" in result ? result.detail : "Échec WhatsApp.") };
        }
        if (customer) {
          try {
            await sendPushToUser(customer.id, {
              ...orderPhotoPushContent({ reference: document.orderReference, title: input.title, locale: customer.locale }),
            });
          } catch (error) {
            console.error("[push] order photo notification failed", error instanceof Error ? error.message : "unknown");
          }
        }
        return { ...document, url: path, notificationEmail: email, notificationWhatsApp: whatsapp };
      } catch (error) {
        if (error instanceof StorageError) throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
        throw error;
      }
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
        if (e instanceof q.OrderStatusTransitionError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: e.message });
        throw e;
      }

      // Notify the customer — and report honestly whether it went out.
      let email: { sent: boolean; detail: string | null } = { sent: false, detail: null };
      let whatsapp: { sent: boolean; detail: string | null } = { sent: false, detail: null };
      if (input.notify) {
        const customer = await q.getOrderCustomerEmail(input.orderId);
        if (customer) {
          const preferences = await q.getNotificationPreferences(customer.id);
          const outcome = preferences.emailEnabled ? await sendOrderStatusEmail({
            to: customer.email,
            customerName: customer.name,
            reference: updated.reference,
            // Le code du statut part tel quel : le service e-mail le traduit
            // dans la langue du client au lieu de lui écrire « shipped ».
            status: input.status,
            locale: customer.locale,
            note: input.note ?? null,
          }) : { sent: false, detail: "Le client a désactivé les e-mails." };
          email = { sent: outcome.sent, detail: outcome.sent ? null : outcome.detail };
          if (preferences.whatsappEnabled && preferences.whatsappPhone) {
            const result = await sendCustomerStatusWhatsApp({ to: preferences.whatsappPhone, reference: updated.reference, status: input.status, locale: customer.locale });
            whatsapp = { sent: result.sent, detail: result.sent ? null : result.detail };
          } else whatsapp.detail = "WhatsApp non activé par le client.";
        }
      }
      let push = { sent: 0, failed: 0, detail: null as string | null };
      if (input.notify) {
        try {
          const customer = await q.getOrderCustomerEmail(input.orderId);
          if (customer) {
            const outcome = await sendPushToUser(customer.id, orderPushContent({ reference: updated.reference, status: input.status, locale: customer.locale }));
            push = { sent: outcome.sent, failed: outcome.failed, detail: outcome.detail };
          }
        } catch (error) {
          push.detail = error instanceof Error ? error.message : "Échec de notification push.";
        }
      }
      return { order: updated, email, whatsapp, push };
    }),

  stats: adminProcedure.query(async () => ({
    quotes: await q.quoteStats(),
    orders: await q.orderStats(),
  })),

  /**
   * Aperçu des e-mails sortants dans les cinq langues. Sert au contrôle
   * demandé : on voit, sans envoyer, ce que reçoit un client russe, arabe,
   * anglais, turc ou français.
   */
  emailPreview: adminProcedure.query(async () => {
    const { buildEmailPreview } = await import("./services/email-preview");
    return buildEmailPreview();
  }),

  // ── Parité : avis, virements, newsletter ──
  reviews: adminProcedure
    .input(z.object({ status: z.enum(["new", "published", "hidden"]).optional(), term: z.string().max(80).optional() }).optional())
    .query(({ input }) => q.listReviewsFiltered({ status: input?.status, term: input?.term })),

  setReviewStatus: adminProcedure
    .input(z.object({ id: z.uuid(), status: z.enum(["published", "hidden"]) }))
    .mutation(async ({ input }) => {
      const row = await q.setReviewStatus(input.id, input.status);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Avis introuvable." });
      return row;
    }),

  transfers: adminProcedure
    .input(z.object({ status: z.enum(["new", "read", "confirmed"]).optional(), term: z.string().max(80).optional() }).optional())
    .query(({ input }) => q.listTransfersFiltered({ status: input?.status, term: input?.term })),

  setTransferStatus: adminProcedure
    .input(z.object({ id: z.uuid(), status: z.enum(["new", "read", "confirmed"]) }))
    .mutation(async ({ input }) => {
      const row = await q.setTransferStatus(input.id, input.status);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Notification introuvable." });
      return row;
    }),

  newsletter: adminProcedure
    .input(z.object({ term: z.string().max(80).optional() }).optional())
    .query(({ input }) => q.listNewsletterFiltered(input?.term)),

  // ── Utilisateurs & rôles (ADM-02) ──
  users: adminProcedure.query(() => q.listUsersAdmin()),

  privileges: adminProcedure.query(({ctx}) => ({superAdmin:isSuperAdmin(ctx.user.id)})),
  setUserRole: superAdminProcedure
    .input(z.object({ id: z.uuid(), role: z.enum(["user", "admin"]) }))
    .mutation(async ({ ctx, input }) => {
      if (isSuperAdmin(input.id)) throw new TRPCError({code:"FORBIDDEN"});
      if (input.role === "user") {
        const n = await q.countAdmins();
        // Empêcher de se retirer soi-même le dernier admin.
        const [target] = await db.select().from(users).where(eq(users.id, input.id)).limit(1);
        if (target?.role === "admin" && n <= 1) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Impossible de retirer le dernier administrateur." });
        }
      }
      const row = await q.setUserRole(input.id, input.role);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
      await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "user.role", entity: "user", entityId: input.id, after: { role: input.role } });
      // The connection metadata belongs to the administrator who performed the
      // change, not to the account whose role was changed. The regular audit
      // record above retains the target entity id.
      await journalActivity({ event: "roleChanged", userId: ctx.user.id, email: ctx.user.email, ip: activityIp(ctx), userAgent: activityUserAgent(ctx), method: "session_cookie" });
      return row;
    }),

  resetUserPassword: superAdminProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(async ({ ctx, input }) => {
      const token = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const [row] = await db.select().from(users).where(eq(users.id, input.id)).limit(1);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Utilisateur introuvable." });
      await q.createPasswordReset(row.id, tokenHash, new Date(Date.now() + 24 * 3600_000));
      await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "user.resetLink", entity: "user", entityId: input.id });
      return { resetToken: token, email: row.email };
    }),

  // ── Tableau de bord de pilotage (ADM-07) ──
  analytics: adminProcedure.query(() => q.getAdminAnalytics()),

  // ── Journal d'audit (ADM-08) ──
  audit: adminProcedure.query(() => q.listAudit()),
});

const newsletterRouter = router({
  subscribe: publicProcedure
    .input(
      z.object({
        email: z.email("Adresse e-mail invalide."),
        locale: z.enum(["tr", "fr", "en", "ar", "ru", "uk"]).default("tr"),
      }),
    )
    .mutation(({ input }) => q.subscribeNewsletter(input.email, input.locale)),
});

const integrationsRouter = router({
  localMailDraftStatus: adminProcedure.query(() => ({ configured: !!deploymentModel() })),
  cloudMailDraftStatus: adminProcedure.query(async () => {
    try {
      const state = await cloudDraftSettingsStatus();
      return { openrouter: state.openrouter.enabled, groq: state.groq.enabled, cloudflare: state.cloudflare.enabled, ibm: state.ibm.enabled };
    } catch {
      return { openrouter: false, groq: false, cloudflare: false, ibm: false };
    }
  }),
  cloudMailProviderSettings: adminProcedure.query(async ({ ctx }) => {
    try {
      return { canManage: isSuperAdmin(ctx.user.id), providers: await cloudDraftSettingsStatus() };
    } catch {
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Configuration indisponible." });
    }
  }),
  updateCloudMailProvider: superAdminProcedure.input(updateCloudDraftSettingsInput).mutation(async ({ ctx, input }) => {
    try {
      return await updateCloudDraftSettings(input, ctx.user.id);
    } catch (error) {
      if (error instanceof CloudDraftConfigurationError) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Clé dédiée valide requise." });
      }
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Impossible d’enregistrer cette configuration." });
    }
  }),
  mailDraftPreferences: adminProcedure.query(async ({ ctx }) => {
    try {
      return { canManage: isSuperAdmin(ctx.user.id), preferences: await readMailDraftPreferences() };
    } catch {
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Consignes de rédaction indisponibles." });
    }
  }),
  saveMailDraftPreferences: superAdminProcedure.input(mailDraftPreferencesInput).mutation(async ({ ctx, input }) => {
    try {
      return await saveMailDraftPreferences(input, ctx.user.id);
    } catch {
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Impossible d’enregistrer les consignes de rédaction." });
    }
  }),
  cloudMailDraft: adminProcedure.input(cloudMailDraftInput).mutation(async ({ input }) => {
    try {
      const route = await activeCloudDraftRoute(input.provider);
      if (!route) throw new CloudDraftError("disabled");
      const preferences = await readMailDraftPreferences().catch(() => defaultMailDraftPreferences);
      return await generateCloudMailDraft(input, undefined, undefined, undefined, route.key, preferences, route.routing);
    } catch (error) {
      if (error instanceof CloudDraftError && error.code === "disabled") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Ce fournisseur n’est pas configuré." });
      }
      if (error instanceof CloudDraftError && error.code === "free_plan_unverified") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Impossible de confirmer un usage IBM Lite sur ce projet." });
      }
      if (error instanceof CloudDraftError && (error.code === "busy" || error.code === "rate_limited")) {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Le quota est atteint ou une rédaction est déjà en cours." });
      }
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Le fournisseur de brouillons est indisponible." });
    }
  }),
  localMailDraft: adminProcedure.input(localMailDraftInput).mutation(async ({ input }) => {
    try {
      if (!deploymentModel()) throw new LocalMailDraftError("disabled");
      const preferences = await readMailDraftPreferences().catch(() => defaultMailDraftPreferences);
      return await generateLocalMailDraft(input, preferences);
    } catch (error) {
      if (error instanceof LocalMailDraftError && error.code === "disabled") {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Le moteur de brouillons local n’est pas configuré." });
      }
      if (error instanceof LocalMailDraftError && error.code === "busy") {
        throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Un brouillon est déjà en cours de génération." });
      }
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Le moteur de brouillons local est indisponible." });
    }
  }),
  productionBackupStatus: adminProcedure.query(({ ctx }) => productionBackupStatus(isSuperAdmin(ctx.user.id))),
  setProductionBackupEnabled: superAdminProcedure.input(z.object({ enabled: z.boolean() }))
    .mutation(({ input }) => setProductionBackupEnabled(input.enabled)),
  status: adminProcedure.query(() => listIntegrationStatuses()),
  save: superAdminProcedure.input(z.object({
    provider: z.enum(["resend", "whatsapp", "firebase", "efatura"]),
    secret: z.string().max(8000).optional(),
    clearSecret: z.boolean().optional(),
    settings: z.record(z.string().max(80), z.string().max(500)),
  })).mutation(async ({ ctx, input }) => {
    if (input.provider === "whatsapp") {
      const id = input.settings.phoneNumberId?.trim();
      if (id && !/^\d{5,30}$/.test(id)) throw new TRPCError({ code: "BAD_REQUEST", message: "Le Phone Number ID Meta doit contenir uniquement des chiffres." });
      const phone = input.settings.adminPhone?.trim();
      if (phone && !/^\+[1-9]\d{7,14}$/.test(phone)) throw new TRPCError({ code: "BAD_REQUEST", message: "Le numéro de réception doit être au format international +..." });
      const version = input.settings.graphApiVersion?.trim();
      if (version && !/^v\d+\.0$/.test(version)) throw new TRPCError({ code: "BAD_REQUEST", message: "Utilisez une version Graph API de type v27.0." });
    }
    if (input.provider === "resend" && input.secret && !input.secret.startsWith("re_")) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "La clé Resend doit commencer par re_." });
    }
    if (input.provider === "firebase" && input.secret?.trim()) {
      try {
        const account = JSON.parse(input.secret) as Record<string, unknown>;
        if (account.type !== "service_account" || typeof account.project_id !== "string" || typeof account.client_email !== "string" || typeof account.private_key !== "string" || !account.private_key.includes("PRIVATE KEY")) {
          throw new Error("invalid service account");
        }
      } catch {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Collez le JSON complet du compte de service Firebase (project_id, client_email et private_key)." });
      }
    }
    return saveIntegration({ ...input, updatedBy: ctx.user.id });
  }),
  testEmail: adminProcedure.input(z.object({ to: z.email() })).mutation(async ({ input }) => {
    const result = await sendIntegrationTestEmail(input.to);
    return result.sent ? { sent: true, detail: null } : { sent: false, detail: result.detail };
  }),
  testWhatsApp: adminProcedure.input(z.object({ to: z.string().regex(/^\+[1-9]\d{7,14}$/) })).mutation(async ({ input }) => {
    const result = await sendWhatsAppTest(input);
    return result.sent ? { sent: true, detail: null } : { sent: false, detail: result.detail };
  }),
  testPush: adminProcedure.mutation(({ ctx }) => testPushForUser(ctx.user.id, ctx.user.locale)),
});

// ── Connexion via fournisseur d identité (administration) ───────────────────
const oauthAdminRouter = router({
  /** Fournisseurs, leurs identifiants (sans le secret) et l adresse de retour. */
  providers: adminProcedure.query(async ({ ctx }) => {
    const all = await readProviders();
    const origin = ctx.origin ?? "";
    return all.map((p) => ({
      provider: p.provider,
      label: p.label,
      configured: Boolean(p.clientId && p.clientSecret),
      enabled: p.enabled,
      clientId: p.clientId,
      hasSecret: Boolean(p.clientSecret),
      scope: p.scope ?? "",
      authorizeUrl: p.authorizeUrl ?? "",
      tokenUrl: p.tokenUrl ?? "",
      userInfoUrl: p.userInfoUrl ?? "",
      redirectUri: p.redirectUri ?? (origin ? `${origin}/api/auth/${p.provider}/callback` : `/api/auth/${p.provider}/callback`),
    }));
  }),

  save: superAdminProcedure
    .input(
      z.object({
        provider: z.string().min(1).max(40),
        label: z.string().max(60).optional(),
        clientId: z.string().max(300).optional(),
        secret: z.string().max(2000).optional(),
        clearSecret: z.boolean().optional(),
        enabled: z.boolean().optional(),
        scope: z.string().max(200).optional(),
        authorizeUrl: z.string().max(500).optional(),
        tokenUrl: z.string().max(500).optional(),
        userInfoUrl: z.string().max(500).optional(),
        redirectUri: z.string().max(500).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!isProviderId(input.provider)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Fournisseur de connexion inconnu." });
      }
      for (const [name, value] of [
        ["authorizeUrl", input.authorizeUrl],
        ["tokenUrl", input.tokenUrl],
        ["userInfoUrl", input.userInfoUrl],
        ["redirectUri", input.redirectUri],
      ] as const) {
        if (value && !/^https?:\/\//.test(value)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: `${name} doit être une adresse http(s) complète.` });
        }
      }
      const settings: Record<string, string> = {};
      if (input.label !== undefined) settings.label = input.label.trim();
      if (input.clientId !== undefined) settings.clientId = input.clientId.trim();
      if (input.scope !== undefined) settings.scope = input.scope.trim();
      if (input.authorizeUrl !== undefined) settings.authorizeUrl = input.authorizeUrl.trim();
      if (input.tokenUrl !== undefined) settings.tokenUrl = input.tokenUrl.trim();
      if (input.userInfoUrl !== undefined) settings.userInfoUrl = input.userInfoUrl.trim();
      if (input.redirectUri !== undefined) settings.redirectUri = input.redirectUri.trim();
      if (input.enabled !== undefined) settings.enabled = input.enabled ? "true" : "false";
      const saved = await saveIntegration({
        provider: `oauth.${input.provider}` as IntegrationProvider,
        settings,
        secret: input.secret,
        clearSecret: input.clearSecret,
        updatedBy: ctx.user.id,
      });
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: "oauth.configure",
        entity: "integration",
        entityId: `oauth.${input.provider}`,
      });
      return { provider: input.provider, configured: saved.configured, updatedAt: saved.updatedAt };
    }),

  /** Retire le lien entre le compte du site et un fournisseur. */
  unlink: superAdminProcedure
    .input(z.object({ userId: z.string().uuid(), provider: z.string().max(40) }))
    .mutation(async ({ ctx, input }) => {
      await db.delete(userIdentities).where(and(eq(userIdentities.userId, input.userId), eq(userIdentities.provider, input.provider)));
      await q.writeAudit({ actorId: ctx.user.id, actorEmail: ctx.user.email, action: "oauth.unlink", entity: "user", entityId: input.userId });
      return { ok: true };
    }),
});

export const appRouter = router({
  emailChange: emailChangeRouter,
  clientPush: clientPushRouter,
  activity: protectedProcedure.query(({ctx}) => activity(ctx.user)),
  campaignDraft: superAdminProcedure.input(campaignInput).mutation(({input}) => draftCampaign(input)),
  auth: authRouter,
  cms: cmsRouter,
  blog: blogRouter,
  products: productsRouter,
  catalogueStudio: catalogueStudioRouter,
  inventory: inventoryRouter,
  quotes: quotesRouter,
  commercialPrices: commercialPricesRouter,
  priceSearch: priceSearchRouter,
  returns: returnsRouter,
  support: supportRouter,
  orders: ordersRouter,
  customerOrders: customerOrdersRouter,
  commercialFlow: commercialFlowRouter,
  distributor: distributorRouter,
  newsletter: newsletterRouter,
  integrations: integrationsRouter,
  mailbox: mailboxRouter,
  userActivity: userActivityRouter,
  storefrontActivity: storefrontActivityRouter,
  prospectCrm: prospectCrmRouter,
  communication: adminCommunicationRouter,
  greetings: greetingsCampaignRouter,
  communicationSupports: communicationSupportsRouter,
  stockBulletin: stockBulletinRouter,
  adminInterfaceLabels: adminInterfaceLabelsRouter,
  inboundRequests: inboundRequestsRouter,
  sentryMonitoring: sentryMonitoringRouter,
  posthogMonitoring: posthogMonitoringRouter,
  operationsHealth: operationsHealthRouter,
  defensePartsTed: defensePartsTedRouter,
  prospection: prospectionRouter,
  prospectionVeille: prospectionVeilleRouter,
  oauth: oauthAdminRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
