import {
  DISPLAY_KEY,
  HERO_SLOTS_KEY,
  displaySchema,
  heroSlotsSchema,
  parseDisplay,
  parseSlots,
  serializeSlots,
} from "../shared/vehicle-display";
import {superAdminProcedure} from "./permissions";
// ── AGENT-OWNED: tRPC surface du CMS ─────────────────────────────────────────
// Lecture publique (le site a besoin du contenu pour s'afficher) et écriture
// réservée au rôle admin. Toute écriture journalise une révision.
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, adminProcedure } from "./_core/trpc";
import * as cms from "./cms";
import { publicCopyCache } from "./public-read";
import { publicContactEmail } from "../client/src/content/legal";
import { uploadImage, UploadError } from "./media-service";
import { uniformiserVisuel, VisuelError } from "./visuel-service";
import { invalidateSitemapCache } from "./seo";
import { emailDeliveryStatus, sendTestEmail } from "./services/email";
import {
  iosDestinationId,
  normalizeVerificationCode,
  safeGoogleReviewUrl,
  safeMobileStoreUrl,
} from "../shared/public-settings";

/** Groupes de réglages destinés au site public ; tout le reste est privé. */
const PUBLIC_SETTING_GROUPS = new Set(["company", "contact", "social", "reviews"]);

const localeEnum = z.enum(cms.LOCALES);

/**
 * Entrée de `saveVehicleDisplay` : le schéma historique, plus les choix par
 * emplacement (bloc production, tuiles de plateforme) quand l'écran en envoie.
 */
const heroInput = displaySchema.extend({ slots: heroSlotsSchema.optional() });

/**
 * Les choix par emplacement sont validés par le même schéma que le reste :
 * une adresse de média hors http(s)/chemin interne, une clé inconnue ou une
 * tuile inventée font refuser l'enregistrement entier (BAD_REQUEST).
 */
function cleanSlots(raw: unknown) {
  const parsed = heroSlotsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Choix de hero invalides : vérifiez les médias et les emplacements.",
    });
  }
  return parsed.data;
}

const contentItem = z.object({
  key: z.string().min(1).max(160),
  locale: localeEnum,
  value: z.string().max(20000),
  section: z.string().max(60).optional(),
  pageSlug: z.string().max(60).optional(),
  label: z.string().max(200).nullish(),
  kind: z.enum(["text", "textarea", "richtext", "image"]).optional(),
});

