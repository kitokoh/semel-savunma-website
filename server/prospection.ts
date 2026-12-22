import { randomUUID } from "node:crypto";
import { request as httpRequest } from "node:http";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, router } from "./_core/trpc";
import { db } from "./_core/db";
import { outboundFetch } from "./_core/fetch";
import { prospectCampaigns, prospectContacts } from "../drizzle/schema";
import { readIntegration } from "./services/integration-settings";
import { commercial } from "./services/vds-mail";
import { env } from "./_core/env";
import {
  generateProspectionDraft, renderProspectionHtml, prospectionLocales,
  type ProspectionLocale,
} from "./services/prospection-draft";

const emailSchema = z.string().trim().toLowerCase().max(254).email();
const localeSchema = z.enum(prospectionLocales);

const contactInput = z.object({
  email: emailSchema,
  ownerName: z.string().trim().max(160).optional().nullable(),
  interest: z.string().trim().max(200).optional().nullable(),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
});

const campaignInput = z.object({
  name: z.string().trim().min(1).max(160),
  brief: z.string().trim().max(2000).optional().nullable(),
});

function unavailable() {
  return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "PROSPECTION_UNAVAILABLE" });
}

async function requireCampaign(id: string) {
  const [row] = await db.select().from(prospectCampaigns).where(eq(prospectCampaigns.id, id)).limit(1);
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "PROSPECTION_CAMPAIGN_NOT_FOUND" });
  return row;
}

// ── Envoi : réutilise le pont de messagerie local (compte contact) ou Resend ──
const bridgePath = () => process.env.SEMEL_MAIL_BRIDGE;

async function sendViaBridge(to: string, subject: string, body: string): Promise<string> {
  const socketPath = bridgePath();
  if (!socketPath) throw new Error("bridge_unavailable");
  const payload = JSON.stringify({ action: "send", account: "contact", to, subject, body, nonce: randomUUID() });
  return new Promise<string>((resolve, reject) => {
    const req = httpRequest({
      socketPath, method: "POST", path: "/",
      headers: { "Content-Length": Buffer.byteLength(payload), "Content-Type": "application/json" },
    }, (res) => {
      let raw = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { raw += chunk; });
      res.on("end", () => {
        if (res.statusCode !== 200) return reject(new Error("bridge_" + res.statusCode));
        try { resolve(z.object({ id: z.string() }).parse(JSON.parse(raw)).id); }
        catch { reject(new Error("bridge_invalid")); }
      });
    });
    req.on("error", () => reject(new Error("bridge_unavailable")));
    req.setTimeout(30_000, () => req.destroy());
    req.end(payload);
  });
}

async function sendViaResend(to: string, subject: string, body: string): Promise<string> {
  const integration = await readIntegration("resend");
  let apiKey: string | null = integration.secret;
  if (!apiKey) { try { apiKey = env.secret("RESEND_API_KEY"); } catch { /* non configuré */ } }
  if (!apiKey) throw new Error("resend_unconfigured");
  const from = commercial;
  const response = await outboundFetch("https://api.resend.com/emails", {
    method: "POST", redirect: "error", timeoutMs: 30_000,
    headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json", "Idempotency-Key": randomUUID() },
    body: JSON.stringify({ from, to: [to], subject, text: body }),
  });
  if (!response.ok) throw new Error("resend_" + response.status);
  const data = z.object({ id: z.string() }).parse(await response.json());
  return data.id;
}

async function sendProspectionMail(to: string, subject: string, body: string): Promise<string> {
  if (bridgePath()) return sendViaBridge(to, subject, body);
  return sendViaResend(to, subject, body);
}

// ── Découverte web : recherche + extraction d'adresses publiques ─────────────
const PRIVATE_HOST = /^(?:localhost|127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$)/i;

function safePublicUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (PRIVATE_HOST.test(url.hostname)) return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch { return null; }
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
    const response = await outboundFetch(searx + "/search?" + new URLSearchParams({ q: query, format: "json" }), { timeoutMs: 20_000 });
    if (!response.ok) throw new Error("search_unavailable");
    const data = z.object({ results: z.array(z.object({ title: z.string().optional(), url: z.string() })).max(50) }).parse(await response.json());
    return data.results.slice(0, 12).map((r) => ({ title: (r.title ?? "").slice(0, 200), url: r.url }));
  }
  // Repli : DuckDuckGo HTML (pages publiques, sans clé).
  const response = await outboundFetch("https://html.duckduckgo.com/html/?" + new URLSearchParams({ q: query }), {
    timeoutMs: 20_000, headers: { "User-Agent": "Mozilla/5.0 (compatible; SemelProspection/1.0)" },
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
      const response = await outboundFetch(url, { timeoutMs: 12_000, headers: { "User-Agent": "Mozilla/5.0 (compatible; SemelProspection/1.0)" } });
      if (!response.ok) continue;
      const html = (await response.text()).slice(0, 400_000);
      for (const email of extractEmails(html)) {
        if (seen.has(email)) continue;
        seen.add(email);
        contacts.push({ email, ownerName: result.title || null, interest, sourceUrl: url });
      }
    } catch { /* page inaccessible : ignorer */ }
    if (contacts.length >= 40) break;
  }
  return contacts;
}

