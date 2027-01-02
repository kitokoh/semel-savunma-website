// ── AGENT-OWNED: CMS data-access ─────────────────────────────────────────────
// Contenu éditable (textes, pages, médias, réglages) + journal des révisions.
// Toutes les écritures passent par ici pour que la révision soit enregistrée
// au même endroit que la modification.
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "./_core/db";
import {
  contentEntries,
  contentRevisions,
  media,
  mediaBlobs,
  sitePages,
  siteSettings,
} from "../drizzle/schema";

export const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;
export type Locale = (typeof LOCALES)[number];

export type ContentRow = typeof contentEntries.$inferSelect;
export type PageRow = typeof sitePages.$inferSelect;
export type MediaRow = typeof media.$inferSelect;
export type SettingRow = typeof siteSettings.$inferSelect;

const ADMIN_EMAIL_SETTING_DEFAULTS: Omit<SettingRow, "id" | "updatedAt">[] = [
  { key: "email.recipient", value: "info@semelsavunma.com.tr", label: "Adresse de réception des demandes", group: "email", kind: "email" },
  { key: "email.notify.quotes", value: "true", label: "Notifier les nouvelles demandes de devis", group: "email", kind: "toggle" },
  { key: "email.notify.returns", value: "true", label: "Notifier les demandes de retour / annulation", group: "email", kind: "toggle" },
  { key: "email.notify.newOrders", value: "true", label: "Notifier les nouvelles commandes", group: "email", kind: "toggle" },
  { key: "email.notify.orderStatus", value: "true", label: "Notifier les changements de statut au client", group: "email", kind: "toggle" },
  { key: "seo.googleVerification", value: "", label: "Code de validation Google Search Console", group: "seo", kind: "text" },
  { key: "seo.bingVerification", value: "", label: "Code de validation Bing Webmaster Tools", group: "seo", kind: "text" },
  { key: "reviews.googleUrl", value: "", label: "Lien public pour laisser un avis Google", group: "reviews", kind: "url" },
  { key: "mobile.playStoreUrl", value: "", label: "Lien Google Play de l’application client", group: "company", kind: "url" },
  { key: "mobile.appStoreUrl", value: "", label: "Lien iOS de l’application client (App Store ou TestFlight)", group: "company", kind: "url" },
  { key: "mobile.stockAppStoreUrl", value: "", label: "Lien iOS de l’application Stock (App Store ou TestFlight)", group: "company", kind: "url" },
  { key: "commercial.offerValidityDays", value: "30", label: "Validité par défaut des offres (jours)", group: "commercial", kind: "text" },
  { key: "commercial.quoteDelayMinMinutes", value: "5", label: "Délai minimum avant le suivi de devis (minutes)", group: "commercial", kind: "text" },
  { key: "commercial.quoteDelayMaxMinutes", value: "10", label: "Délai maximum avant le suivi de devis (minutes)", group: "commercial", kind: "text" },
];

// ── Contenu ──────────────────────────────────────────────────────────────────

/** Tout le contenu publié, groupé par clé puis langue. */
export async function listAllContent() {
  return db.select().from(contentEntries).orderBy(asc(contentEntries.key), asc(contentEntries.locale));
}

/** Contenu d'une page (ou de toutes si `pageSlug` est absent). */
export async function listContentByPage(pageSlug?: string) {
  const base = db.select().from(contentEntries);
  const rows = pageSlug
    ? await base.where(eq(contentEntries.pageSlug, pageSlug)).orderBy(asc(contentEntries.key), asc(contentEntries.locale))
    : await base.orderBy(asc(contentEntries.pageSlug), asc(contentEntries.key), asc(contentEntries.locale));
  return rows;
}

export type ContentUpsert = {
  key: string;
  locale: string;
  value: string;
  section?: string;
  pageSlug?: string;
  label?: string | null;
  kind?: string;
};

/**
 * Enregistre un lot de valeurs (une page, une langue) en une seule passe.
 * Chaque ligne modifiée produit une révision — l'historique reste consultable.
 */
