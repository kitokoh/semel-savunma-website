import { randomUUID } from "node:crypto";
import { deliverBulletin } from "./services/stock-bulletin-delivery";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, router } from "./_core/trpc";
import { isSuperAdmin } from "./permissions";
import {
  bulletinLocale,
  bulletinOptInInput,
  bulletinSchedule,
  bulletinScope,
  bulletinSnapshot,
  bulletinDraft,
  bulletinSlotKey,
  nextBulletinRun,
} from "@shared/stock-bulletin";
import {
  buildBulletinSnapshot,
  cancelBulletinRun,
  listBulletinOptIns,
  listBulletinRecipients,
  listBulletinRuns,
  readBulletinSchedule,
  recordBulletinRun,
  saveBulletinOptIn,
  saveBulletinSchedule,
  unsubscribeBulletin,
} from "./stock-bulletin-storage";
import { bulletinOrigin, sendBulletinTo } from "./services/stock-bulletin-send";
import { buildStockBulletinXlsx, stockBulletinFilename } from "./services/stock-bulletin-xlsx";

const scheduleInput = z.strictObject({
  schedule: bulletinSchedule,
  scope: bulletinScope,
  enabled: z.boolean(),
});

const previewInput = z.strictObject({
  scope: bulletinScope,
  locale: bulletinLocale,
});

const sendInput = z.strictObject({
  scope: bulletinScope,
  locale: bulletinLocale,
  sendId: z.uuid().optional(),
  subject: z.string().trim().min(1).max(300).regex(/^[^\r\n]+$/).optional(),
  body: z.string().trim().min(1).max(50000).optional(),
  /** Envoi de test vers une seule adresse autorisée. */
  testTo: z.email().max(254).optional(),
});

function unavailable() {
  return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "BULLETIN_UNAVAILABLE" });
}

export const stockBulletinRouter = router({
  overview: adminProcedure.query(async ({ ctx }) => {
    try {
      const [optIns, schedule, runs] = await Promise.all([
        listBulletinOptIns(),
        readBulletinSchedule(),
        listBulletinRuns(),
      ]);
      const recipients = optIns.filter((r) => r.unsubscribedAt === null && !r.excluded);
      return {
        canManage: isSuperAdmin(ctx.user.id),
        optIns,
        recipients: recipients.length,
        schedule,
        runs,
        origin: bulletinOrigin(),
      };
    } catch {
      throw unavailable();
    }
  }),

  preview: adminProcedure.input(previewInput).query(async ({ input }) => {
    try {
      const snapshot = await buildBulletinSnapshot(input.scope, bulletinOrigin(), input.locale);
      const draft = bulletinDraft(input.locale, snapshot, input.scope);
      const recipients = await listBulletinRecipients(input.scope.campaignId);
      return { snapshot, draft, sendId: randomUUID(), recipients: recipients.length };
    } catch {
      throw unavailable();
    }
  }),

  exportXlsx: adminProcedure.input(previewInput).mutation(async ({ input }) => {
    try {
      const snapshot = await buildBulletinSnapshot(input.scope, bulletinOrigin(), input.locale);
      const buffer = buildStockBulletinXlsx(snapshot, { locale: input.locale, showQuantities: input.scope.showQuantities });
      return {
        filename: stockBulletinFilename(snapshot.generatedAt),
        base64: buffer.toString("base64"),
        generatedAt: snapshot.generatedAt,
        rows: snapshot.rows.length,
      };
    } catch {
      throw unavailable();
    }
  }),

  saveOptIn: adminProcedure.input(bulletinOptInInput).mutation(async ({ input }) => {
    try {
      return await saveBulletinOptIn(input);
    } catch {
      throw unavailable();
    }
  }),

  unsubscribe: adminProcedure.input(z.strictObject({ email: z.email().max(254) })).mutation(async ({ input }) => {
    try {
      const changed = await unsubscribeBulletin(input.email);
      if (!changed) throw new TRPCError({ code: "NOT_FOUND", message: "BULLETIN_OPT_IN_NOT_FOUND" });
      return { unsubscribed: true as const };
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw unavailable();
    }
  }),

  saveSchedule: adminProcedure.input(scheduleInput).mutation(async ({ ctx, input }) => {
    if (!isSuperAdmin(ctx.user.id)) throw new TRPCError({ code: "FORBIDDEN" });
    try {
      return await saveBulletinSchedule({ ...input, actorId: ctx.user.id });
    } catch {
      throw unavailable();
    }
  }),

  send: adminProcedure.input(sendInput).mutation(async ({ ctx, input }) => {
    if (!isSuperAdmin(ctx.user.id)) throw new TRPCError({ code: "FORBIDDEN" });
    try {
      const snapshot = await buildBulletinSnapshot(input.scope, bulletinOrigin(), input.locale);
      if (!snapshot.rows.length) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "BULLETIN_EMPTY" });
      const draft = bulletinDraft(input.locale, snapshot, input.scope);
      const subject = input.subject ?? draft.subject;
      const body = input.body ? input.body + "\n\n" + draft.body : draft.body;

      if (input.testTo) {
        const outcome = await sendBulletinTo({
          to: input.testTo,
          locale: input.locale,
          snapshot,
          scope: input.scope,
          subject,
          body,
        });
        if (!outcome.sent) throw new TRPCError({ code: "BAD_GATEWAY", message: "BULLETIN_SEND_FAILED" });
        return { sent: 1, failed: 0, test: true as const };
      }

      const recipients = await listBulletinRecipients(input.scope.campaignId);
      if (recipients.length === 0) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "BULLETIN_NO_RECIPIENTS" });
      }
      const slotKey = "manual:" + (input.sendId ?? snapshot.generatedAt.slice(0, 16));
      const run = await recordBulletinRun({
        slotKey,
        generatedAt: new Date(snapshot.generatedAt),
        subject,
        body,
        audience: recipients.length,
        sent: 0,
        failed: 0,
        trigger: "manual",
        status: "sending",
        actorId: ctx.user.id,
      });
      if (!run) throw new TRPCError({ code: "CONFLICT", message: "BULLETIN_ALREADY_SENT" });

      const totals = await deliverBulletin({
        runId: run.id, recipients, snapshot, scope: input.scope,
        locale: input.locale, subject: input.subject, intro: input.body,
      });
      return { ...totals, test: false as const };
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw unavailable();
    }
  }),

  cancelRun: adminProcedure.input(z.strictObject({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    if (!isSuperAdmin(ctx.user.id)) throw new TRPCError({ code: "FORBIDDEN" });
    try {
      const changed = await cancelBulletinRun(input.id);
      if (!changed) throw new TRPCError({ code: "CONFLICT", message: "BULLETIN_RUN_NOT_CANCELLABLE" });
      return { cancelled: true as const };
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw unavailable();
    }
  }),
});

/** Exposé pour les tests : prochaine échéance d'une planification. */
export function nextRunFor(schedule: Parameters<typeof nextBulletinRun>[0], after: Date) {
  return nextBulletinRun(schedule, after);
}

export { bulletinSlotKey, bulletinSnapshot };
