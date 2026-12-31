import { TRPCError } from "@trpc/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { publicActivityGrants as grants } from "../drizzle/schema";
import { readConsentFromCookie } from "../client/src/lib/cookieConsent";
import { protectedProcedure, adminProcedure, router } from "./_core/trpc";
import type { AppContext } from "./_core/context";
import { isSuperAdmin } from "./permissions";

const identity = z.strictObject({ viewerId: z.uuid() });
const event = z.discriminatedUnion("kind", [
  identity.extend({ kind: z.literal("product_view"), productId: z.uuid() }),
  identity.extend({ kind: z.literal("search") }),
  identity.extend({ kind: z.literal("request_open") }),
]);

function check(ctx: AppContext, viewerId: string) {
  if (viewerId !== ctx.user?.id) throw new TRPCError({ code: "FORBIDDEN" });
  ctx.c.header("Cache-Control", "private, no-store");
  return readConsentFromCookie(ctx.c.req.header("cookie") ?? "");
}

export const storefrontActivityRouter = router({
  permission: protectedProcedure.input(identity).query(async ({ ctx, input }) => {
    const proof = check(ctx, input.viewerId);
    if (!proof?.activityReceipt) return false;
    const [row] = await ctx.db.select({ ok: sql<boolean>`true` }).from(grants).where(and(
      eq(grants.userId, ctx.user.id), eq(grants.grantId, proof.activityReceipt),
      eq(grants.savedAt, new Date(proof.savedAt))));
    return !!row;
  }),

  consent: protectedProcedure.input(identity.extend({ enable: z.boolean() })).mutation(async ({ ctx, input }) => {
    const proof = check(ctx, input.viewerId);
    if (!input.enable) {
      // Withdrawal erases this user's optional events, never the security log.
      await ctx.db.delete(grants).where(eq(grants.userId, ctx.user.id));
      return false;
    }
    if (!proof?.activityReceipt || Date.now() - proof.savedAt > 300_000)
      throw new TRPCError({ code: "BAD_REQUEST" });
    const values = { grantId: proof.activityReceipt, savedAt: new Date(proof.savedAt) };
    const result = await ctx.db.insert(grants).values({ ...values, userId: ctx.user.id })
      .onConflictDoUpdate({ target: grants.userId, set: values, setWhere: sql`${grants.savedAt} < excluded.saved_at` })
      .returning({ userId: grants.userId });
    if (!result.length) throw new TRPCError({ code: "CONFLICT" });
    return true;
  }),

  record: protectedProcedure.input(event).mutation(async ({ ctx, input }) => {
    const proof = check(ctx, input.viewerId);
    if (!proof?.activityReceipt) return false;
    const productId = input.kind === "product_view" ? input.productId : null;
    // One statement binds the grant to the live session, receipt and consent date.
    // No URL, query string, field value, address or device data is accepted.
    const result = await ctx.db.execute(sql`
      WITH allowed AS (
        SELECT user_id FROM public_activity_grants
        WHERE user_id = ${ctx.user.id} AND grant_id = ${proof.activityReceipt}
          AND saved_at = ${new Date(proof.savedAt).toISOString()}::timestamptz
          AND saved_at > now() - interval '180 days' FOR SHARE
      )
      INSERT INTO public_activity_events(user_id,kind,product_id)
        SELECT user_id, ${input.kind}, ${productId}::uuid FROM allowed
        WHERE (${productId}::uuid IS NULL OR EXISTS (SELECT 1 FROM products WHERE id=${productId} AND active))
          AND NOT EXISTS (SELECT 1 FROM public_activity_events e WHERE e.user_id=allowed.user_id
            AND e.kind=${input.kind} AND e.product_id IS NOT DISTINCT FROM ${productId}::uuid
            AND e.created_at > now() - interval '5 seconds')
          AND (SELECT count(*) FROM public_activity_events e WHERE e.user_id=allowed.user_id
            AND e.created_at > now() - interval '1 minute') < 30
        RETURNING id`);
    return result.rows.length > 0;
  }),

  list: adminProcedure.input(identity.extend({
    userId: z.uuid().optional(),
    kind: z.enum(["product_view","search","request_open"]).optional(),
    from: z.iso.datetime({offset:true}).optional(), before: z.iso.datetime({offset:true}).optional(),
    cursor: z.uuid().optional(), limit: z.number().int().min(1).max(50).default(25),
  }).refine(i => !i.from || !i.before || Date.parse(i.from) < Date.parse(i.before)))
    .query(async ({ctx,input}) => {
      check(ctx, input.viewerId);
      const all = isSuperAdmin(ctx.user.id);
      if (!all && input.userId && input.userId !== ctx.user.id) throw new TRPCError({code:"FORBIDDEN"});
      const account = all ? input.userId : ctx.user.id;
      const result = await ctx.db.execute<{id:string; email:string; kind:"product_view"|"search"|"request_open"; code:string|null; at:string}>(sql`
        WITH visible AS NOT MATERIALIZED (
          SELECT e.id,e.user_id,e.kind,e.product_id,e.created_at FROM public_activity_events e
          WHERE e.created_at >= now() - interval '30 days'
            AND EXISTS(SELECT 1 FROM users WHERE id=${ctx.user.id} AND role='admin')
            ${account ? sql`AND e.user_id=${account}` : sql``}
            ${input.kind ? sql`AND e.kind=${input.kind}` : sql``}
            ${input.from ? sql`AND e.created_at >= ${input.from}::timestamptz` : sql``}
            ${input.before ? sql`AND e.created_at < ${input.before}::timestamptz` : sql``}
        )
        SELECT e.id,u.email,e.kind,p.code,e.created_at AS at FROM visible e JOIN users u ON u.id=e.user_id
        LEFT JOIN products p ON p.id=e.product_id
        ${input.cursor ? sql`WHERE (e.created_at,e.id) < (SELECT created_at,id FROM visible WHERE id=${input.cursor})` : sql``}
        ORDER BY e.created_at DESC,e.id DESC LIMIT ${input.limit+1}`);
      return { viewerId:ctx.user.id, rows: result.rows.slice(0,input.limit),
        next:result.rows.length>input.limit ? result.rows[input.limit-1].id : null };
    }),
});