const pageInput = z.object({
  slug: z
    .string()
    .min(1)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Le slug ne peut contenir que des minuscules, chiffres et tirets."),
  path: z.string().min(1).max(120).regex(/^\//, "Le chemin doit commencer par /."),
  titleFr: z.string().min(1).max(200),
  titleEn: z.string().max(200).nullish(),
  titleAr: z.string().max(200).nullish(),
  titleTr: z.string().max(200).nullish(),
  titleRu: z.string().max(200).nullish(),
  titleUk: z.string().max(200).nullish(),
  seoTitleFr: z.string().max(200).nullish(),
  seoTitleEn: z.string().max(200).nullish(),
  seoTitleAr: z.string().max(200).nullish(),
  seoTitleTr: z.string().max(200).nullish(),
  seoTitleRu: z.string().max(200).nullish(),
  seoTitleUk: z.string().max(200).nullish(),
  seoDescFr: z.string().max(400).nullish(),
  seoDescEn: z.string().max(400).nullish(),
  seoDescAr: z.string().max(400).nullish(),
  seoDescTr: z.string().max(400).nullish(),
  seoDescRu: z.string().max(400).nullish(),
  seoDescUk: z.string().max(400).nullish(),
  published: z.boolean().optional(),
  inNav: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

const mediaInput = z.object({
  storageKey: z.string().min(1).max(300),
  url: z.string().min(1).max(500),
  filename: z.string().min(1).max(200),
  contentType: z.string().max(120).nullish(),
  size: z.number().int().nonnegative().nullish(),
  width: z.number().int().positive().nullish(),
  height: z.number().int().positive().nullish(),
  folder: z.string().max(60).optional(),
  altFr: z.string().max(300).nullish(),
  altEn: z.string().max(300).nullish(),
  altAr: z.string().max(300).nullish(),
  altTr: z.string().max(300).nullish(),
  altRu: z.string().max(300).nullish(),
  altUk: z.string().max(300).nullish(),
});

const settingInput = z.object({
  key: z.string().min(1).max(120),
  value: z.string().max(5000),
  label: z.string().max(200).nullish(),
  group: z.string().max(60).optional(),
  kind: z.enum(["text", "textarea", "email", "tel", "url", "toggle"]).optional(),
}).superRefine((item, ctx) => {
  if (item.kind === "email" && item.value && !z.email().safeParse(item.value).success) {
    ctx.addIssue({ code: "custom", path: ["value"], message: "Saisissez une adresse e-mail valide." });
  }
});

function actor(ctx: { user: { id: string; email: string | null } }) {
  return { id: ctx.user.id, email: ctx.user.email };
}

const publicCopy = publicCopyCache(async () => {
  const rows = await cms.listAllContent();
  return rows.map(({ key, locale, value, kind }) => ({ key, locale, value, kind }));
});

export const cmsRouter = router({
  // ── Lecture publique ──────────────────────────────────────────────────────
  /** Tout le contenu publié : le client le fusionne avec son dictionnaire. */
  publicContent: publicProcedure.query(() => publicCopy.get()),

  publicPages: publicProcedure.query(async () => {
    const rows = await cms.listPublishedPages();
    return rows.map((p) => ({
      slug: p.slug,
      path: p.path,
      inNav: p.inNav,
      sortOrder: p.sortOrder,
      titles: {
        tr: p.titleTr,
        fr: p.titleFr,
        en: p.titleEn,
        ar: p.titleAr,
        ru: p.titleRu,
        uk: p.titleUk,
      },
      seo: {
        tr: { title: p.seoTitleTr, description: p.seoDescTr },
        fr: { title: p.seoTitleFr, description: p.seoDescFr },
        en: { title: p.seoTitleEn, description: p.seoDescEn },
        ar: { title: p.seoTitleAr, description: p.seoDescAr },
        ru: { title: p.seoTitleRu, description: p.seoDescRu },
        uk: { title: p.seoTitleUk, description: p.seoDescUk },
      },
    }));
  }),

  publicSettings: publicProcedure.query(async ({ ctx }) => {
    const rows = await cms.listSettings();
    // Liste blanche : seuls les réglages destinés au public sont exposés.
    // Les codes de vérification SEO, délais commerciaux et paramètres mail
    // restent privés, même si un nouveau réglage est ajouté dans un autre groupe.
    // Le lien iOS Stock reste réservé à l'administration.
    const isAdmin = ctx.user?.role === "admin";
    return Object.fromEntries(
      rows.filter((r) => (PUBLIC_SETTING_GROUPS.has(r.group) || r.key === DISPLAY_KEY || r.key === HERO_SLOTS_KEY) &&
        (isAdmin || r.key !== "mobile.stockAppStoreUrl")).map((r) =>
        r.key === DISPLAY_KEY ? [r.key, JSON.stringify(parseDisplay(r.value))]
        : r.key === HERO_SLOTS_KEY ? [r.key, serializeSlots(parseSlots(r.value))]
        : [
        r.key, r.key === "contact.email" ? publicContactEmail(r.value) : r.value,
      ]),
    );
  }),

  publicMedia: publicProcedure.query(async () => {
    const rows = await cms.listMedia();
    return rows.map((m) => ({
      id: m.id,
      url: m.url,
      filename: m.filename, contentType: m.contentType,
      folder: m.folder,
      alt: { fr: m.altFr, en: m.altEn, ar: m.altAr, tr: m.altTr, ru: m.altRu, uk: m.altUk },
    }));
  }),

  // ── Administration ────────────────────────────────────────────────────────
  adminContent: adminProcedure
    .input(z.object({ pageSlug: z.string().max(60).optional() }).optional())
    .query(({ input }) => cms.listContentByPage(input?.pageSlug)),

  saveContent: adminProcedure
    .input(z.object({ items: z.array(contentItem).min(1).max(400) }))
    .mutation(async ({ ctx, input }) => {
      const result = await cms.saveContentBatch(input.items, actor(ctx));
      publicCopy.invalidate();
      return result;
    }),

  deleteContentKey: adminProcedure
    .input(z.object({ key: z.string().min(1).max(160) }))
    .mutation(async ({ ctx, input }) => {
      const result = await cms.deleteContentKey(input.key, actor(ctx));
      publicCopy.invalidate();
      return result;
    }),

  adminPages: adminProcedure.query(() => cms.listPages()),

  createPage: adminProcedure.input(pageInput).mutation(async ({ ctx, input }) => {
    try {
      const row = await cms.createPage(input, actor(ctx));
      invalidateSitemapCache();
      return row;
    } catch (e) {
      if (e instanceof Error && /unique|duplicate/i.test(e.message)) {
        throw new TRPCError({ code: "CONFLICT", message: "Ce slug de page existe déjà." });
      }
      throw e;
    }
  }),

  updatePage: adminProcedure
    .input(z.object({ id: z.uuid(), patch: pageInput.partial() }))
    .mutation(async ({ ctx, input }) => {
      const row = await cms.updatePage(input.id, input.patch, actor(ctx));
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Page introuvable." });
      invalidateSitemapCache(); // la page porte le `<lastmod>` de son URL
      return row;
    }),

  deletePage: adminProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    try {
      const ok = await cms.deletePage(input.id, actor(ctx));
      if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "Page introuvable." });
      invalidateSitemapCache();
      return { ok };
    } catch (e) {
      if (e instanceof Error && /système/.test(e.message)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
      }
      throw e;
    }
  }),

  adminMedia: adminProcedure
    .input(z.object({ folder: z.string().max(60).optional() }).optional())
    .query(({ input }) => cms.listMedia(input?.folder)),

  createMedia: adminProcedure.input(mediaInput).mutation(({ ctx, input }) => cms.createMedia(input, actor(ctx))),

  updateMedia: adminProcedure
    .input(
      z.object({
        id: z.uuid(),
        patch: z.object({
          altFr: z.string().max(300).nullish(),
          altEn: z.string().max(300).nullish(),
          altAr: z.string().max(300).nullish(),
          altTr: z.string().max(300).nullish(),
          altRu: z.string().max(300).nullish(),
          altUk: z.string().max(300).nullish(),
          folder: z.string().max(60).optional(),
          filename: z.string().max(200).optional(),
        }),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await cms.updateMedia(input.id, input.patch, actor(ctx));
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Média introuvable." });
      return row;
    }),

  deleteMedia: adminProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    const row = await cms.deleteMedia(input.id, actor(ctx));
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Média introuvable." });
    return { ok: true, storageKey: row.storageKey };
  }),

  adminSettings: adminProcedure.query(() => cms.listAdminSettings()),

  emailDeliveryStatus: adminProcedure.query(() => emailDeliveryStatus()),

  sendTestEmail: adminProcedure.mutation(() => sendTestEmail()),

  saveVehicleDisplay: superAdminProcedure.input(heroInput)
    .mutation(({ ctx, input }) => {
      const { slots, ...display } = input;
      const items = [{
        key: DISPLAY_KEY, value: JSON.stringify(display), group: "showcase", kind: "text",
      }];
      // Les choix par emplacement vivent sous leur propre clé, facultative :
      // une présentation sans choix n'écrit pas de seconde ligne, et une
      // configuration existante n'est jamais réécrite par surprise.
      if (slots !== undefined) {
        items.push({
          key: HERO_SLOTS_KEY, value: serializeSlots(cleanSlots(slots)), group: "showcase", kind: "text",
        });
      }
      return cms.saveSettings(items, actor(ctx));
    }),

  saveSettings: superAdminProcedure
    .input(z.object({ items: z.array(settingInput.refine(item => item.key !== DISPLAY_KEY && item.key !== HERO_SLOTS_KEY)).min(1).max(200) }))
    .mutation(({ ctx, input }) => cms.saveSettings(input.items, actor(ctx))),

  savePublicSearchSettings: adminProcedure
    .input(z.object({ items: z.array(settingInput.safeExtend({
      key: z.enum([
        "seo.googleVerification", "seo.bingVerification", "reviews.googleUrl",
        "mobile.playStoreUrl", "mobile.appStoreUrl", "mobile.stockAppStoreUrl",
      ]),
    })).min(1).max(6) }))
    .mutation(async ({ ctx, input }) => {
      const iosKeys = new Set(["mobile.appStoreUrl", "mobile.stockAppStoreUrl"]);
      const iosUrls = new Map<string, string | null>();
      for (const item of input.items) {
        if (item.key === "reviews.googleUrl" && item.value && !safeGoogleReviewUrl(item.value)) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Le lien d’avis doit pointer vers Google Maps en HTTPS." });
        }
        if (item.key === "mobile.playStoreUrl" && item.value && !safeMobileStoreUrl(item.value, "play")) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Le lien Google Play doit être une URL HTTPS play.google.com valide." });
        }
        if (iosKeys.has(item.key)) {
          const destination = iosDestinationId(item.value);
          if (iosUrls.has(item.key) || (!destination && item.value.trim())) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Le lien iOS doit être une URL HTTPS App Store ou TestFlight valide, propre à l’application." });
          }
          iosUrls.set(item.key, destination);
        }
        if (
          !["reviews.googleUrl", "mobile.playStoreUrl", "mobile.appStoreUrl", "mobile.stockAppStoreUrl"].includes(item.key) &&
          item.value && normalizeVerificationCode(item.value) === null
        ) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Le code de validation doit contenir 8 à 200 lettres, chiffres, tirets ou tirets bas." });
        }
      }
      if (iosUrls.size === 1) {
        for (const row of await cms.listSettings()) {
          if (iosKeys.has(row.key) && !iosUrls.has(row.key)) iosUrls.set(row.key, iosDestinationId(row.value));
        }
      }
      const clientId = iosUrls.get("mobile.appStoreUrl");
      if (clientId && clientId === iosUrls.get("mobile.stockAppStoreUrl")) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Le lien iOS Client et le lien iOS Stock doivent être distincts." });
      }
      return cms.saveSettings(input.items.map((item) => ({ ...item, value: item.value.trim() })), actor(ctx));
    }),

  saveCommercialSettings: adminProcedure
    .input(z.object({
      offerValidityDays: z.number().int().min(1).max(180),
      quoteDelayMinMinutes: z.number().int().min(1).max(30),
      quoteDelayMaxMinutes: z.number().int().min(1).max(30),
    }).refine((v) => v.quoteDelayMaxMinutes >= v.quoteDelayMinMinutes, {
      message: "Le délai maximum doit être supérieur ou égal au délai minimum.",
      path: ["quoteDelayMaxMinutes"],
    }))
    .mutation(({ ctx, input }) => cms.saveSettings([
      { key: "commercial.offerValidityDays", value: String(input.offerValidityDays), label: "Validité par défaut des offres (jours)", group: "commercial", kind: "text" },
      { key: "commercial.quoteDelayMinMinutes", value: String(input.quoteDelayMinMinutes), label: "Délai minimum avant le suivi de devis (minutes)", group: "commercial", kind: "text" },
      { key: "commercial.quoteDelayMaxMinutes", value: String(input.quoteDelayMaxMinutes), label: "Délai maximum avant le suivi de devis (minutes)", group: "commercial", kind: "text" },
    ], actor(ctx))),

  revisions: adminProcedure
    .input(z.object({ limit: z.number().int().min(1).max(300).optional() }).optional())
    .query(({ input }) => cms.listRevisions(input?.limit ?? 100)),

  restoreRevision: adminProcedure
    .input(z.object({ id: z.uuid() }))
    .mutation(({ ctx, input }) => cms.restoreRevision(input.id, actor(ctx))),

  stats: adminProcedure.query(() => cms.cmsStats()),

  /** Téléversement d'une image (base64) vers la médiathèque. */
  uploadMedia: adminProcedure
    .input(
      z.object({
        filename: z.string().min(1).max(200),
        contentType: z.string().min(1).max(120),
        dataBase64: z.string().min(1).max(11184900),
        folder: z.string().max(60).optional(),
        altFr: z.string().max(300).nullish(),
        altEn: z.string().max(300).nullish(),
        altAr: z.string().max(300).nullish(),
        altTr: z.string().max(300).nullish(),
        altRu: z.string().max(300).nullish(),
        altUk: z.string().max(300).nullish(),
        // uniformiser : applique la charte du catalogue (cadre, filigrane,
        // détourage prudent) avant d'enregistrer le fichier
        uniformiser: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      let aEnregistrer = input;
      if (input.uniformiser) {
        try {
          const v = await uniformiserVisuel({ dataBase64: input.dataBase64, filename: input.filename });
          aEnregistrer = {
            ...input,
            filename: input.filename.replace(/\.[a-z0-9]{1,5}$/i, "") + ".jpg",
            contentType: "image/jpeg",
            dataBase64: v.dataUrl,
          };
        } catch (e) {
          if (e instanceof VisuelError) throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
          throw e;
        }
      }
      try {
        return await uploadImage(aEnregistrer, actor(ctx));
      } catch (e) {
        if (e instanceof UploadError) throw new TRPCError({ code: "BAD_REQUEST", message: e.message });
        throw e;
      }
    }),
});
