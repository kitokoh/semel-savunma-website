// Rubrique « Veille » de la prospection : liens utiles pour la veille
// internationale (commerce, appels d'offres, salons, défense, organismes
// acheteurs, outils) et historique des visites.
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, router } from "./_core/trpc";
import { db } from "./_core/db";
import { prospectVeilleLinks, prospectVeilleVisits } from "../drizzle/schema";

export const VEILLE_CATEGORIES = ["trade", "tenders", "fairs", "defense", "buyers", "tools"] as const;
export type VeilleCategory = (typeof VEILLE_CATEGORIES)[number];

export type VeilleLink = Readonly<{
  key: string;
  category: VeilleCategory;
  label: string;
  url: string;
  description: string;
  custom?: boolean;
}>;

/** Liens par défaut, vérifiés et classés par catégorie. */
export const VEILLE_DEFAULT_LINKS: readonly VeilleLink[] = Object.freeze([
  // Commerce international / statistiques
  { key: "trade-map", category: "trade", label: "ITC Trade Map", url: "https://www.trademap.org/", description: "Statistiques du commerce mondial par produit et par pays." },
  { key: "un-comtrade", category: "trade", label: "UN Comtrade", url: "https://comtradeplus.un.org/", description: "Base de données des échanges commerciaux des Nations unies." },
  { key: "itc-macmap", category: "trade", label: "ITC Market Access Map", url: "https://www.macmap.org/", description: "Droits de douane et règles d'accès aux marchés." },
  { key: "eurostat-comext", category: "trade", label: "Eurostat Comext", url: "https://ec.europa.eu/eurostat/web/international-trade-in-goods/data/database", description: "Statistiques du commerce extérieur de l'Union européenne." },
  { key: "wto-stats", category: "trade", label: "WTO Stats", url: "https://stats.wto.org/", description: "Statistiques commerciales de l'OMC." },
  // Appels d'offres et marchés publics
  { key: "ekap", category: "tenders", label: "EKAP (Türkiye)", url: "https://ekap.kik.gov.tr/", description: "Plateforme électronique des marchés publics turcs." },
  { key: "ted", category: "tenders", label: "TED · Europe", url: "https://ted.europa.eu/", description: "Journal électronique des marchés publics de l'Union européenne." },
  { key: "sam-gov", category: "tenders", label: "SAM.gov (USA)", url: "https://sam.gov/", description: "Portail des marchés publics fédéraux américains." },
  { key: "ungm", category: "tenders", label: "UNGM · Nations unies", url: "https://www.ungm.org/", description: "Marchés publics du système des Nations unies." },
  { key: "nspa-tenders", category: "tenders", label: "NSPA · Otan", url: "https://www.nspa.nato.int/", description: "Agence d'approvisionnement et de soutien de l'Otan." },
  { key: "boamp", category: "tenders", label: "BOAMP (France)", url: "https://www.boamp.fr/", description: "Bulletin officiel des annonces de marchés publics français." },
  { key: "canadabuys", category: "tenders", label: "CanadaBuys", url: "https://canadabuys.canada.ca/", description: "Marchés publics du Canada." },
  // Salons et foires
  { key: "idef", category: "fairs", label: "IDEF · Istanbul", url: "https://idef.com.tr/", description: "Salon international de l'industrie de la défense." },
  { key: "saha-expo", category: "fairs", label: "SAHA EXPO", url: "https://sahaexpo.com/", description: "Salon de l'industrie de la défense et de l'aérospatiale." },
  { key: "eurosatory", category: "fairs", label: "Eurosatory", url: "https://www.eurosatory.com/", description: "Salon mondial de la défense et de la sécurité (Paris)." },
  { key: "dsei", category: "fairs", label: "DSEI · Londres", url: "https://www.dsei.co.uk/", description: "Salon international de la défense et de la sécurité." },
  { key: "mspo", category: "fairs", label: "MSPO · Kielce", url: "https://www.mspo.pl/", description: "Salon international de l'industrie de la défense (Pologne)." },
  // Veille défense et industrie
  { key: "sipri", category: "defense", label: "SIPRI", url: "https://www.sipri.org/", description: "Institut international de recherche sur la paix et les transferts d'armes." },
  { key: "defense-news", category: "defense", label: "Defense News", url: "https://www.defensenews.com/", description: "Actualité de l'industrie de la défense." },
  { key: "janes", category: "defense", label: "Janes", url: "https://www.janes.com/", description: "Renseignement et données sur la défense." },
  { key: "eda", category: "defense", label: "EDA · Agence européenne de défense", url: "https://eda.europa.eu/", description: "Coopération européenne en matière de défense." },
  // Organismes publieurs d'appels d'offres
  { key: "ssb", category: "buyers", label: "SSB · Türkiye", url: "https://www.ssb.gov.tr/", description: "Présidence des industries de défense (Türkiye)." },
  { key: "occar", category: "buyers", label: "OCCAR", url: "https://www.occar.int/", description: "Organisation conjointe de coopération en matière d'armement." },
  { key: "dla", category: "buyers", label: "DLA · USA", url: "https://www.dla.mil/", description: "Defense Logistics Agency, achats de pièces et de soutien." },
  { key: "nato-procurement", category: "buyers", label: "NATO Procurement", url: "https://www.nato.int/cps/en/natohq/topics_69344.htm", description: "Informations sur les marchés de l'Otan." },
  // Autres outils utiles
  { key: "ncage", category: "tools", label: "NCAGE · NSPA", url: "https://eportal.nspa.nato.int/", description: "Portail des codes NCAGE et des fournisseurs de l'Otan." },
  { key: "opencorporates", category: "tools", label: "OpenCorporates", url: "https://opencorporates.com/", description: "Registre mondial des sociétés." },
  { key: "google-alerts", category: "tools", label: "Google Alerts", url: "https://www.google.com/alerts", description: "Alertes e-mail sur des mots-clés de veille." },
]);

