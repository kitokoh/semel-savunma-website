import { randomUUID } from "node:crypto";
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
const webProofStart = z.strictObject({ tab: z.uuidv4() });
const webProofScope = webProofStart.extend({ id: z.uuidv4() });
const webProofs = new Map<string, { id: string; tab: string; expiry: number; read: boolean }>();

function findProof(owner: string, input: z.infer<typeof webProofScope>) {
  const proof = webProofs.get(owner);
  if (proof && proof.expiry <= Date.now()) webProofs.delete(owner);
  return proof && proof.expiry > Date.now() && proof.tab === input.tab && proof.id === input.id ? proof : undefined;
}

export const adminCommunicationRouter = router({
  startWebNotificationProof: adminProcedure.input(webProofStart).mutation(({ ctx, input }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    const now = Date.now();
    for (const [owner, item] of webProofs) if (item.expiry <= now) webProofs.delete(owner);
    if (webProofs.has(ctx.user.id) || webProofs.size >= WEB_PROOF_MAX)
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "WEB_NOTIFICATION_PROOF_BUSY" });
    const id = randomUUID();
    webProofs.set(ctx.user.id, { id, tab: input.tab, expiry: now + WEB_PROOF_TTL, read: false });
    return { id };
  }),
  readWebNotificationProof: adminProcedure.input(webProofScope).mutation(({ ctx, input }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    const proof = findProof(ctx.user.id, input);
    if (!proof || proof.read) return { received: false };
    proof.read = true;
    return { received: true };
  }),
  acknowledgeWebNotificationProof: adminProcedure.input(webProofScope).mutation(({ ctx, input }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    const proof = findProof(ctx.user.id, input);
    if (!proof?.read) return { acknowledged: false };
    // Keep a short cooldown until expiry, but consume the proof immediately.
    proof.id = "";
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
