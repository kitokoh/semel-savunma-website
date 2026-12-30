import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { router, protectedProcedure, adminProcedure, middleware } from "./_core/trpc";
import { assertWritesAllowed } from "./services/maintenance-guard";
import * as partner from "./services/distributor-program";

const maintenance = middleware(async ({ type, path, next }) => {
  if (type === "mutation") await assertWritesAllowed(path);
  return next();
});
const admin = adminProcedure.use(maintenance);
const customer = protectedProcedure.use(maintenance);
const zone = z.string().trim().toUpperCase().regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/).max(48);
const duration = z.number().int().min(1).max(3650);
const version = z.string().trim().min(1).max(64);
const decision = z.object({ proposalId: z.uuid() }).strict();

function visibleState(state: string, until: string, decisionDate: string | null, days: number) {
  if (state === "proposed" && Date.parse(until) <= Date.now()) return "expired";
  if (state === "accepted" && decisionDate && Date.parse(decisionDate) + days * 86400000 <= Date.now()) return "expired";
  return state;
}

export const distributorRouter = router({
  mine: customer.query(async ({ctx}) => {
    const customerId = ctx.user.id;
    const [progress, rows] = await Promise.all([
      partner.distributorProgress({ customerId }),
      partner.listDistributorProposalsForCustomer(customerId),
    ]);
    const offers = rows.filter(r => r.customerId === customerId).reverse().map(r => ({
      id: r.id, terms: r.terms, validUntil: r.validUntil, decidedAt: r.decidedAt,
      state: visibleState(r.state, r.validUntil, r.decidedAt ?? null, r.terms.durationDays),
    }));
    return { progress, offers };
  }),
  accept: customer.input(decision.extend({
    acceptedVersion: version, acceptedZoneCode: zone, acceptedDurationDays: duration,
  })).mutation(async ({ctx, input}) => {
    const result = await partner.acceptDistributorProposal({
      ...input, actorId: ctx.user.id, actorEmail: ctx.user.email, now: new Date().toISOString(),
    });
    return { ok: result.ok };
  }),
  decline: customer.input(decision).mutation(async ({ctx, input}) => {
    const result = await partner.declineDistributorProposal({
      ...input, actorId: ctx.user.id, actorEmail: ctx.user.email, now: new Date().toISOString(),
    });
    return { ok: result.ok };
  }),
  overview: admin.query(async () => {
    const settings = await partner.readDistributorSettings();
    const offers = (await partner.listDistributorProposals()).reverse().map(r => ({
      id: r.id, email: r.customerEmail, zone: r.zoneCode, version: r.termsVersion,
      state: visibleState(r.state, r.validUntil.toISOString(), r.decidedAt?.toISOString() ?? null, r.durationDays),
    }));
    return { settings, offers };
  }),
  settings: admin.input(z.object({
    threshold: z.number().int().min(1).max(50),
    periodDays: z.number().int().min(30).max(1095),
    benefitsApproved: z.boolean(),
  }).strict()).mutation(({ctx,input}) => partner.saveDistributorSettings({
    ...input, actorId: ctx.user.id, actorEmail: ctx.user.email,
  })),
  issue: admin.input(z.object({
    email: z.email().max(254), zone, label: z.string().trim().min(1).max(120),
    version, duration, exclusive: z.boolean(), daysValid: z.number().int().min(1).max(365),
    commitment: z.string().trim().min(1).max(2000), discount: z.number().min(0).max(60),
  }).strict()).mutation(async ({ctx,input}) => {
    const now = new Date();
    const result = await partner.issueDistributorProposal({
      customerEmail: input.email, issuedBy: ctx.user.id, issuedByEmail: ctx.user.email,
      validUntil: new Date(now.getTime() + input.daysValid * 86400000).toISOString(),
      terms: {
        version: input.version, startsAt: now.toISOString(), durationDays: input.duration,
        zone: { code: input.zone, label: input.label, exclusive: input.exclusive },
        commitment: input.commitment,
        benefits: input.discount ? [{ kind:"offer_discount", label: input.discount + "%", discountPercent: input.discount }] : [],
      },
      requireEligibility: true,
    });
    return { ok: result.ok, error: result.ok ? null : result.error };
  }),
  history: admin.input(decision).query(({input}) => partner.listProposalHistory(input.proposalId)),
  revoke: admin.input(decision.extend({reason:z.string().trim().min(1).max(500)}))
    .mutation(async ({ctx,input}) => {
      const result = await partner.revokeDistributorProposal({
        ...input, actorId: ctx.user.id, actorEmail: ctx.user.email, now: new Date().toISOString(),
      });
      if (!result.ok) throw new TRPCError({code:"CONFLICT"});
      return { ok:true };
    }),
});

// No automatic grants. Maintenance pauses expiration processing as well.
// The conditional SQL update prevents duplicate notices across replicas.
let timer: ReturnType<typeof setInterval> | undefined;
export function startDistributorExpiryWorker() {
  if (process.env.NODE_ENV !== "production" || timer) return;
  let busy = false;
  timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await assertWritesAllowed("distributor.expire");
      await partner.expireDistributorTerms(new Date().toISOString());
    } catch (error) {
      if (!(error instanceof TRPCError && error.code === "PRECONDITION_FAILED")) {
        console.warn("distributor.expiry unavailable");
      }
    } finally {
      busy = false;
    }
  }, 15 * 60 * 1000);
  timer.unref();
}
