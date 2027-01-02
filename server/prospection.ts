import { publicHtml, publicDestination as safePublicUrl } from "./services/prospection-public";
import { and, desc, eq, inArray, isNull, lte, notInArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, router } from "./_core/trpc";
import { db } from "./_core/db";
import { outboundFetch } from "./_core/fetch";
import { inventoryBalances, products, prospectCampaigns, prospectContacts, prospectSuppressions, quoteRequests, users } from "../drizzle/schema";
import { readIntegration } from "./services/integration-settings";
import { commercial, localReady, submitLocal } from "./services/vds-mail";
import { env } from "./_core/env";
import {
  generateProspectionDraft, renderProspectionHtml, prospectionLocales,
  type ProspectionLocale,
} from "./services/prospection-draft";
import {
  parseQualification, isSendable, nextFollowUpDate, qualifyContact, sequenceStepFor,
  replyOutcomes, type Qualification,
} from "./services/prospection-qualification";
import { loadLearningGuidance, recordLearning, learningStats } from "./services/prospection-learning";

const emailSchema = z.string().trim().toLowerCase().max(254).email();
const localeSchema = z.enum(prospectionLocales);

const contactInput = z.object({
  email: emailSchema,
  ownerName: z.string().trim().max(160).optional().nullable(),
  interest: z.string().trim().max(200).optional().nullable(),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
  /** Qualification déclarée dans la liste importée (client, en cours, prospect, ne pas contacter). */
  qualification: z.string().trim().max(80).optional().nullable(),
});

const campaignInput = z.object({
  name: z.string().trim().min(1).max(160),
  brief: z.string().trim().max(2000).optional().nullable(),
  /** Plafond d'envois par jour calendaire pour cette campagne. */
  dailyLimit: z.number().int().min(1).max(5000).optional(),
  /** Validation automatique des brouillons (sans revue humaine). */
  autoApprove: z.boolean().optional(),
});

/** Début du jour calendaire courant à Istanbul (UTC+3, sans heure d'été). */
export function istanbulDayStart(now = new Date()): Date {
  const shifted = new Date(now.getTime() + 3 * 3_600_000);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - 3 * 3_600_000);
}

function unavailable() {
  return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "PROSPECTION_UNAVAILABLE" });
}

/**
 * Rassemble, pour une liste d'adresses, les signaux de qualification :
 * comptes clients, devis/commandes en cours, suppressions, historique de
 * prospection toutes campagnes confondues.
 */
async function loadQualificationContext(emails: string[]) {
  const lowered = [...new Set(emails.map((e) => e.toLowerCase()))];
  if (!lowered.length) return new Map<string, {
    isCustomer: boolean; hasOpenBusiness: boolean; suppressed: boolean;
    lastContactedAt: Date | null; repliedAt: Date | null; replyOutcome: string | null; unsubscribedAt: Date | null;
  }>();
  const [customerRows, quoteRows, suppressedRows, historyRows] = await Promise.all([
    db.select({ email: users.email }).from(users).where(inArray(sql`lower(${users.email})`, lowered)),
    db.select({ email: quoteRequests.email, status: quoteRequests.status }).from(quoteRequests)
      .where(inArray(sql`lower(${quoteRequests.email})`, lowered)),
    db.select({ email: prospectSuppressions.email }).from(prospectSuppressions)
      .where(inArray(sql`lower(${prospectSuppressions.email})`, lowered)),
    db.select({
      email: prospectContacts.email, lastContactedAt: prospectContacts.lastContactedAt,
      repliedAt: prospectContacts.repliedAt, replyOutcome: prospectContacts.replyOutcome,
      unsubscribedAt: prospectContacts.unsubscribedAt,
    }).from(prospectContacts).where(inArray(sql`lower(${prospectContacts.email})`, lowered)),
  ]);
  const customers = new Set(customerRows.map((r) => r.email.toLowerCase()));
  const openBusiness = new Set(quoteRows.filter((r) => !["closed", "cancelled"].includes(r.status)).map((r) => r.email.toLowerCase()));
  const suppressed = new Set(suppressedRows.map((r) => r.email.toLowerCase()));
  const map = new Map<string, {
    isCustomer: boolean; hasOpenBusiness: boolean; suppressed: boolean;
    lastContactedAt: Date | null; repliedAt: Date | null; replyOutcome: string | null; unsubscribedAt: Date | null;
  }>();
  for (const email of lowered) {
    const history = historyRows.filter((r) => r.email.toLowerCase() === email);
    const lastContactedAt = history.reduce<Date | null>((latest, r) => {
      if (!r.lastContactedAt) return latest;
      return !latest || r.lastContactedAt > latest ? r.lastContactedAt : latest;
    }, null);
    const replied = history.find((r) => r.repliedAt);
    const unsub = history.find((r) => r.unsubscribedAt);
    map.set(email, {
      isCustomer: customers.has(email), hasOpenBusiness: openBusiness.has(email), suppressed: suppressed.has(email),
      lastContactedAt, repliedAt: replied?.repliedAt ?? null, replyOutcome: replied?.replyOutcome ?? null,
      unsubscribedAt: unsub?.unsubscribedAt ?? null,
    });
  }
  return map;
}

