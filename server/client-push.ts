import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "./_core/trpc";
import { isSuperAdmin, superAdminProcedure } from "./permissions";
import * as store from "./client-push-storage";
import { sendPushToUser } from "./services/fcm";

const draft = z.object({
  id: z.uuid(), recipient: z.uuid(),
  title: z.string().trim().min(1).max(70),
  body: z.string().trim().min(1).max(220),
}).strict();

const campaign = draft.omit({ recipient: true }).extend({
  productCode: z.string().trim().min(1).max(80).optional(),
  recipients: z.array(z.uuid().transform(value => value.toLowerCase())).min(1).max(25)
    .refine(ids => new Set(ids).size === ids.length),
  scheduledAt: z.iso.datetime().optional(),
});

async function deliver(input: z.infer<typeof draft>) {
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
}

let busy = false;
export async function runPushQueue() {
  if (busy) return;
  busy = true;
  try {
    for (let i = 0; i < 25; i++) {
      const now = new Date();
      const row = await store.takeNext(now);
      if (!row) break;
      if (!row.author || !isSuperAdmin(row.author) || !row.scheduledAt ||
          now.getTime() - row.scheduledAt.getTime() > 24 * 3600_000) {
        await store.finish(row.id, "cancelled", 0, 0);
        continue;
      }
      if (row.productCode && !await store.activeProduct(row.productCode)) {
        await store.finish(row.id, "cancelled", 0, 0);
        continue;
      }
      await deliver(row);
    }
  } catch {
    // Never automatically retry a claimed dispatch with an unknown outcome.
    console.warn("client_push.queue_interrupted");
  } finally {
    busy = false;
  }
}

if (process.env.NODE_ENV === "production") {
  setInterval(() => void runPushQueue(), 30_000).unref();
}

export const clientPushRouter = router({
  scheduled: superAdminProcedure.query(() => store.scheduled()),
  cancel: superAdminProcedure.input(z.uuid()).mutation(({ctx,input}) => store.cancel(input, ctx.user.id)),
  campaign: superAdminProcedure.input(campaign).mutation(async ({ctx,input}) => {
    const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : new Date();
    if (input.scheduledAt && scheduledAt.getTime() <= Date.now()) {
      throw new TRPCError({code:"BAD_REQUEST"});
    }
    if (input.productCode && !await store.activeProduct(input.productCode)) {
      throw new TRPCError({code:"BAD_REQUEST"});
    }
    await store.enqueue({...input, scheduledAt}, ctx.user.id);
    if (!input.scheduledAt) void runPushQueue();
    return input.recipients.length;
  }),
  inbox: protectedProcedure.query(({ ctx }) => store.inbox(ctx.user.id)),
  acknowledge: protectedProcedure.input(z.object({
    id: z.string().trim().min(1).max(160), event: z.enum(["received", "tap", "read"]),
  }).strict()).mutation(({ ctx, input }) => store.acknowledge(ctx.user.id, input.id, input.event)),
  preference: protectedProcedure.query(({ ctx }) => store.subscribed(ctx.user.id)),
  subscribe: protectedProcedure.input(z.boolean())
    .mutation(({ ctx, input }) => store.subscribe(ctx.user.id, input)),
  // Consentement commercial explicite et révocable (#141).
  marketingConsent: protectedProcedure.query(({ ctx }) => store.marketingConsent(ctx.user.id)),
  setMarketingConsent: protectedProcedure.input(z.boolean())
    .mutation(({ ctx, input }) => store.setMarketingConsent(ctx.user.id, input)),
  audience: superAdminProcedure.input(z.string().trim().max(100))
    .query(({ input }) => store.audience({ search: input })),
  history: superAdminProcedure.query(() => store.history()),
  devices: superAdminProcedure.query(() => store.devices()),
  send: superAdminProcedure.input(draft).mutation(async ({ ctx, input }) => {
    if (!await store.claim({ ...input, author: ctx.user.id })) {
      throw new TRPCError({ code: "CONFLICT" });
    }
    return deliver(input);
  }),
});
