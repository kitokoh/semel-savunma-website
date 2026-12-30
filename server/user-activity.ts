import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, router } from "./_core/trpc";
import { isSuperAdmin } from "./permissions";
import { USER_ACTIVITY_EVENTS, USER_ACTIVITY_RETENTION_DAYS } from "@shared/userActivity";
import { listUserActivity } from "./db";

const journalInput = z.strictObject({
  // Scope the browser query cache to the viewer. Authority always comes from the session.
  viewerId: z.uuid().optional(),
  userId: z.uuid().optional(),
  event: z.enum(USER_ACTIVITY_EVENTS).optional(),
  limit: z.number().int().min(1).max(200).optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  before: z.iso.datetime({ offset: true }).optional(),
  afterId: z.uuid().optional(),
}).refine(({ from, before }) => !from || !before || Date.parse(from) < Date.parse(before), {
  message: "Invalid activity period",
});

export const userActivityRouter = router({
  /**
   * Login and account-activity journal. Only explicit authentication and account
   * events are stored. A regular administrator sees their own events; the super
   * administrator sees all accounts and may filter by user.
   */
  journal: adminProcedure.input(journalInput.optional()).query(async ({ ctx, input }) => {
    if (input?.viewerId && input.viewerId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN" });
    const all = isSuperAdmin(ctx.user.id);
    const requested = input?.userId;
    if (!all && requested && requested !== ctx.user.id) {
      throw new TRPCError({ code: "FORBIDDEN" });
    }
    const limit = input?.limit ?? 100;
    const rows = await listUserActivity({
      userId: all ? requested : ctx.user.id,
      event: input?.event,
      limit: limit + 1,
      ...(input?.from ? { from: input.from } : {}),
      ...(input?.before ? { before: input.before } : {}),
      ...(input?.afterId ? { afterId: input.afterId } : {}),
    });
    const page = rows.slice(0, limit);
    return {
      selection: input?.viewerId ? input : undefined,
      scope: all ? ("all" as const) : ("self" as const),
      retentionDays: USER_ACTIVITY_RETENTION_DAYS,
      rows: page,
      nextCursor: rows.length > limit ? page.at(-1)?.id ?? null : null,
    };
  }),
});
