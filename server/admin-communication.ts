import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { getCookie } from "hono/cookie";
import type { AppContext } from "./_core/context";
import { env } from "./_core/env";
import { sessionCookieName } from "@shared/constants";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, router } from "./_core/trpc";
import { isSuperAdmin, superAdminProcedure } from "./permissions";
import { getCommunicationTemplate, planInput, planStatusInput, previewInput, processDraftScope, processDraftChange, schedulerSwitchInput, scheduleProbeInput } from "@shared/admin-communication";
import { probeCommunicationTransports } from "./admin-communication-probes";
import {
  auditCommunication, changeCommunicationPlan, createCommunicationPlan, listCommunication,
  communicationSchedulerEnabled, setCommunicationScheduler, planCommunicationProbe,
  readCommunicationProcessDraft, changeCommunicationProcessDraft,
} from "./admin-communication-storage";

import { canRunCommunicationScheduler, startCommunicationWorker } from "./admin-communication-worker";

const cap = 366 * 24 * 60 * 60 * 1_000;
let busy = false;
let nextProbe = 0;
function unavailable() {
  return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "COMMUNICATION_UNAVAILABLE" });
}

function checkDate(dueAt: string) {
  const ahead = Date.parse(dueAt) - Date.now();
  if (!Number.isFinite(ahead) || ahead < 60_000 || ahead > cap)
    throw new TRPCError({ code: "BAD_REQUEST", message: "COMMUNICATION_DATE" });
}

// Default disabled in durable configuration. No actual probe will run
// without an explicitly scheduled, due, successfully claimed transport plan.
startCommunicationWorker();

// Deliberately ephemeral: no job, history, account disclosure, broadcasts or egress.
const WEB_PROOF_TTL = 45_000;
const WEB_PROOF_MAX = 100;
const streamEnabled = () => process.env.SEMEL_WEB_NOTIFICATION_SSE_ENABLED === "true";
const webProofStart = z.strictObject({ tab: z.uuidv4() });
const webProofScope = webProofStart.extend({ id: z.uuidv4() });
const webProofAck = webProofScope.extend({ receipt: z.uuidv4() });
const proofKey = randomBytes(32);
type WebProof = { id: string; tab: string; scope: string; expiry: number; receipt: string | null; streaming: boolean; streamAllowed: boolean };
const webProofs = new Map<string, WebProof>();

// Only the canonical, authenticated browser origin may participate. Never
// authorize against a request-controlled Host/forwarded header alone. The
// resolved user is enforced by adminProcedure; the cookie binding further
// prevents another authenticated session of that user from consuming a proof.
// It is deliberately in-memory and never logs or returns the session cookie.
function webProofSession(ctx: AppContext, stream = false): string {
  // tRPC overrides SSE cache headers. The exact Caddy production route
  // enforces private/no-store/no-transform for the SSE response.
  if (!stream) ctx.c?.header("Cache-Control", "private, no-store");
  const origin = ctx.c?.req.header("origin");
  const fetchSite = ctx.c?.req.header("sec-fetch-site");
  let configuredOrigin: string;
  try {
    const site = new URL(process.env.SITE_URL ?? "https://semelsavunma.com");
    if (site.protocol !== "https:" && !(site.protocol === "http:" && !env.isProd &&
      ["localhost", "127.0.0.1", "[::1]"].includes(site.hostname))) throw new Error();
    if (site.username || site.password) throw new Error();
    configuredOrigin = site.origin;
    // The production private SSE edge rule exists only on the .com ingress.
    // A stale/alternate SITE_URL must not accidentally expose a receipt stream
    // through legacy API hosts that do not carry the exact no-store rule.
    if (stream && env.isProd && configuredOrigin !== "https://semelsavunma.com") throw new Error();
  } catch {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "WEB_NOTIFICATION_PROOF_ORIGIN" });
  }
  // Same-origin EventSource GET may not contain Origin. Require Fetch Metadata
  // and the SSE Accept header, plus the canonical request origin, in that case.
  const permitted = stream
    ? ctx.c?.req.method === "GET" && ctx.c.req.header("accept") === "text/event-stream" &&
      fetchSite === "same-origin" && (origin === undefined || origin === configuredOrigin)
    : ctx.c?.req.method === "POST" && origin === configuredOrigin &&
      (fetchSite === undefined || fetchSite === "same-origin");
  if (!permitted || ctx.origin !== configuredOrigin)
    throw new TRPCError({ code: "FORBIDDEN", message: "WEB_NOTIFICATION_PROOF_ORIGIN" });
  const token = getCookie(ctx.c, sessionCookieName(env.appSlug));
  if (!token || token.length > 4096)
    throw new TRPCError({ code: "FORBIDDEN", message: "WEB_NOTIFICATION_PROOF_SESSION" });
  return createHmac("sha256", proofKey).update(token).digest("hex");
}