export const prospectionRouter = router({
  listCampaigns: adminProcedure.query(async () => {
    try {
      const rows = await db.select().from(prospectCampaigns).orderBy(desc(prospectCampaigns.createdAt)).limit(50);
      const counts = await db.select({
        campaignId: prospectContacts.campaignId, status: prospectContacts.status, count: sql<number>`count(*)::int`,
      }).from(prospectContacts).groupBy(prospectContacts.campaignId, prospectContacts.status);
      return rows.map((campaign) => ({
        ...campaign,
        counts: Object.fromEntries(counts.filter((c) => c.campaignId === campaign.id).map((c) => [c.status, c.count])),
      }));
    } catch { throw unavailable(); }
  }),

  createCampaign: adminProcedure.input(campaignInput).mutation(async ({ ctx, input }) => {
    try {
      const [row] = await db.insert(prospectCampaigns).values({
        name: input.name, brief: input.brief ?? null, createdBy: ctx.user.id,
      }).returning();
      return row;
    } catch { throw unavailable(); }
  }),

  updateCampaign: adminProcedure.input(campaignInput.extend({ id: z.uuid() })).mutation(async ({ input }) => {
    try {
      const [row] = await db.update(prospectCampaigns).set({
        name: input.name, brief: input.brief ?? null, updatedAt: new Date(),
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
      for (const row of input.rows) if (!unique.has(row.email)) unique.set(row.email, row);
      const existing = await db.select({ email: prospectContacts.email }).from(prospectContacts)
        .where(eq(prospectContacts.campaignId, input.campaignId));
      const known = new Set(existing.map((r) => r.email.toLowerCase()));
      const fresh = [...unique.values()].filter((row) => !known.has(row.email));
      if (fresh.length) {
        await db.insert(prospectContacts).values(fresh.map((row) => ({
          campaignId: input.campaignId, email: row.email,
          ownerName: row.ownerName ?? null, interest: row.interest ?? null,
          source: "import" as const, status: "pending" as const,
        }))).onConflictDoNothing();
      }
      return { imported: fresh.length, duplicates: input.rows.length - fresh.length };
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
      if (fresh.length) {
        await db.insert(prospectContacts).values(fresh.map((row) => ({
          campaignId: input.campaignId, email: row.email, ownerName: row.ownerName,
          interest: row.interest, source: "web" as const, sourceUrl: row.sourceUrl,
          status: "candidate" as const,
        }))).onConflictDoNothing();
      }
      return { found: found.length, added: fresh.length };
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
  })).mutation(async ({ input }) => {
    try {
      const campaign = await requireCampaign(input.campaignId);
      const rows = await db.select().from(prospectContacts).where(and(
        eq(prospectContacts.campaignId, input.campaignId),
        input.contactIds?.length ? inArray(prospectContacts.id, input.contactIds) : undefined,
        inArray(prospectContacts.status, ["pending", "drafted", "failed"]),
      )).limit(200);
      let drafted = 0;
      for (const [index, row] of rows.entries()) {
        if (index > 0) await new Promise((resolve) => setTimeout(resolve, 1_200));
        try {
          const draft = await generateProspectionDraft({
            ownerName: row.ownerName, interest: row.interest, brief: campaign.brief, locale: input.locale as ProspectionLocale,
          });
          await db.update(prospectContacts).set({
            subject: draft.subject, body: draft.body, status: "drafted", error: null, updatedAt: new Date(),
          }).where(eq(prospectContacts.id, row.id));
          drafted += 1;
        } catch {
          await db.update(prospectContacts).set({ status: "failed", error: "draft_failed", updatedAt: new Date() })
            .where(eq(prospectContacts.id, row.id));
        }
      }
      return { drafted, total: rows.length };
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  editDraft: adminProcedure.input(z.object({
    id: z.uuid(),
    subject: z.string().trim().min(1).max(180).refine((s) => !/[\r\n]/.test(s)),
    body: z.string().trim().min(1).max(4000),
  })).mutation(async ({ input }) => {
    try {
      const [row] = await db.update(prospectContacts).set({
        subject: input.subject, body: input.body, status: "drafted", approvedBy: null, approvedAt: null, updatedAt: new Date(),
      }).where(and(eq(prospectContacts.id, input.id), inArray(prospectContacts.status, ["drafted", "approved", "failed"]))).returning();
      if (!row) throw new TRPCError({ code: "CONFLICT", message: "PROSPECTION_NOT_EDITABLE" });
      return row;
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),

  approve: adminProcedure.input(z.object({ ids: z.array(z.uuid()).min(1).max(500) })).mutation(async ({ ctx, input }) => {
    try {
      const rows = await db.update(prospectContacts).set({
        status: "approved", approvedBy: ctx.user.id, approvedAt: new Date(), updatedAt: new Date(),
      }).where(and(inArray(prospectContacts.id, input.ids), eq(prospectContacts.status, "drafted"))).returning({ id: prospectContacts.id });
      return { approved: rows.length };
    } catch { throw unavailable(); }
  }),

  reject: adminProcedure.input(z.object({ ids: z.array(z.uuid()).min(1).max(500) })).mutation(async ({ input }) => {
    try {
      const rows = await db.update(prospectContacts).set({ status: "skipped", updatedAt: new Date() })
        .where(and(inArray(prospectContacts.id, input.ids), inArray(prospectContacts.status, ["drafted", "approved", "candidate", "pending"])))
        .returning({ id: prospectContacts.id });
      return { rejected: rows.length };
    } catch { throw unavailable(); }
  }),

  sendApproved: adminProcedure.input(z.object({
    campaignId: z.uuid(), locale: localeSchema.default("fr"), limit: z.number().int().min(1).max(50).default(20),
  })).mutation(async ({ input }) => {
    try {
      await requireCampaign(input.campaignId);
      // Seuls les contacts explicitement validés par l'opérateur sont envoyés.
      const rows = await db.select().from(prospectContacts).where(and(
        eq(prospectContacts.campaignId, input.campaignId),
        eq(prospectContacts.status, "approved"),
      )).limit(input.limit);
      let sent = 0;
      for (const row of rows) {
        if (!row.subject || !row.body) continue;
        try {
          const html = renderProspectionHtml(row.body, input.locale as ProspectionLocale);
          const messageId = await sendProspectionMail(row.email, row.subject, html);
          await db.update(prospectContacts).set({
            status: "sent", sentAt: new Date(), messageId, error: null, updatedAt: new Date(),
          }).where(eq(prospectContacts.id, row.id));
          sent += 1;
        } catch (error) {
          await db.update(prospectContacts).set({
            status: "failed", error: error instanceof Error ? error.message.slice(0, 120) : "send_failed", updatedAt: new Date(),
          }).where(eq(prospectContacts.id, row.id));
        }
      }
      return { sent, attempted: rows.length };
    } catch (error) { if (error instanceof TRPCError) throw error; throw unavailable(); }
  }),
});