/** Valide une URL de veille : https uniquement, hôte public, sans identifiants. */
export function normalizeVeilleUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value || value.length > 500) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!url.hostname.includes(".") || url.hostname === "localhost") return null;
  return url.toString();
}

export function isVeilleCategory(value: string): value is VeilleCategory {
  return (VEILLE_CATEGORIES as readonly string[]).includes(value);
}

export type VeilleVisitRow = Readonly<{
  linkKey: string; userId: string | null; userLabel: string | null; visitedAt: Date;
}>;

export type VeilleStats = Readonly<{
  total: number; lastVisitAt: Date | null;
  byUser: Readonly<Record<string, { label: string; count: number; lastVisitAt: Date }>>;
}>;

/** Agrège les visites par lien : total, dernière visite, détail par utilisateur. */
export function aggregateVeilleVisits(rows: readonly VeilleVisitRow[]): Map<string, VeilleStats> {
  const map = new Map<string, { total: number; lastVisitAt: Date | null; byUser: Record<string, { label: string; count: number; lastVisitAt: Date }> }>();
  for (const row of rows) {
    const entry = map.get(row.linkKey) ?? { total: 0, lastVisitAt: null, byUser: {} };
    entry.total += 1;
    if (!entry.lastVisitAt || row.visitedAt > entry.lastVisitAt) entry.lastVisitAt = row.visitedAt;
    const userKey = row.userId ?? "unknown";
    const user = entry.byUser[userKey] ?? { label: row.userLabel ?? "—", count: 0, lastVisitAt: row.visitedAt };
    user.count += 1;
    if (row.visitedAt > user.lastVisitAt) user.lastVisitAt = row.visitedAt;
    entry.byUser[userKey] = user;
    map.set(row.linkKey, entry);
  }
  return map;
}

