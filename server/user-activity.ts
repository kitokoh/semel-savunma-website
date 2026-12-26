import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, router } from "./_core/trpc";
import { isSuperAdmin } from "./permissions";
import { USER_ACTIVITY_EVENTS, USER_ACTIVITY_RETENTION_DAYS } from "@shared/userActivity";
import { listUserActivity } from "./db";

const journalInput = z.strictObject({
  userId: z.uuid().optional(),
  event: z.enum(USER_ACTIVITY_EVENTS).optional(),
  limit: z.number().int().min(1).max(200).optional(),
});

export const userActivityRouter = router({
  /**
   * Login and account-activity journal. Only explicit authentication and account
   * events are stored. A regular administrator sees their own events; the super
   * administrator sees all accounts and may filter by user.
   */
  journal: adminProcedure.input(journalInput.optional()).query(async ({ ctx, input }) => {
    const all = isSuperAdmin(ctx.user.id);
    const requested = input?.userId;
    if (!all && requested && requested !== ctx.user.id) {
      throw new TRPCError({ code: "FORBIDDEN" });
    }
    const rows = await listUserActivity({
      userId: all ? requested : ctx.user.id,
      event: input?.event,
      limit: input?.limit,
    });
    return {
      scope: all ? ("all" as const) : ("self" as const),
      retentionDays: USER_ACTIVITY_RETENTION_DAYS,
      rows,
    };
  }),
});
