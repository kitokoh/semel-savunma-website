import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { adminProcedure, router } from "./_core/trpc";
import { isSuperAdmin, superAdminProcedure } from "./permissions";
import { parseSentryDsn } from "./sentry-monitoring-envelope";
import { previewSentrySignal, sendSentrySynthetic, sentryRuntimeAllowed } from "./sentry-monitoring";
import { saveSentryDsn, sentryConfig, sentryDailyCap, setSentryEnabled } from "./sentry-monitoring-store";

function unavailable() {
  return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "SENTRY_MONITORING_UNAVAILABLE" });
}

export const sentryMonitoringRouter = router({
  status: adminProcedure.query(async ({ ctx }) => {
    // Never query/expose the project credentials or enabled state to an
    // admin without explicit super-admin privileges.
    const canManage = isSuperAdmin(ctx.user.id);
    const runtimeAllowed = canManage && sentryRuntimeAllowed();
    try {
      const config = canManage ? await sentryConfig() : null;
      const configured = !!config?.destination;
      const armed = !!config?.enabled;
      return { canManage, configured, runtimeAllowed, armed, enabled: runtimeAllowed && configured && armed, dailyCap: sentryDailyCap };
    } catch { throw unavailable(); }
  }),
  configure: superAdminProcedure.input(z.object({ dsn: z.string().trim().min(1).max(200) }).strict()).mutation(async ({ ctx, input }) => {
    if (!parseSentryDsn(input.dsn)) throw new TRPCError({ code: "BAD_REQUEST", message: "SENTRY_DSN_INVALID" });
    try { await saveSentryDsn(ctx.user.id, input.dsn); }
    catch { throw unavailable(); }
    return { configured: true as const, enabled: false as const };
  }),
  clear: superAdminProcedure.input(z.object({ confirmed: z.literal(true) }).strict()).mutation(async ({ ctx }) => {
    try { await saveSentryDsn(ctx.user.id, null); }
    catch { throw unavailable(); }
    return { configured: false as const, enabled: false as const };
  }),
  setEnabled: superAdminProcedure.input(z.object({ enabled: z.boolean(), confirmed: z.boolean() }).strict()).mutation(async ({ ctx, input }) => {
    if (input.enabled && (!input.confirmed || !sentryRuntimeAllowed())) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "SENTRY_EGRESS_NOT_ALLOWED" });
    }
    let updated;
    try { updated = await setSentryEnabled(ctx.user.id, input.enabled); }
    catch { throw unavailable(); }
    if (!updated) throw new TRPCError({ code: "CONFLICT", message: "SENTRY_CONFIGURATION_CHANGED" });
    return { enabled: input.enabled };
  }),
  preview: superAdminProcedure.query(() => previewSentrySignal()),
  test: superAdminProcedure.input(z.object({ confirmed: z.literal(true) }).strict()).mutation(async () => ({
    outcome: await sendSentrySynthetic(),
  })),
});