async function requireCampaign(id: string) {
  const [row] = await db.select().from(prospectCampaigns).where(eq(prospectCampaigns.id, id)).limit(1);
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "PROSPECTION_CAMPAIGN_NOT_FOUND" });
  return row;
}

// ── Envoi : réutilise le pont de messagerie local (compte contact) ou Resend ──
async function sendViaResend(to: string, subject: string, body: string, key:string): Promise<string> {
  const integration = await readIntegration("resend");
  let apiKey: string | null = integration.secret;
  if (!apiKey) { try { apiKey = env.secret("RESEND_API_KEY"); } catch { /* non configuré */ } }
  if (!apiKey) throw new Error("resend_unconfigured");
  const from = commercial;
  const response = await outboundFetch("https://api.resend.com/emails", {
    method: "POST", redirect: "error", timeoutMs: 30_000,
    headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ from, to: [to], subject, html: body }),
  });
  if (!response.ok) throw new Error("resend_" + response.status);
  const data = z.object({ id: z.string() }).parse(await response.json());
  return data.id;
}

async function sendProspectionMail(to:string, subject:string, html:string, key:string) {
  if (localReady()) return submitLocal({to:[to],subject,html,sales:true});
  return sendViaResend(to,subject,html,key);
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const IGNORED_EMAIL = /(?:example\.|sentry|wixpress|@.*\.(?:png|jpg|jpeg|gif|webp|svg)$|noreply|no-reply|donotreply)/i;

function extractEmails(html: string): string[] {
  const found = new Set<string>();
  for (const match of html.matchAll(EMAIL_RE)) {
    const email = match[0].toLowerCase();
    if (email.length > 254 || IGNORED_EMAIL.test(email)) continue;
    found.add(email);
  }
  return [...found].slice(0, 20);
}

async function searchWeb(query: string): Promise<{ title: string; url: string }[]> {
  const searx = process.env.SEARXNG_URL?.replace(/\/$/, "");
  if (searx) {
    const response = await outboundFetch(searx + "/search?" + new URLSearchParams({ q: query, format: "json" }), { redirect:"error", timeoutMs: 20_000 });
    if (!response.ok) throw new Error("search_unavailable");
    const data = z.object({ results: z.array(z.object({ title: z.string().optional(), url: z.string() })).max(50) }).parse(await response.json());
    return data.results.slice(0, 12).map((r) => ({ title: (r.title ?? "").slice(0, 200), url: r.url }));
  }
  // Repli : DuckDuckGo HTML (pages publiques, sans clé).
  const response = await outboundFetch("https://html.duckduckgo.com/html/?" + new URLSearchParams({ q: query }), {
    redirect:"error", timeoutMs: 20_000, headers: { "User-Agent": "Mozilla/5.0 (compatible; SemelProspection/1.0)" },
  });
  if (!response.ok) throw new Error("search_unavailable");
  const html = await response.text();
  const results: { title: string; url: string }[] = [];
  for (const match of html.matchAll(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    let href = match[1].replace(/&amp;/g, "&");
    const redirect = href.match(/[?&]uddg=([^&]+)/);
    if (redirect) { try { href = decodeURIComponent(redirect[1]); } catch { /* garder */ } }
    const url = safePublicUrl(href);
    if (url) results.push({ title: match[2].replace(/<[^>]+>/g, "").trim().slice(0, 200), url });
    if (results.length >= 12) break;
  }
  return results;
}

async function discoverContacts(query: string, interest: string | null) {
  const results = await searchWeb(query);
  const contacts: { email: string; ownerName: string | null; interest: string | null; sourceUrl: string }[] = [];
  const seen = new Set<string>();
  for (const result of results.slice(0, 8)) {
    const url = safePublicUrl(result.url);
    if (!url) continue;
    try {
      const html = await publicHtml(url);
      for (const email of extractEmails(html)) {
        if (!emailSchema.safeParse(email).success || seen.has(email)) continue;
        seen.add(email);
        contacts.push({ email, ownerName: result.title || null, interest, sourceUrl: url });
      }
    } catch { /* page inaccessible : ignorer */ }
    if (contacts.length >= 40) break;
  }
  return contacts;
}

export const prospectionRouter = router({
  /** Statistiques et consignes apprises des décisions humaines. */
  learning: adminProcedure.input(z.object({ campaignId: z.uuid().optional() })).query(async ({ input }) => {
    try {
      return await learningStats(input.campaignId ?? null);
    } catch { throw unavailable(); }
  }),

  /**
   * Découverte de contacts liés au stock : produits en stock (ou en rupture)
   * dont on veut écouler le stock, puis recherche web ciblée sur ces références.
   */
  discoverFromStock: adminProcedure.input(z.object({
    campaignId: z.uuid(),
    /** stock = produits disponibles ; out_of_stock = produits épuisés à relancer. */
    scope: z.enum(["stock", "out_of_stock"]).default("stock"),
    limit: z.number().int().min(1).max(20).default(5),
  })).mutation(async ({ input }) => {
    try {
      await requireCampaign(input.campaignId);
      const rows = await db.select({
        code: products.code, nameFr: products.nameFr, nameEn: products.nameEn,
        nsn: products.nsn, partNumber: products.partNumber, platform: products.platform,
        quantity: sql<number>`coalesce(sum(${inventoryBalances.quantity}), 0)::int`,
      }).from(products)
        .leftJoin(inventoryBalances, eq(inventoryBalances.productId, products.id))
        .where(eq(products.active, true))
        .groupBy(products.id, products.code, products.nameFr, products.nameEn, products.nsn, products.partNumber, products.platform)
        .having(input.scope === "stock"
          ? sql`coalesce(sum(${inventoryBalances.quantity}), 0) > 0`
          : sql`coalesce(sum(${inventoryBalances.quantity}), 0) = 0`)
        .orderBy(desc(sql`coalesce(sum(${inventoryBalances.quantity}), 0)`))
        .limit(input.limit);
      if (!rows.length) return { products: 0, found: 0, added: 0 };
      const existing = await db.select({ email: prospectContacts.email }).from(prospectContacts)
        .where(eq(prospectContacts.campaignId, input.campaignId));
      const known = new Set(existing.map((r) => r.email.toLowerCase()));
      const found: { email: string; ownerName: string | null; interest: string | null; sourceUrl: string }[] = [];
      const seen = new Set<string>();
      for (const product of rows) {
        const reference = product.nsn || product.partNumber || product.code;
        const label = product.nameEn || product.nameFr;
        const query = '"' + reference + '" ' + label + " distributor buyer";
        try {
          const results = await searchWeb(query);
          for (const result of results.slice(0, 4)) {
            const url = safePublicUrl(result.url);
            if (!url) continue;
            try {
              const html = await publicHtml(url);
              for (const email of extractEmails(html)) {
                if (!emailSchema.safeParse(email).success || seen.has(email) || known.has(email)) continue;
                seen.add(email);
                found.push({
                  email, ownerName: result.title || null,
                  interest: (product.nameEn || product.nameFr) + " (" + reference + ")",
                  sourceUrl: url,
                });
              }
            } catch { /* page inaccessible */ }
            if (found.length >= 40) break;
          }
        } catch { /* recherche indisponible pour cette référence */ }
        if (found.length >= 40) break;
      }
      let added = 0;
      if (found.length) {
        const inserted = await db.insert(prospectContacts).values(found.map((row) => ({
          campaignId: input.campaignId, email: row.email, ownerName: row.ownerName,
          interest: row.interest, source: "web" as const, sourceUrl: row.sourceUrl,
          status: "candidate" as const,
        }))).onConflictDoNothing().returning({ id: prospectContacts.id });
        added = inserted.length;
      }
      return { products: rows.length, found: found.length, added };
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "PROSPECTION_DISCOVERY_UNAVAILABLE" });
    }
  }),

  listCampaigns: adminProcedure.query(async () => {
    try {
      const rows = await db.select({
        id: prospectCampaigns.id, name: prospectCampaigns.name, brief: prospectCampaigns.brief,
        dailyLimit: prospectCampaigns.dailyLimit,
        autoApprove: prospectCampaigns.autoApprove,
        createdBy: prospectCampaigns.createdBy, createdAt: prospectCampaigns.createdAt,
        updatedAt: prospectCampaigns.updatedAt,
      }).from(prospectCampaigns).orderBy(desc(prospectCampaigns.createdAt)).limit(50);
      const counts = await db.select({
        campaignId: prospectContacts.campaignId, status: prospectContacts.status, count: sql<number>`count(*)::int`,
      }).from(prospectContacts).groupBy(prospectContacts.campaignId, prospectContacts.status);
      const dayStart = istanbulDayStart();
      const sentToday = await db.select({
        campaignId: prospectContacts.campaignId, count: sql<number>`count(*)::int`,
      }).from(prospectContacts)
        .where(and(eq(prospectContacts.status, "sent"), sql`${prospectContacts.sentAt} >= ${dayStart.toISOString()}::timestamptz`))
        .groupBy(prospectContacts.campaignId);
      return rows.map((campaign) => ({
        ...campaign,
        counts: Object.fromEntries(counts.filter((c) => c.campaignId === campaign.id).map((c) => [c.status, c.count])),
        sentToday: sentToday.find((c) => c.campaignId === campaign.id)?.count ?? 0,
      }));
    } catch { throw unavailable(); }
  }),

  createCampaign: adminProcedure.input(campaignInput).mutation(async ({ ctx, input }) => {
    try {
      const [row] = await db.insert(prospectCampaigns).values({
        name: input.name, brief: input.brief ?? null,
        dailyLimit: input.dailyLimit ?? 50,
        autoApprove: input.autoApprove ?? false, createdBy: ctx.user.id,
      }).returning();
      return row;
    } catch { throw unavailable(); }
  }),

  updateCampaign: adminProcedure.input(campaignInput.extend({ id: z.uuid() })).mutation(async ({ input }) => {
    try {
      const [row] = await db.update(prospectCampaigns).set({
        name: input.name, brief: input.brief ?? null,
        ...(input.dailyLimit !== undefined ? { dailyLimit: input.dailyLimit } : {}),
        ...(input.autoApprove !== undefined ? { autoApprove: input.autoApprove } : {}),
        updatedAt: new Date(),
      }).where(eq(prospectCampaigns.id, input.id)).returning();
      if (!row) throw new TRPCError({ code: "NOT_FOUND" });
      return row;
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  listContacts: adminProcedure.input(z.object({ campaignId: z.uuid() })).query(async ({ input }) => {
    try {
      return await db.select().from(prospectContacts)
        .where(eq(prospectContacts.campaignId, input.campaignId))
        .orderBy(desc(prospectContacts.createdAt)).limit(2000);
    } catch { throw unavailable(); }
  }),

  importContacts: adminProcedure.input(z.object({
    campaignId: z.uuid(),
    rows: z.array(contactInput).min(1).max(5000),
  })).mutation(async ({ input }) => {
    try {
      await requireCampaign(input.campaignId);
      const unique = new Map<string, z.infer<typeof contactInput>>();
      for (const row of input.rows) {
        const earlier = unique.get(row.email);
        const qualification = parseQualification(row.qualification);
        const earlierQualification = earlier ? parseQualification(earlier.qualification) : null;
        if ((row.qualification && !qualification) || (earlier && row.qualification && earlierQualification !== qualification)) {
          unique.set(row.email, {...row,qualification:"do_not_contact"});
        } else if (!earlier) unique.set(row.email,row);
      }
      const stops = [...unique.values()].filter(r=>parseQualification(r.qualification)==="do_not_contact");
      if (stops.length) await db.insert(prospectSuppressions).values(stops.map(r=>({email:r.email,reason:"import"}))).onConflictDoNothing();
      const existing = await db.select({ email: prospectContacts.email }).from(prospectContacts)
        .where(eq(prospectContacts.campaignId, input.campaignId));
      const known = new Set(existing.map((r) => r.email.toLowerCase()));
      const fresh = [...unique.values()].filter((row) => !known.has(row.email));
      const context = await loadQualificationContext(fresh.map((row) => row.email));
      const qualified = fresh.map((row) => {
        const signal = context.get(row.email);
        const result = qualifyContact({
          email: row.email, declared: row.qualification ?? null,
          isCustomer: signal?.isCustomer, hasOpenBusiness: signal?.hasOpenBusiness, suppressed: signal?.suppressed,
          lastContactedAt: signal?.lastContactedAt, repliedAt: signal?.repliedAt,
          replyOutcome: signal?.replyOutcome, unsubscribedAt: signal?.unsubscribedAt,
        });
        return { row, result };
      });
      let imported = 0;
      if (qualified.length) {
        const inserted = await db.insert(prospectContacts).values(qualified.map(({ row, result }) => ({
          campaignId: input.campaignId, email: row.email,
          ownerName: row.ownerName ?? null, interest: row.interest ?? null,
          source: "import" as const, status: "pending" as const,
          qualification: result.qualification, qualificationNote: result.reason,
        }))).onConflictDoNothing().returning({ id: prospectContacts.id });
        imported = inserted.length;
      }
      const blocked = qualified.filter(({ result }) => result.blocked).length;
      const duplicates = input.rows.length - unique.size + (unique.size - fresh.length);
      return { imported, duplicates, blocked };
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  discover: adminProcedure.input(z.object({
    campaignId: z.uuid(),
    query: z.string().trim().min(3).max(200),
    interest: z.string().trim().max(200).optional().nullable(),
  })).mutation(async ({ input }) => {
    try {
      await requireCampaign(input.campaignId);
      const found = await discoverContacts(input.query, input.interest ?? null);
      if (!found.length) return { found: 0, added: 0 };
      const existing = await db.select({ email: prospectContacts.email }).from(prospectContacts)
        .where(eq(prospectContacts.campaignId, input.campaignId));
      const known = new Set(existing.map((r) => r.email.toLowerCase()));
      const fresh = found.filter((row) => !known.has(row.email));
      let added = 0;
      if (fresh.length) {
        const inserted = await db.insert(prospectContacts).values(fresh.map((row) => ({
          campaignId: input.campaignId, email: row.email, ownerName: row.ownerName,
          interest: row.interest, source: "web" as const, sourceUrl: row.sourceUrl,
          status: "candidate" as const,
        }))).onConflictDoNothing().returning({ id: prospectContacts.id });
        added = inserted.length;
      }
      return { found: found.length, added };
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "PROSPECTION_DISCOVERY_UNAVAILABLE" });
    }
  }),

  acceptCandidates: adminProcedure.input(z.object({
    campaignId: z.uuid(), ids: z.array(z.uuid()).min(1).max(500),
  })).mutation(async ({ input }) => {
    try {
      const rows = await db.update(prospectContacts).set({ status: "pending", updatedAt: new Date() })
        .where(and(eq(prospectContacts.campaignId, input.campaignId), inArray(prospectContacts.id, input.ids), eq(prospectContacts.status, "candidate")))
        .returning({ id: prospectContacts.id });
      return { accepted: rows.length };
    } catch { throw unavailable(); }
  }),

  generateDrafts: adminProcedure.input(z.object({
    campaignId: z.uuid(),
    locale: localeSchema.default("fr"),
    contactIds: z.array(z.uuid()).max(500).optional(),
  })).mutation(async ({ ctx, input }) => {
    try {
      const campaign = await requireCampaign(input.campaignId);
      const rows = await db.select().from(prospectContacts).where(and(
        eq(prospectContacts.campaignId, input.campaignId),
        input.contactIds?.length ? inArray(prospectContacts.id, input.contactIds) : undefined,
        inArray(prospectContacts.status, ["pending", "drafted", "failed"]),
      )).limit(200);
      // Un contact client, en cours de conversion, désinscrit ou déjà joint
      // récemment ne reçoit pas de nouveau premier message.
      const context = await loadQualificationContext(rows.map((r) => r.email));
      const guidance = await loadLearningGuidance(input.campaignId);
      let drafted = 0;
      let skipped = 0;
      let autoApproved = 0;
      for (const [index, row] of rows.entries()) {
        const signal = context.get(row.email.toLowerCase());
        const check = qualifyContact({
          email: row.email, declared: row.qualification,
          isCustomer: signal?.isCustomer, hasOpenBusiness: signal?.hasOpenBusiness, suppressed: signal?.suppressed,
          lastContactedAt: signal?.lastContactedAt, repliedAt: signal?.repliedAt,
          replyOutcome: signal?.replyOutcome, unsubscribedAt: signal?.unsubscribedAt,
        });
        if (check.blocked) {
          await db.update(prospectContacts).set({
            qualification: check.qualification, qualificationNote: check.reason, updatedAt: new Date(),
          }).where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,row.status),sql`date_trunc('millisecond', ${prospectContacts.updatedAt}) = ${row.updatedAt.toISOString()}::timestamptz`));
          skipped += 1;
          continue;
        }
        if (index > 0) await new Promise((resolve) => setTimeout(resolve, 1_200));
        const step = sequenceStepFor({ lastContactedAt: signal?.lastContactedAt ?? null, followUpCount: row.followUpCount });
        try {
          const draft = await generateProspectionDraft({
            ownerName: row.ownerName, interest: row.interest, brief: campaign.brief,
            locale: input.locale as ProspectionLocale, step,
            previousSubject: step > 0 ? row.subject : null,
            guidance: guidance.guidance || null,
          });
          const auto = campaign.autoApprove === true;
          await db.update(prospectContacts).set({
            subject: draft.subject, body: draft.body, status: auto ? "approved" : "drafted",
            draftLocale: input.locale, draftProvider: draft.provider,
            approvedBy: auto ? ctx.user.id : null, approvedAt: auto ? new Date() : null,
            autoApproved: auto, scheduledAt: null, error: null,
            sequenceStep: step, qualification: check.qualification, qualificationNote: check.reason,
            updatedAt: new Date(),
          }).where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,row.status),sql`date_trunc('millisecond', ${prospectContacts.updatedAt}) = ${row.updatedAt.toISOString()}::timestamptz`));
          drafted += 1;
          if (auto) {
            autoApproved += 1;
            await recordLearning({
              campaignId: input.campaignId, contactId: row.id, kind: "auto_approve",
              locale: input.locale, signal: { afterSubject: draft.subject, afterLength: draft.body.length, provider: draft.provider },
            });
          }
        } catch {
          await db.update(prospectContacts).set({ status: "failed", error: "draft_failed", updatedAt: new Date() })
            .where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,row.status),sql`date_trunc('millisecond', ${prospectContacts.updatedAt}) = ${row.updatedAt.toISOString()}::timestamptz`));
        }
      }
      return { drafted, total: rows.length, skipped, autoApproved };
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  editDraft: adminProcedure.input(z.object({
    id: z.uuid(),
    subject: z.string().trim().min(1).max(180).refine((s) => !/[\r\n]/.test(s)),
    body: z.string().trim().min(1).max(4000),
  })).mutation(async ({ input }) => {
    try {
      const [previous] = await db.select({
        subject: prospectContacts.subject, body: prospectContacts.body,
        campaignId: prospectContacts.campaignId, draftLocale: prospectContacts.draftLocale,
      }).from(prospectContacts).where(eq(prospectContacts.id, input.id)).limit(1);
      const [row] = await db.update(prospectContacts).set({
        subject: input.subject, body: input.body, status: "drafted", scheduledAt:null, approvedBy: null, approvedAt: null, autoApproved: false, updatedAt: new Date(),
      }).where(and(eq(prospectContacts.id, input.id), inArray(prospectContacts.status, ["drafted", "approved", "failed"]))).returning();
      if (!row) throw new TRPCError({ code: "CONFLICT", message: "PROSPECTION_NOT_EDITABLE" });
      if (previous && (previous.subject !== input.subject || previous.body !== input.body)) {
        await recordLearning({
          campaignId: previous.campaignId, contactId: row.id, kind: "edit", locale: previous.draftLocale,
          signal: {
            beforeLength: previous.body?.length ?? 0, afterLength: input.body.length,
            beforeSubject: previous.subject ?? undefined, afterSubject: input.subject,
            excerpt: input.body.slice(0, 400),
          },
        });
      }
      return row;
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  approve: adminProcedure.input(z.object({
    ids: z.array(z.uuid()).min(1).max(500),
    /** Date/heure d'envoi planifiée (ISO). Absente = envoi immédiat après validation. */
    scheduledAt: z.string().datetime().optional().nullable(),
  })).mutation(async ({ ctx, input }) => {
    try {
      const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
      if (scheduledAt && scheduledAt.getTime() < Date.now() - 60_000) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "PROSPECTION_SCHEDULE_PAST" });
      }
      const rows = await db.update(prospectContacts).set({
        status: "approved", approvedBy: ctx.user.id, approvedAt: new Date(),
        scheduledAt, updatedAt: new Date(),
      }).where(and(
        inArray(prospectContacts.id, input.ids),
        eq(prospectContacts.status, "drafted"),
        or(isNull(prospectContacts.qualification), notInArray(prospectContacts.qualification, ["client", "in_progress", "do_not_contact"])),
      )).returning({
        id: prospectContacts.id, campaignId: prospectContacts.campaignId,
        subject: prospectContacts.subject, body: prospectContacts.body, draftLocale: prospectContacts.draftLocale,
      });
      for (const row of rows) {
        await recordLearning({
          campaignId: row.campaignId, contactId: row.id, kind: "approve", locale: row.draftLocale,
          signal: { afterSubject: row.subject ?? undefined, afterLength: row.body?.length ?? 0 },
        });
      }
      return { approved: rows.length };
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  /** Modifie la date d'envoi planifiée d'un contact déjà validé. */
  schedule: adminProcedure.input(z.object({
    ids: z.array(z.uuid()).min(1).max(500),
    scheduledAt: z.string().datetime().nullable(),
  })).mutation(async ({ input }) => {
    try {
      const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
      if (scheduledAt && scheduledAt.getTime() < Date.now() - 60_000) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "PROSPECTION_SCHEDULE_PAST" });
      }
      const rows = await db.update(prospectContacts).set({ scheduledAt, updatedAt: new Date() })
        .where(and(inArray(prospectContacts.id, input.ids), eq(prospectContacts.status, "approved")))
        .returning({ id: prospectContacts.id });
      return { scheduled: rows.length };
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  /** Enregistre une réponse reçue : arrête les relances et met à jour la qualification. */
  markReply: adminProcedure.input(z.object({
    id: z.uuid(),
    outcome: z.enum(replyOutcomes),
    note: z.string().trim().max(500).optional().nullable(),
  })).mutation(async ({ input }) => {
    try {
      const qualification: Qualification = input.outcome === "converted" ? "client" : "prospect";
      const [row] = await db.update(prospectContacts).set({
        repliedAt: new Date(), replyOutcome: input.outcome, qualification,
        qualificationNote: input.note ?? ("replied_" + input.outcome),
        nextFollowUpAt: null, updatedAt: new Date(),
      }).where(eq(prospectContacts.id, input.id)).returning();
      if (!row) throw new TRPCError({ code: "NOT_FOUND" });
      if (input.outcome === "converted") {
        await db.insert(prospectSuppressions).values({ email: row.email.toLowerCase(), reason: "client" }).onConflictDoNothing();
      }
      await recordLearning({
        campaignId: row.campaignId, contactId: row.id, kind: "reply", locale: row.draftLocale,
        signal: { outcome: input.outcome, reason: input.note ?? undefined, afterSubject: row.subject ?? undefined },
      });
      return row;
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  /**
   * Only the current case owner can qualify a contact. A refusal blocks
   * outreach across lists. Changing a label can never opt someone back in.
   */
  editQualification: adminProcedure.input(z.strictObject({
    id: z.uuid(),
    viewerId: z.uuid(),
    revision: z.number().int().positive(),
    qualification: z.enum(["client", "in_progress", "prospect", "do_not_contact"]),
  })).mutation(async ({ ctx,input }) => {
    if (ctx.user.id !== input.viewerId) throw new TRPCError({code:"FORBIDDEN"});
    const actor=ctx.user.id, stop=input.qualification==="do_not_contact";
    try {
      const result=await ctx.db.execute<{id:string;qualification:string}>(sql`
        WITH target AS (
          SELECT id,lower(btrim(email)) AS email_key FROM prospect_contacts
          WHERE id=${input.id} AND status<>'sending' FOR UPDATE
        ), owned AS (
          UPDATE prospect_cases p SET revision=p.revision+1,updated_at=now()
          FROM target t WHERE p.email_key=t.email_key AND p.owner_id=${actor} AND p.revision=${input.revision}
          AND EXISTS (SELECT 1 FROM users WHERE id=${actor} AND role='admin')
          AND (${stop} OR NOT EXISTS (
            SELECT 1 FROM prospect_contacts c WHERE lower(btrim(c.email))=t.email_key
              AND (c.unsubscribed_at IS NOT NULL OR c.qualification='do_not_contact' OR c.reply_outcome='not_interested')
            UNION ALL SELECT 1 FROM prospect_suppressions s WHERE lower(btrim(s.email))=t.email_key))
          RETURNING p.id,p.revision,p.email_key
        ), changed AS (
          UPDATE prospect_contacts c SET qualification=${input.qualification},qualification_note='manual',
            next_follow_up_at=CASE WHEN ${stop} THEN NULL ELSE c.next_follow_up_at END,
            updated_at=now() FROM owned WHERE c.id=${input.id} RETURNING c.id,c.qualification
        ), suppressed AS (
          INSERT INTO prospect_suppressions(email,reason)
          SELECT email_key,'manual' FROM owned WHERE ${stop} ON CONFLICT DO NOTHING
        ), logged AS (
          INSERT INTO audit_log(actor_id,entity,entity_id,action,"after")
          SELECT ${actor},'prospect_case',id::text,'crm.qualification',
            jsonb_build_object('revision',revision,'qualification',${input.qualification}::text) FROM owned
        )
        SELECT id,qualification FROM changed
      `);
      const row=result.rows[0];
      if (!row) throw new TRPCError({ code: "CONFLICT", message:"Refresh the case." });
      return row;
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  /** Désinscription : plus aucun message, toutes campagnes confondues. */
  unsubscribe: adminProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ input }) => {
    try {
      const [row] = await db.update(prospectContacts).set({
        unsubscribedAt: new Date(), qualification: "do_not_contact", qualificationNote: "unsubscribed",
        nextFollowUpAt: null, updatedAt: new Date(),
      }).where(eq(prospectContacts.id, input.id)).returning();
      if (!row) throw new TRPCError({ code: "NOT_FOUND" });
      await db.insert(prospectSuppressions).values({ email: row.email.toLowerCase(), reason: "unsubscribe" }).onConflictDoNothing();
      return row;
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  reject: adminProcedure.input(z.object({
    ids: z.array(z.uuid()).min(1).max(500),
    reason: z.string().trim().max(200).optional().nullable(),
  })).mutation(async ({ input }) => {
    try {
      const rows = await db.update(prospectContacts).set({ status: "skipped", updatedAt: new Date() })
        .where(and(inArray(prospectContacts.id, input.ids), inArray(prospectContacts.status, ["drafted", "approved", "candidate", "pending"])))
        .returning({
          id: prospectContacts.id, campaignId: prospectContacts.campaignId,
          subject: prospectContacts.subject, draftLocale: prospectContacts.draftLocale,
        });
      for (const row of rows) {
        await recordLearning({
          campaignId: row.campaignId, contactId: row.id, kind: "reject", locale: row.draftLocale,
          signal: { beforeSubject: row.subject ?? undefined, reason: input.reason ?? undefined },
        });
      }
      return { rejected: rows.length };
    } catch { throw unavailable(); }
  }),

  sendApproved: adminProcedure.input(z.object({
    campaignId: z.uuid(), locale: localeSchema.default("fr"), limit: z.number().int().min(1).max(50).default(20),
  })).mutation(async ({ input }) => {
    try {
      await requireCampaign(input.campaignId);
      return await sendDueApproved({ campaignId: input.campaignId, locale: input.locale as ProspectionLocale, limit: input.limit });
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),
});

/**
 * Envoie les contacts validés dont la date planifiée est échue et qui ne sont
 * ni clients, ni en cours de conversion, ni désinscrits, ni déjà joints
 * récemment. Utilisé par l'action manuelle et par le worker planifié.
 */
export async function sendDueApproved(input: { scheduledOnly?:boolean; campaignId?: string; locale?: ProspectionLocale; limit?: number }) {
  const now = new Date();
  // Plafond quotidien par campagne : on ne sélectionne que ce qui reste
  // disponible aujourd'hui, et on s'arrête dès que le plafond est atteint.
  const dayStart = istanbulDayStart(now);
  const campaigns = await db.select({
    id: prospectCampaigns.id, dailyLimit: prospectCampaigns.dailyLimit,
  }).from(prospectCampaigns).where(input.campaignId ? eq(prospectCampaigns.id, input.campaignId) : undefined);
  const sentTodayRows = await db.select({
    campaignId: prospectContacts.campaignId, count: sql<number>`count(*)::int`,
  }).from(prospectContacts)
    .where(and(eq(prospectContacts.status, "sent"), sql`${prospectContacts.sentAt} >= ${dayStart.toISOString()}::timestamptz`))
    .groupBy(prospectContacts.campaignId);
  const remaining = new Map<string, number>();
  for (const campaign of campaigns) {
    const used = sentTodayRows.find((r) => r.campaignId === campaign.id)?.count ?? 0;
    remaining.set(campaign.id, Math.max(0, campaign.dailyLimit - used));
  }
  const rows = await db.select().from(prospectContacts).where(and(
    input.campaignId ? eq(prospectContacts.campaignId, input.campaignId) : undefined,
    eq(prospectContacts.status, "approved"),
    isNull(prospectContacts.repliedAt), isNull(prospectContacts.unsubscribedAt),
    input.scheduledOnly ? lte(prospectContacts.scheduledAt, now) : undefined,
    or(isNull(prospectContacts.scheduledAt), lte(prospectContacts.scheduledAt, now)),
  )).orderBy(prospectContacts.updatedAt,prospectContacts.id).limit(input.limit ?? 20);
  let sent = 0;
  let deferred = 0;
  let limited = 0;
  for (const row of rows) {
    const left = remaining.get(row.campaignId) ?? 0;
    if (left <= 0) { limited += 1; continue; }
    if (!row.subject || !row.body || !row.approvedBy || !row.approvedAt ||
        /[\r\n\0]/.test(row.subject) || !emailSchema.safeParse(row.email).success) { deferred++; continue; }
    const claimed = await db.update(prospectContacts).set({status:"sending",updatedAt:new Date()})
      .where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,"approved"),
        eq(prospectContacts.approvedAt,row.approvedAt),eq(prospectContacts.subject,row.subject),
        eq(prospectContacts.body,row.body),isNull(prospectContacts.unsubscribedAt),
        isNull(prospectContacts.repliedAt),row.scheduledAt ? eq(prospectContacts.scheduledAt,row.scheduledAt)
          : isNull(prospectContacts.scheduledAt))).returning({id:prospectContacts.id})
      .catch((e:unknown)=>{
        const error=e as {code?:string;cause?:{code?:string}};
        if ((error.cause?.code ?? error.code)==="23505") return [];
        throw e;
      });
    if(!claimed.length){deferred++;continue;}
    try {
    const signal = (await loadQualificationContext([row.email])).get(row.email.toLowerCase());
    const check = qualifyContact({
      email: row.email, declared: row.qualification,
      isCustomer: signal?.isCustomer, hasOpenBusiness: signal?.hasOpenBusiness, suppressed: signal?.suppressed,
      lastContactedAt: signal?.lastContactedAt, repliedAt: signal?.repliedAt,
      replyOutcome: signal?.replyOutcome, unsubscribedAt: signal?.unsubscribedAt,
    });
    if (check.blocked || !isSendable(row, now)) {
      await db.update(prospectContacts).set({
        status:check.reason==="recently_contacted" ? "approved" : "skipped", qualification:check.qualification, qualificationNote:check.reason, updatedAt:new Date(),
      }).where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,"sending")));
      deferred += 1;
      continue;
    }
      const html = renderProspectionHtml(row.body, localeSchema.parse(row.draftLocale));
      const messageId = await sendProspectionMail(row.email, row.subject, html, row.id+"-"+row.approvedAt.getTime());
      const sentAt = new Date();
      const followUpCount = row.sequenceStep > 0 ? row.followUpCount + 1 : row.followUpCount;
      await db.update(prospectContacts).set({
        status: "sent", sentAt, lastContactedAt: sentAt, messageId, error: null,
        followUpCount, nextFollowUpAt: nextFollowUpDate(sentAt, followUpCount), updatedAt: sentAt,
      }).where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,"sending")));
      sent += 1;
      remaining.set(row.campaignId, left - 1);
    } catch (error) {
      await db.update(prospectContacts).set({
        status: "failed", error: "delivery_unconfirmed", updatedAt: new Date(),
      }).where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,"sending")));
    }
  }
  return { sent, attempted: rows.length, deferred, limited };
}

