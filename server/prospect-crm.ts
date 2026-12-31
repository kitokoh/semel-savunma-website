import { TRPCError } from "@trpc/server";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { adminProcedure, router } from "./_core/trpc";
import type { AppContext } from "./_core/context";

const contact = z.strictObject({ viewerId:z.uuid(), contactId:z.uuid() });
const stages = ["new","reviewed","follow_up","closed"] as const;
const edit = contact.extend({ revision:z.number().int().positive() });
const change = z.discriminatedUnion("action", [
  edit.extend({ action:z.literal("share"), colleagueId:z.uuid().nullable() }),
  edit.extend({ action:z.literal("link"), customerId:z.uuid().nullable() }),
  edit.extend({ action:z.literal("stage"), stage:z.enum(stages) }),
]);

function guard(ctx: AppContext, viewerId:string) {
  if (ctx.user?.id !== viewerId) throw new TRPCError({code:"FORBIDDEN"});
  ctx.c.header("Cache-Control","private, no-store");
  return sql`EXISTS(SELECT 1 FROM users actor WHERE actor.id=${viewerId} AND actor.role='admin')`;
}
const key = (id:string) => sql`(SELECT lower(btrim(email)) FROM prospect_contacts WHERE id=${id})`;
// Exact, unambiguous match only. No order, price, permission or campaign data leaves this lookup.
const candidate = sql`(SELECT (array_agg(u.id))[1] FROM users u WHERE lower(btrim(u.email))=p.email_key
  AND u.role='user' AND NOT EXISTS(SELECT 1 FROM inventory_access a WHERE a.user_id=u.id)
  HAVING count(*)=1)`;
const denied = () => new TRPCError({code:"CONFLICT",message:"Refresh the case."});

// One statement commits both the change and its attribution. Never write the email key into the log.
function audit(actor:string, action:string) {
  return sql`INSERT INTO audit_log(actor_id,entity,entity_id,action,"after")
    SELECT ${actor}, 'prospect_case', id::text, ${"crm."+action},
      jsonb_build_object('owner',owner_id,'colleague',colleague_id,'customer',customer_id,
        'stage',stage,'revision',revision) FROM changed RETURNING entity_id`;
}

export const prospectCrmRouter = router({
  detail: adminProcedure.input(contact).query(async ({ctx,input}) => {
    const actor=ctx.user.id, active=guard(ctx,input.viewerId);
    const {rows} = await ctx.db.execute<{ id:string|null; owner:boolean; colleague:string|null;
      linked:boolean; candidate:string|null; stage:typeof stages[number]; revision:number }>(sql`
      SELECT p.id,p.owner_id=${actor} AS owner,p.colleague_id AS colleague,
        p.customer_id IS NOT NULL AS linked,
        CASE WHEN p.owner_id=${actor} AND p.customer_id IS NULL THEN ${candidate} END AS candidate,
        p.stage,p.revision
      FROM prospect_contacts c LEFT JOIN prospect_cases p ON p.email_key=lower(btrim(c.email))
      WHERE c.id=${input.contactId} AND ${active}
        AND (p.id IS NULL OR p.owner_id=${actor} OR p.colleague_id=${actor})`);
    const record = rows[0];
    if (!record) throw new TRPCError({code:"FORBIDDEN"});
    if (!record.id) return { ...input, record:null, admins:[], history:[] };
    const admins = record.owner ? (await ctx.db.execute<{id:string; label:string}>(sql`
      SELECT id,COALESCE(NULLIF(btrim(name),''),email) AS label FROM users
      WHERE role='admin' AND id<>${actor} AND ${active} ORDER BY label,id LIMIT 250`)).rows : [];
    const history = (await ctx.db.execute<{at:string; action:string; actor:string; revision:number}>(sql`
      SELECT a.created_at AS at,a.action,COALESCE(NULLIF(btrim(u.name),''),u.email,'—') AS actor,
        (a."after"->>'revision')::int AS revision
      FROM audit_log a JOIN prospect_cases p ON p.id::text=a.entity_id LEFT JOIN users u ON u.id=a.actor_id
      WHERE a.entity='prospect_case' AND p.id=${record.id} AND ${active}
        AND (p.owner_id=${actor} OR p.colleague_id=${actor}) ORDER BY revision DESC LIMIT 10`)).rows;
    return { ...input, record, admins, history };
  }),

  claim: adminProcedure.input(contact).mutation(async ({ctx,input}) => {
    const actor=ctx.user.id, active=guard(ctx,input.viewerId);
    const result=await ctx.db.execute(sql`WITH changed AS (
      INSERT INTO prospect_cases(email_key,owner_id)
      SELECT lower(btrim(email)),${actor} FROM prospect_contacts WHERE id=${input.contactId}
        AND btrim(email)<>'' AND ${active}
      ON CONFLICT(email_key) DO NOTHING RETURNING *)
      ${audit(actor,"claim")}`);
    if (!result.rows.length) throw denied();
    return {ok:true};
  }),

  change: adminProcedure.input(change).mutation(async ({ctx,input}) => {
    const actor=ctx.user.id, active=guard(ctx,input.viewerId);
    let assignment, condition;
    if (input.action==="share") {
      assignment=sql`colleague_id=${input.colleagueId}`;
      condition=sql`p.owner_id=${actor} AND p.colleague_id IS DISTINCT FROM ${input.colleagueId}::uuid
        AND (${input.colleagueId}::uuid IS NULL OR EXISTS(
          SELECT 1 FROM users WHERE id=${input.colleagueId} AND role='admin' AND id<>${actor}))`;
    } else if (input.action==="link") {
      assignment=sql`customer_id=${input.customerId}`;
      condition=sql`p.owner_id=${actor} AND p.customer_id IS DISTINCT FROM ${input.customerId}::uuid
        AND (${input.customerId}::uuid IS NULL OR ${candidate}=${input.customerId}::uuid)`;
    } else {
      assignment=sql`stage=${input.stage}`;
      condition=sql`(p.owner_id=${actor} OR p.colleague_id=${actor}) AND p.stage<>${input.stage}`;
    }
    const result=await ctx.db.execute(sql`WITH changed AS (
      UPDATE prospect_cases p SET ${assignment}, revision=p.revision+1, updated_at=now()
      WHERE p.email_key=${key(input.contactId)} AND p.revision=${input.revision} AND ${active} AND ${condition}
      RETURNING p.*)
      ${audit(actor,input.action)}`);
    if (!result.rows.length) throw denied();
    return {ok:true};
  }),
});