export async function saveContentBatch(
  items: ContentUpsert[],
  actor: { id: string; email: string | null },
) {
  if (items.length === 0) return { saved: 0 };

  const keys = [...new Set(items.map((i) => i.key))];
  const existing = await db
    .select()
    .from(contentEntries)
    .where(inArray(contentEntries.key, keys));
  const byKeyLocale = new Map(existing.map((r) => [`${r.key}::${r.locale}`, r]));

  const now = new Date();
  const results: ContentRow[] = [];
  const prevs: (ContentRow | undefined)[] = [];

  // Un upsert par ligne : chaque écriture est atomique à elle seule, et une
  // ligne en échec n'annule pas les autres (l'admin voit la liste des erreurs).
  for (const item of items) {
    const prev = byKeyLocale.get(`${item.key}::${item.locale}`);
    const [row] = await db
      .insert(contentEntries)
      .values({
        key: item.key,
        locale: item.locale,
        value: item.value,
        section: item.section ?? prev?.section ?? "general",
        pageSlug: item.pageSlug ?? prev?.pageSlug ?? "home",
        label: item.label ?? prev?.label ?? null,
        kind: item.kind ?? prev?.kind ?? "text",
        updatedAt: now,
        updatedBy: actor.id,
      })
      .onConflictDoUpdate({
        target: [contentEntries.key, contentEntries.locale],
        set: {
          value: item.value,
          section: item.section ?? prev?.section ?? "general",
          pageSlug: item.pageSlug ?? prev?.pageSlug ?? "home",
          label: item.label ?? prev?.label ?? null,
          kind: item.kind ?? prev?.kind ?? "text",
          updatedAt: now,
          updatedBy: actor.id,
        },
      })
      .returning();
    results.push(row);
    prevs.push(prev);
  }

  // Révisions : une par ligne réellement modifiée.
  const revisions = items
    .map((item, idx) => {
      const row = results[idx];
      const prev = prevs[idx];
      if (!row) return null;
      if (prev && prev.value === item.value) return null;
      return {
        entity: "content",
        entityId: row.id,
        key: item.key,
        locale: item.locale,
        before: prev?.value ?? null,
        after: item.value,
        action: prev ? "update" : "create",
        userId: actor.id,
        userEmail: actor.email,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  if (revisions.length > 0) {
    await db.insert(contentRevisions).values(revisions);
  }

  return { saved: results.length, changed: revisions.length };
}

/** Supprime une clé dans toutes les langues (retour au dictionnaire compilé). */
export async function deleteContentKey(key: string, actor: { id: string; email: string | null }) {
  const rows = await db.select().from(contentEntries).where(eq(contentEntries.key, key));
  if (rows.length === 0) return { deleted: 0 };
  await db.delete(contentEntries).where(eq(contentEntries.key, key));
  await db.insert(contentRevisions).values(
    rows.map((r) => ({
      entity: "content",
      entityId: r.id,
      key: r.key,
      locale: r.locale,
      before: r.value,
      after: null,
      action: "delete",
      userId: actor.id,
      userEmail: actor.email,
    })),
  );
  return { deleted: rows.length };
}

// ── Pages ────────────────────────────────────────────────────────────────────

export async function listPages() {
  return db.select().from(sitePages).orderBy(asc(sitePages.sortOrder), asc(sitePages.slug));
}

export async function listPublishedPages() {
  return db
    .select()
    .from(sitePages)
    .where(eq(sitePages.published, true))
    .orderBy(asc(sitePages.sortOrder), asc(sitePages.slug));
}

/**
 * Date de dernière modification des pages publiées, indexée par chemin.
 * Alimente le `<lastmod>` du sitemap : la date vient de la base, pas du cache.
 */
export async function listPageUpdatedAt(): Promise<Record<string, Date>> {
  const rows = await db
    .select({ path: sitePages.path, updatedAt: sitePages.updatedAt })
    .from(sitePages)
    .where(eq(sitePages.published, true));
  return Object.fromEntries(rows.map((r) => [r.path, r.updatedAt]));
}

export async function getPageBySlug(slug: string) {
  const [row] = await db.select().from(sitePages).where(eq(sitePages.slug, slug)).limit(1);
  return row ?? null;
}

export type PageInput = {
  slug: string;
  path: string;
  titleFr: string;
  titleEn?: string | null;
  titleAr?: string | null;
  titleTr?: string | null;
  titleRu?: string | null;
  titleUk?: string | null;
  seoTitleFr?: string | null;
  seoTitleEn?: string | null;
  seoTitleAr?: string | null;
  seoTitleTr?: string | null;
  seoTitleRu?: string | null;
  seoTitleUk?: string | null;
  seoDescFr?: string | null;
  seoDescEn?: string | null;
  seoDescAr?: string | null;
  seoDescTr?: string | null;
  seoDescRu?: string | null;
  seoDescUk?: string | null;
  published?: boolean;
  inNav?: boolean;
  sortOrder?: number;
};

export async function createPage(input: PageInput, actor: { id: string; email: string | null }) {
  const [row] = await db
    .insert(sitePages)
    .values({
      slug: input.slug,
      path: input.path,
      titleFr: input.titleFr,
      titleEn: input.titleEn ?? null,
      titleAr: input.titleAr ?? null,
      titleTr: input.titleTr ?? null,
      titleRu: input.titleRu ?? null,
      titleUk: input.titleUk ?? null,
      seoTitleFr: input.seoTitleFr ?? null,
      seoTitleEn: input.seoTitleEn ?? null,
      seoTitleAr: input.seoTitleAr ?? null,
      seoTitleTr: input.seoTitleTr ?? null,
      seoTitleRu: input.seoTitleRu ?? null,
      seoTitleUk: input.seoTitleUk ?? null,
      seoDescFr: input.seoDescFr ?? null,
      seoDescEn: input.seoDescEn ?? null,
      seoDescAr: input.seoDescAr ?? null,
      seoDescTr: input.seoDescTr ?? null,
      seoDescRu: input.seoDescRu ?? null,
      seoDescUk: input.seoDescUk ?? null,
      system: false,
      published: input.published ?? true,
      inNav: input.inNav ?? true,
      sortOrder: input.sortOrder ?? 0,
    })
    .returning();
  await db.insert(contentRevisions).values({
    entity: "page",
    entityId: row.id,
    key: row.slug,
    before: null,
    after: row.titleFr,
    action: "create",
    userId: actor.id,
    userEmail: actor.email,
  });
  return row;
}

export async function updatePage(
  id: string,
  patch: Partial<PageInput>,
  actor: { id: string; email: string | null },
) {
  const [before] = await db.select().from(sitePages).where(eq(sitePages.id, id)).limit(1);
  if (!before) return null;
  const [row] = await db
    .update(sitePages)
    .set({
      ...(patch.slug !== undefined ? { slug: patch.slug } : {}),
      ...(patch.path !== undefined ? { path: patch.path } : {}),
      ...(patch.titleFr !== undefined ? { titleFr: patch.titleFr } : {}),
      ...(patch.titleEn !== undefined ? { titleEn: patch.titleEn } : {}),
      ...(patch.titleAr !== undefined ? { titleAr: patch.titleAr } : {}),
      ...(patch.titleTr !== undefined ? { titleTr: patch.titleTr } : {}),
      ...(patch.titleRu !== undefined ? { titleRu: patch.titleRu } : {}),
      ...(patch.titleUk !== undefined ? { titleUk: patch.titleUk } : {}),
      ...(patch.seoTitleFr !== undefined ? { seoTitleFr: patch.seoTitleFr } : {}),
      ...(patch.seoTitleEn !== undefined ? { seoTitleEn: patch.seoTitleEn } : {}),
      ...(patch.seoTitleAr !== undefined ? { seoTitleAr: patch.seoTitleAr } : {}),
      ...(patch.seoTitleTr !== undefined ? { seoTitleTr: patch.seoTitleTr } : {}),
      ...(patch.seoTitleRu !== undefined ? { seoTitleRu: patch.seoTitleRu } : {}),
      ...(patch.seoTitleUk !== undefined ? { seoTitleUk: patch.seoTitleUk } : {}),
      ...(patch.seoDescFr !== undefined ? { seoDescFr: patch.seoDescFr } : {}),
      ...(patch.seoDescEn !== undefined ? { seoDescEn: patch.seoDescEn } : {}),
      ...(patch.seoDescAr !== undefined ? { seoDescAr: patch.seoDescAr } : {}),
      ...(patch.seoDescTr !== undefined ? { seoDescTr: patch.seoDescTr } : {}),
      ...(patch.seoDescRu !== undefined ? { seoDescRu: patch.seoDescRu } : {}),
      ...(patch.seoDescUk !== undefined ? { seoDescUk: patch.seoDescUk } : {}),
      ...(patch.published !== undefined ? { published: patch.published } : {}),
      ...(patch.inNav !== undefined ? { inNav: patch.inNav } : {}),
      ...(patch.sortOrder !== undefined ? { sortOrder: patch.sortOrder } : {}),
      updatedAt: new Date(),
    })
    .where(eq(sitePages.id, id))
    .returning();
  await db.insert(contentRevisions).values({
    entity: "page",
    entityId: id,
    key: row.slug,
    before: before.titleFr,
    after: row.titleFr,
    action: "update",
    userId: actor.id,
    userEmail: actor.email,
  });
  return row;
}

export async function deletePage(id: string, actor: { id: string; email: string | null }) {
  const [before] = await db.select().from(sitePages).where(eq(sitePages.id, id)).limit(1);
  if (!before) return false;
  if (before.system) throw new Error("Une page système ne peut pas être supprimée.");
  await db.delete(sitePages).where(eq(sitePages.id, id));
  await db.insert(contentRevisions).values({
    entity: "page",
    entityId: id,
    key: before.slug,
    before: before.titleFr,
    after: null,
    action: "delete",
    userId: actor.id,
    userEmail: actor.email,
  });
  return true;
}

// ── Médias ───────────────────────────────────────────────────────────────────

export async function listMedia(folder?: string) {
  const base = db.select().from(media);
  return folder
    ? base.where(eq(media.folder, folder)).orderBy(desc(media.createdAt))
    : base.orderBy(desc(media.createdAt));
}

export async function createMedia(
  input: {
    storageKey: string;
    url: string;
    filename: string;
    contentType?: string | null;
    size?: number | null;
    width?: number | null;
    height?: number | null;
    folder?: string;
    altFr?: string | null;
    altEn?: string | null;
    altAr?: string | null;
    altTr?: string | null;
    altRu?: string | null;
    altUk?: string | null;
  },
  actor: { id: string; email: string | null },
) {
  const [row] = await db
    .insert(media)
    .values({
      storageKey: input.storageKey,
      url: input.url,
      filename: input.filename,
      contentType: input.contentType ?? null,
      size: input.size ?? null,
      width: input.width ?? null,
      height: input.height ?? null,
      folder: input.folder ?? "general",
      altFr: input.altFr ?? null,
      altEn: input.altEn ?? null,
      altAr: input.altAr ?? null,
      altTr: input.altTr ?? null,
      altRu: input.altRu ?? null,
      altUk: input.altUk ?? null,
      uploadedBy: actor.id,
    })
    .returning();
  await db.insert(contentRevisions).values({
    entity: "media",
    entityId: row.id,
    key: row.storageKey,
    after: row.url,
    action: "create",
    userId: actor.id,
    userEmail: actor.email,
  });
  return row;
}

export async function updateMedia(
  id: string,
  patch: {
    altFr?: string | null;
    altEn?: string | null;
    altAr?: string | null;
    altTr?: string | null;
    altRu?: string | null;
    altUk?: string | null;
    folder?: string;
    filename?: string;
  },
  actor: { id: string; email: string | null },
) {
  const [row] = await db
    .update(media)
    .set({
      ...(patch.altFr !== undefined ? { altFr: patch.altFr } : {}),
      ...(patch.altEn !== undefined ? { altEn: patch.altEn } : {}),
      ...(patch.altAr !== undefined ? { altAr: patch.altAr } : {}),
      ...(patch.altTr !== undefined ? { altTr: patch.altTr } : {}),
      ...(patch.altRu !== undefined ? { altRu: patch.altRu } : {}),
      ...(patch.altUk !== undefined ? { altUk: patch.altUk } : {}),
      ...(patch.folder !== undefined ? { folder: patch.folder } : {}),
      ...(patch.filename !== undefined ? { filename: patch.filename } : {}),
    })
    .where(eq(media.id, id))
    .returning();
  if (!row) return null;
  await db.insert(contentRevisions).values({
    entity: "media",
    entityId: id,
    key: row.storageKey,
    after: row.filename,
    action: "update",
    userId: actor.id,
    userEmail: actor.email,
  });
  return row;
}

export async function deleteMedia(id: string, actor: { id: string; email: string | null }) {
  const [before] = await db.select().from(media).where(eq(media.id, id)).limit(1);
  if (!before) return null;
  await db.delete(media).where(eq(media.id, id));
  await db.insert(contentRevisions).values({
    entity: "media",
    entityId: id,
    key: before.storageKey,
    before: before.url,
    after: null,
    action: "delete",
    userId: actor.id,
    userEmail: actor.email,
  });
  return before;
}

// ── Réglages ─────────────────────────────────────────────────────────────────

export async function listSettings() {
  return db.select().from(siteSettings).orderBy(asc(siteSettings.group), asc(siteSettings.key));
}

/** Settings shown in admin, including mail defaults before first save. */
export async function listAdminSettings() {
  const rows = await listSettings();
  const present = new Set(rows.map((row) => row.key));
  const defaults = ADMIN_EMAIL_SETTING_DEFAULTS
    .filter((row) => !present.has(row.key))
    .map((row) => ({ ...row, id: `default-${row.key}`, updatedAt: new Date(0) }));
  return [...rows, ...defaults].sort((a, b) => a.group.localeCompare(b.group) || a.key.localeCompare(b.key));
}

/** Read only stored values for runtime integrations; never expose them publicly. */
export async function readStoredSettings(keys: string[]) {
  if (keys.length === 0) return {} as Record<string, string>;
  const rows = await db.select({ key: siteSettings.key, value: siteSettings.value })
    .from(siteSettings)
    .where(inArray(siteSettings.key, keys));
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export async function saveSettings(
  items: { key: string; value: string; label?: string | null; group?: string; kind?: string }[],
  actor: { id: string; email: string | null },
) {
  if (items.length === 0) return { saved: 0 };
  const keys = items.map((i) => i.key);
  const existing = await db.select().from(siteSettings).where(inArray(siteSettings.key, keys));
  const byKey = new Map(existing.map((r) => [r.key, r]));

  const now = new Date();
  const results: SettingRow[] = [];
  for (const item of items) {
    const prev = byKey.get(item.key);
    const [row] = await db
      .insert(siteSettings)
      .values({
        key: item.key,
        value: item.value,
        label: item.label ?? prev?.label ?? null,
        group: item.group ?? prev?.group ?? "general",
        kind: item.kind ?? prev?.kind ?? "text",
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: {
          value: item.value,
          label: item.label ?? prev?.label ?? null,
          group: item.group ?? prev?.group ?? "general",
          kind: item.kind ?? prev?.kind ?? "text",
          updatedAt: now,
        },
      })
      .returning();
    results.push(row);
  }

  const revisions = items
    .map((item, idx) => {
      const row = results[idx];
      if (!row) return null;
      const prev = byKey.get(item.key);
      if (prev && prev.value === item.value) return null;
      return {
        entity: "setting",
        entityId: row.id,
        key: item.key,
        before: prev?.value ?? null,
        after: item.value,
        action: prev ? "update" : "create",
        userId: actor.id,
        userEmail: actor.email,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);
  if (revisions.length > 0) await db.insert(contentRevisions).values(revisions);

  return { saved: results.length, changed: revisions.length };
}

// ── Révisions ────────────────────────────────────────────────────────────────

export async function listRevisions(limit = 100) {
  return db.select().from(contentRevisions).orderBy(desc(contentRevisions.createdAt)).limit(limit);
}

export async function restoreRevision(
  revisionId: string,
  actor: { id: string; email: string | null },
) {
  const [rev] = await db.select().from(contentRevisions).where(eq(contentRevisions.id, revisionId)).limit(1);
  if (!rev) return null;
  if (rev.entity === "content" && rev.key && rev.locale && rev.before !== null) {
    await saveContentBatch([{ key: rev.key, locale: rev.locale, value: rev.before }], actor);
    return { restored: true, key: rev.key, locale: rev.locale, value: rev.before };
  }
  if (rev.entity === "setting" && rev.key && rev.before !== null) {
    await saveSettings([{ key: rev.key, value: rev.before }], actor);
    return { restored: true, key: rev.key, value: rev.before };
  }
  return { restored: false };
}

/** Compteurs pour le tableau de bord CMS. */
export async function cmsStats() {
  const [content] = await db.select({ n: sql<number>`count(*)::int` }).from(contentEntries);
  const [pages] = await db.select({ n: sql<number>`count(*)::int` }).from(sitePages);
  const [mediaCount] = await db.select({ n: sql<number>`count(*)::int` }).from(media);
  const [settings] = await db.select({ n: sql<number>`count(*)::int` }).from(siteSettings);
  const [revisions] = await db.select({ n: sql<number>`count(*)::int` }).from(contentRevisions);
  return {
    content: content?.n ?? 0,
    pages: pages?.n ?? 0,
    media: mediaCount?.n ?? 0,
    settings: settings?.n ?? 0,
    revisions: revisions?.n ?? 0,
  };
}

// ── Octets des médias ────────────────────────────────────────────────────────

export async function putMediaBlob(mediaId: string, dataBase64: string, contentType: string) {
  await db
    .insert(mediaBlobs)
    .values({ mediaId, dataBase64, contentType })
    .onConflictDoUpdate({ target: mediaBlobs.mediaId, set: { dataBase64, contentType } });
}

export async function getMediaBlob(mediaId: string) {
  const [row] = await db.select().from(mediaBlobs).where(eq(mediaBlobs.mediaId, mediaId)).limit(1);
  return row ?? null;
}

export async function getMediaById(id: string) {
  const [row] = await db.select().from(media).where(eq(media.id, id)).limit(1);
  return row ?? null;
}

/** Met à jour l'URL publique d'un média (elle contient son id). */
export async function updateMediaUrl(id: string, url: string) {
  return db.update(media).set({ url }).where(eq(media.id, id)).returning();
}