/**
 * Prépare les relances dues : contacts déjà joints, sans réponse, dont la date
 * de relance est échue. Le brouillon est créé avec une étape différente
 * (message plus court, angle nouveau) et attend la validation de l'opérateur.
 */
export async function draftDueFollowUps(input: { locale?: ProspectionLocale; limit?: number } = {}) {
  const now = new Date();
  const rows = await db.select().from(prospectContacts).where(and(
    eq(prospectContacts.status, "sent"),
    isNull(prospectContacts.repliedAt),
    isNull(prospectContacts.unsubscribedAt),
    lte(prospectContacts.nextFollowUpAt, now),
  )).limit(input.limit ?? 20);
  let drafted = 0;
  for (const row of rows) {
    if (row.qualification === "client" || row.qualification === "in_progress" || row.qualification === "do_not_contact") {
      await db.update(prospectContacts).set({ nextFollowUpAt: null, updatedAt: new Date() }).where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,row.status),sql`date_trunc('millisecond', ${prospectContacts.updatedAt}) = ${row.updatedAt.toISOString()}::timestamptz`));
      continue;
    }
    const step = sequenceStepFor({ lastContactedAt: row.lastContactedAt, followUpCount: row.followUpCount });
    if (step === 0 || step > 3) {
      await db.update(prospectContacts).set({ nextFollowUpAt: null, updatedAt: new Date() }).where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,row.status),sql`date_trunc('millisecond', ${prospectContacts.updatedAt}) = ${row.updatedAt.toISOString()}::timestamptz`));
      continue;
    }
    const campaign = await requireCampaign(row.campaignId).catch(() => null);
    try {
      const guidance = await loadLearningGuidance(row.campaignId);
      const draft = await generateProspectionDraft({
        ownerName: row.ownerName, interest: row.interest, brief: campaign?.brief ?? null,
        locale: localeSchema.parse(row.draftLocale), step, previousSubject: row.subject,
        guidance: guidance.guidance || null,
      });
      const auto = campaign?.autoApprove === true;
      await db.update(prospectContacts).set({
        subject: draft.subject, body: draft.body, status: auto ? "approved" : "drafted",
        draftProvider: draft.provider, sequenceStep: step, scheduledAt: null,
        approvedAt: auto ? new Date() : null, approvedBy: auto ? campaign?.createdBy ?? null : null,
        autoApproved: auto, nextFollowUpAt: null, error: null, updatedAt: new Date(),
      }).where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,row.status),sql`date_trunc('millisecond', ${prospectContacts.updatedAt}) = ${row.updatedAt.toISOString()}::timestamptz`));
      drafted += 1;
    } catch {
      await db.update(prospectContacts).set({ nextFollowUpAt: null, error: "follow_up_draft_failed", updatedAt: new Date() })
        .where(and(eq(prospectContacts.id,row.id),eq(prospectContacts.status,row.status),sql`date_trunc('millisecond', ${prospectContacts.updatedAt}) = ${row.updatedAt.toISOString()}::timestamptz`));
    }
  }
  return { drafted, due: rows.length };
}
