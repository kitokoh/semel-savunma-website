import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "./_core/trpc";
import { superAdminProcedure } from "./permissions";
import * as store from "./client-push-storage";
import { sendPushToUser } from "./services/fcm";

const draft = z.object({
  id: z.uuid(), recipient: z.uuid(),
  title: z.string().trim().min(1).max(70),
  body: z.string().trim().min(1).max(220),
}).strict();

export const clientPushRouter = router({
  inbox: protectedProcedure.query(({ ctx }) => store.inbox(ctx.user.id)),
  acknowledge: protectedProcedure.input(z.object({
    id: z.uuid(), event: z.enum(["received", "tap", "read"]),
  }).strict()).mutation(({ ctx, input }) => store.acknowledge(ctx.user.id, input.id, input.event)),
  preference: protectedProcedure.query(({ ctx }) => store.subscribed(ctx.user.id)),
  subscribe: protectedProcedure.input(z.boolean())
    .mutation(({ ctx, input }) => store.subscribe(ctx.user.id, input)),
  audience: superAdminProcedure.input(z.string().trim().max(100))
    .query(({ input }) => store.audience({ search: input })),
  history: superAdminProcedure.query(() => store.history()),
  send: superAdminProcedure.input(draft).mutation(async ({ ctx, input }) => {
    if (!await store.claim({ ...input, author: ctx.user.id })) {
      throw new TRPCError({ code: "CONFLICT" });
    }
    // Recheck at dispatch, independently of the previously displayed list.
    if (!(await store.audience({ id: input.recipient })).length) {
      await store.finish(input.id, "ineligible", 0, 0);
      return "ineligible";
    }
    const result = await sendPushToUser(input.recipient, {
      title: input.title, body: input.body, data: { kind: "announcement", dispatchId: input.id },
    });
    const status = result.sent ? (result.failed ? "partial" : "accepted")
      : result.configured && !result.failed ? "ineligible" : "failed";
    await store.finish(input.id, status, result.sent, result.failed);
    return status;
  }),
});