/** Échappe une valeur pour un CSV (RFC 4180) : guillemets doublés, champ cité si nécessaire. */
export function csvCell(value: string | null | undefined): string {
  const text = value ?? "";
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

export type VeilleHistoryCsvRow = Readonly<{
  visitedAt: Date; linkKey: string; linkLabel: string | null; category: string | null;
  userLabel: string | null; userId: string | null;
}>;

/** Construit le CSV de l'historique des visites (en-tête + une ligne par visite). */
export function buildVeilleHistoryCsv(rows: readonly VeilleHistoryCsvRow[]): string {
  const header = ["visited_at", "link_key", "link_label", "category", "user", "user_id"];
  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push([
      row.visitedAt.toISOString(), row.linkKey, row.linkLabel ?? "", row.category ?? "",
      row.userLabel ?? "", row.userId ?? "",
    ].map(csvCell).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

const linkInput = z.object({
  category: z.enum(VEILLE_CATEGORIES),
  label: z.string().trim().min(2).max(120),
  url: z.string().trim().max(500),
  description: z.string().trim().max(300).optional().nullable(),
});

function unavailable() {
  return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "VEILLE_UNAVAILABLE" });
}

export const prospectionVeilleRouter = router({
  list: adminProcedure.query(async () => {
    try {
      const [custom, visits] = await Promise.all([
        db.select().from(prospectVeilleLinks).where(eq(prospectVeilleLinks.archived, false)).orderBy(desc(prospectVeilleLinks.createdAt)).limit(200),
        db.select({
          linkKey: prospectVeilleVisits.linkKey, userId: prospectVeilleVisits.userId,
          userLabel: prospectVeilleVisits.userLabel, visitedAt: prospectVeilleVisits.visitedAt,
        }).from(prospectVeilleVisits).orderBy(desc(prospectVeilleVisits.visitedAt)).limit(5000),
      ]);
      const stats = aggregateVeilleVisits(visits);
      const defaults: VeilleLink[] = VEILLE_DEFAULT_LINKS.map((link) => ({ ...link }));
      const added: VeilleLink[] = custom.map((row) => ({
        key: row.linkKey, category: (isVeilleCategory(row.category) ? row.category : "tools") as VeilleCategory,
        label: row.label, url: row.url, description: row.description ?? "", custom: true,
      }));
      const all = [...defaults, ...added];
      return all.map((link) => {
        const s = stats.get(link.key);
        return {
          ...link,
          visits: s?.total ?? 0,
          lastVisitAt: s?.lastVisitAt ?? null,
          byUser: s ? Object.entries(s.byUser).map(([userId, v]) => ({ userId, ...v })) : [],
        };
      });
    } catch { throw unavailable(); }
  }),

  addLink: adminProcedure.input(linkInput).mutation(async ({ ctx, input }) => {
    const url = normalizeVeilleUrl(input.url);
    if (!url) throw new TRPCError({ code: "BAD_REQUEST", message: "VEILLE_INVALID_URL" });
    const linkKey = "custom-" + url.replace(/^https:\/\//, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 80)
      + "-" + Math.random().toString(36).slice(2, 8);
    try {
      const [row] = await db.insert(prospectVeilleLinks).values({
        linkKey, category: input.category, label: input.label, url,
        description: input.description?.trim() || null, createdBy: ctx.user.id,
      }).returning();
      return { key: row.linkKey, category: row.category, label: row.label, url: row.url, description: row.description ?? "", custom: true };
    } catch { throw unavailable(); }
  }),

  recordVisit: adminProcedure.input(z.object({ linkKey: z.string().trim().min(1).max(160) })).mutation(async ({ ctx, input }) => {
    try {
      await db.insert(prospectVeilleVisits).values({
        linkKey: input.linkKey, userId: ctx.user.id,
        userLabel: ctx.user.name ?? ctx.user.email ?? null,
      });
      return { ok: true as const };
    } catch { throw unavailable(); }
  }),

  disableLink: adminProcedure.input(z.object({ linkKey: z.string().trim().min(1).max(160) })).mutation(async ({ input }) => {
    try {
      const [row] = await db.select().from(prospectVeilleLinks).where(eq(prospectVeilleLinks.linkKey, input.linkKey)).limit(1);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "VEILLE_LINK_NOT_FOUND" });
      await db.update(prospectVeilleLinks).set({ archived: true }).where(eq(prospectVeilleLinks.linkKey, input.linkKey));
      return { ok: true as const };
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw unavailable();
    }
  }),

  historyCsv: adminProcedure.query(async () => {
    try {
      const rows = await db.select({
        visitedAt: prospectVeilleVisits.visitedAt, linkKey: prospectVeilleVisits.linkKey,
        userLabel: prospectVeilleVisits.userLabel, userId: prospectVeilleVisits.userId,
        linkLabel: prospectVeilleLinks.label, category: prospectVeilleLinks.category,
      }).from(prospectVeilleVisits)
        .leftJoin(prospectVeilleLinks, eq(prospectVeilleLinks.linkKey, prospectVeilleVisits.linkKey))
        .orderBy(desc(prospectVeilleVisits.visitedAt)).limit(20000);
      const defaults = new Map(VEILLE_DEFAULT_LINKS.map((l) => [l.key, l]));
      const csv = buildVeilleHistoryCsv(rows.map((row) => {
        const fallback = defaults.get(row.linkKey);
        return {
          visitedAt: row.visitedAt, linkKey: row.linkKey,
          linkLabel: row.linkLabel ?? fallback?.label ?? null,
          category: row.category ?? fallback?.category ?? null,
          userLabel: row.userLabel, userId: row.userId,
        };
      }));
      return { csv };
    } catch { throw unavailable(); }
  }),

  history: adminProcedure.input(z.object({ limit: z.number().int().min(1).max(200).optional() }).optional()).query(async ({ input }) => {
    try {
      const rows = await db.select({
        id: prospectVeilleVisits.id, linkKey: prospectVeilleVisits.linkKey,
        userId: prospectVeilleVisits.userId, userLabel: prospectVeilleVisits.userLabel,
        visitedAt: prospectVeilleVisits.visitedAt,
      }).from(prospectVeilleVisits).orderBy(desc(prospectVeilleVisits.visitedAt)).limit(input?.limit ?? 100);
      return rows;
    } catch { throw unavailable(); }
  }),
});