function findProof(owner: string, session: string, input: z.infer<typeof webProofScope>) {
  const proof = webProofs.get(owner);
  if (proof && proof.expiry <= Date.now()) webProofs.delete(owner);
  return proof && proof.expiry > Date.now() && proof.scope === session &&
    proof.tab === input.tab && proof.id === input.id ? proof : undefined;
}

export const adminCommunicationRouter = router({
  startWebNotificationProof: adminProcedure.input(webProofStart).mutation(({ ctx, input }) => {
    const session = webProofSession(ctx);
    const now = Date.now();
    for (const [owner, item] of webProofs) if (item.expiry <= now) webProofs.delete(owner);
    if (webProofs.has(ctx.user.id) || webProofs.size >= WEB_PROOF_MAX)
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "WEB_NOTIFICATION_PROOF_BUSY" });
    const id = randomUUID();
    const streamAllowed = streamEnabled();
    webProofs.set(ctx.user.id, { id, tab: input.tab, scope: session, expiry: now + WEB_PROOF_TTL, receipt: null, streaming: false, streamAllowed });
    return { id, streamEnabled: streamAllowed };
  }),
  readWebNotificationProof: adminProcedure.input(webProofScope).mutation(({ ctx, input }) => {
    const proof = findProof(ctx.user.id, webProofSession(ctx), input);
    if (!proof || proof.receipt !== null || proof.streaming) return { received: false as const };
    // An acknowledgment must include this fresh nonce, emitted only by the read
    // response. Merely knowing the start ID is not evidence of browser receipt.
    proof.receipt = randomUUID();
    return { received: true as const, receipt: proof.receipt };
  }),
  // One-shot SSE diagnostic. The stream has no caller text, recipient,
  // persistent queue, or events from the application. It emits at most one
  // receipt and closes; any duplicate reader is refused. No polling required.
  streamWebNotificationProof: adminProcedure.input(webProofScope).subscription(({ ctx, input, signal }) => {
    if (!streamEnabled()) throw new TRPCError({ code: "FORBIDDEN", message: "WEB_NOTIFICATION_PROOF_STREAM_DISABLED" });
    const session = webProofSession(ctx, true);
    const proof = findProof(ctx.user.id, session, input);
    if (!proof?.streamAllowed || proof.receipt !== null || proof.streaming || signal?.aborted)
      throw new TRPCError({ code: "FORBIDDEN", message: "WEB_NOTIFICATION_PROOF_STREAM" });
    proof.streaming = true;
    return (async function* () {
      // A short, bounded delay exercises asynchronous delivery after connection.
      await new Promise<void>(resolve => setTimeout(resolve, 100));
      if (signal?.aborted || findProof(ctx.user.id, session, input) !== proof || proof.receipt !== null) return;
      proof.receipt = randomUUID();
      yield { received: true as const, receipt: proof.receipt };
    })();
  }),
  acknowledgeWebNotificationProof: adminProcedure.input(webProofAck).mutation(({ ctx, input }) => {
    const proof = findProof(ctx.user.id, webProofSession(ctx), input);
    if (!proof?.receipt || proof.receipt !== input.receipt) return { acknowledged: false };
    // Keep a short cooldown until expiry, but consume the proof immediately.
    proof.id = "";
    proof.receipt = null;
    return { acknowledged: true };
  }),

  overview: adminProcedure.query(async ({ ctx }) => {
    try {
      const schedulerAvailable = canRunCommunicationScheduler();
      return { canManage: isSuperAdmin(ctx.user.id), ...(await listCommunication()), schedulerAvailable,
        schedulerEnabled: schedulerAvailable && await communicationSchedulerEnabled() };
    } catch { throw unavailable(); }
  }),
  processDraft: adminProcedure.input(processDraftScope).query(async ({ ctx, input }) => {
    // account keys the browser cache, never authorizes a different owner.
    if (input.account !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
    ctx.c?.header("Cache-Control", "private, no-store");
    try { return await readCommunicationProcessDraft(ctx.user.id); }
    catch { throw unavailable(); }
  }),
  saveProcessDraft: adminProcedure.input(processDraftChange).mutation(async ({ ctx, input }) => {
    if (input.account !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
    let result;
    try { result = await changeCommunicationProcessDraft(ctx.user.id, input.revision, input.draft); }
    catch { throw unavailable(); }
    if (!result) throw new TRPCError({ code: "CONFLICT", message: "COMMUNICATION_DRAFT_CHANGED" });
    return result;
  }),
  simulate: superAdminProcedure.input(previewInput).mutation(async ({ ctx, input }) => {
    try {
      await auditCommunication(ctx.user.id, { kind: "simulation", ...input });
      return { ...getCommunicationTemplate(input.locale, input.model), delivered: false as const };
    } catch { throw unavailable(); }
  }),
  plan: superAdminProcedure.input(planInput).mutation(async ({ ctx, input }) => {
    checkDate(input.dueAt);
    try { return await createCommunicationPlan(input, ctx.user.id); }
    catch { throw unavailable(); }
  }),
  setScheduler: superAdminProcedure.input(schedulerSwitchInput).mutation(async ({ ctx, input }) => {
    if (!canRunCommunicationScheduler()) throw new TRPCError({code:"PRECONDITION_FAILED",message:"COMMUNICATION_SCHEDULER_OFF"});
    try { await setCommunicationScheduler(input.enabled,ctx.user.id); }
    catch { throw unavailable(); }
    return { enabled:input.enabled };
  }),
  planProbe: superAdminProcedure.input(scheduleProbeInput).mutation(async ({ ctx, input }) => {
    if (!canRunCommunicationScheduler()) throw new TRPCError({code:"PRECONDITION_FAILED",message:"COMMUNICATION_SCHEDULER_OFF"});
    checkDate(input.dueAt);
    let result;
    try { result = await planCommunicationProbe(new Date(input.dueAt).toISOString(),ctx.user.id); }
    catch { throw unavailable(); }
    if (!result) throw new TRPCError({code:"PRECONDITION_FAILED",message:"COMMUNICATION_SCHEDULER_OFF"});
    return result;
  }),
  setPlanState: superAdminProcedure.input(planStatusInput).mutation(async ({ ctx, input }) => {
    let changed;
    try { changed = await changeCommunicationPlan(input.id, input.status, ctx.user.id); }
    catch { throw unavailable(); }
    if (!changed) throw new TRPCError({ code: "CONFLICT", message: "COMMUNICATION_PLAN_STATE" });
    return { changed: true as const };
  }),
  probe: superAdminProcedure.mutation(async ({ ctx }) => {
    const now = Date.now();
    if (busy || nextProbe > now) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "COMMUNICATION_COOLDOWN" });
    busy = true;
    nextProbe = now + 30_000;
    try {
      const results = await probeCommunicationTransports();
      await auditCommunication(ctx.user.id, { kind: "transportChecked", results });
      return { results, delivered: false as const };
    } catch { throw unavailable(); }
    finally { busy = false; }
  }),
});
