// Second pilote : veille des pièces détachées de défense (NSN).
// Copie fidèle de `admin-agriculture-ted.ts` : même magasin `integration_settings`
// sous un autre identifiant de fournisseur, mêmes garde-fous (super-admin,
// lecture seule par défaut, état borné, aucun envoi).
import { TRPCError } from "@trpc/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { integrationSettings } from "../drizzle/schema";
import { db } from "./_core/db";
import { adminProcedure, router } from "./_core/trpc";
import { isSuperAdmin, superAdminProcedure } from "./permissions";
import {
  dayOf, EMPTY_DEFENSE_STATE, makeDefenseTedRunner, MAX_NOTICES, MAX_RUNS, nextDefenseRunAt,
  TED_DEFENSE_BUYERS, defenseHistory, type DefenseState, type DefenseStore,
} from "./services/defense-parts-ted-runner";

const provider = "defense.parts.ted.daily";
const target = eq(integrationSettings.provider, provider);
const number = z.number().int().nonnegative();
const day = z.string().regex(/^20\d{2}-\d{2}-\d{2}$/);
const publication = z.string().regex(/^(?!0+-)[0-9]{1,8}-20[0-9]{2}$/);
const nsnValue = z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{3}-[0-9]{4}$/);
const runSchema = z.strictObject({
  day, startedAt: number, finishedAt: number.nullable(),
  status: z.enum(["running", "found", "empty", "failed"]),
  count: number.max(MAX_NOTICES), sourceCount: number.max(MAX_NOTICES).nullable(),
  newCount: number.max(MAX_NOTICES),
  failureCode: z.enum(["network", "http", "invalid", "truncated", "interrupted", "paused", "capacity"]).nullable(),
});
const stateSchema = z.strictObject({
  enabled: z.boolean(), version: number, history: z.array(runSchema).max(MAX_RUNS),
  opportunities: z.array(z.strictObject({
    publicationNumber: publication, officialNoticeUrl: z.string().max(100),
    deadline: day, firstSeenAt: number, nsn: z.array(nsnValue).max(12),
  }).refine(x => x.officialNoticeUrl === "https://ted.europa.eu/fr/notice/" + x.publicationNumber + "/html")).max(MAX_NOTICES),
  seen: z.record(publication, z.strictObject({ firstSeenAt: number, deadline: day })),
});
const MAX_STATE_BYTES = 200_000;

const postgresDefenseStore: DefenseStore = {
  async read() {
    const [row] = await db.select({ settings: integrationSettings.settings }).from(integrationSettings).where(target).limit(1);
    if (!row) return EMPTY_DEFENSE_STATE;
    const state = row.settings.state;
    if (typeof state !== "string" || Buffer.byteLength(state, "utf8") > MAX_STATE_BYTES) throw new Error("Invalid defense TED state");
    const parsed = stateSchema.parse(JSON.parse(state));
    if (row.settings.version !== String(parsed.version) || !parsed.version || Object.keys(parsed.seen).length > 2_000) {
      throw new Error("Invalid defense TED state");
    }
    return parsed;
  },
  async compareAndSet(expectedVersion, update) {
    const state = JSON.stringify(update);
    if (Buffer.byteLength(state, "utf8") > MAX_STATE_BYTES || update.version !== expectedVersion + 1) {
      throw new Error("Invalid defense TED state transition");
    }
    const settings = { version: String(update.version), state };
    const rows = expectedVersion === 0
      ? await db.insert(integrationSettings).values({ provider, settings })
        .onConflictDoNothing({ target: integrationSettings.provider }).returning({ provider: integrationSettings.provider })
      : await db.update(integrationSettings).set({ settings, updatedAt: new Date() })
        .where(and(target, sql`${integrationSettings.settings}->>'version' = ${String(expectedVersion)}`))
        .returning({ provider: integrationSettings.provider });
    return rows.length === 1;
  },
};

const runtimeAllowed = () => process.env.DEFENSE_TED_READ_ONLY === "1";
const runTed = makeDefenseTedRunner({
  store: postgresDefenseStore, buyers: TED_DEFENSE_BUYERS, permitted: runtimeAllowed, now: Date.now,
});
let interval: ReturnType<typeof setInterval> | undefined;
export function startDefensePartsTedWorker() {
  if (interval || !runtimeAllowed()) return;
  interval = setInterval(() => void runTed(), 60_000);
  interval.unref();
  void runTed();
}

function fixedError(code: "SERVICE_UNAVAILABLE" | "PRECONDITION_FAILED" | "CONFLICT") {
  return new TRPCError({ code, message: "DEFENSE_TED_" + code });
}
async function read(): Promise<DefenseState> {
  try { return await postgresDefenseStore.read(); }
  catch { throw fixedError("SERVICE_UNAVAILABLE"); }
}

export const defensePartsTedRouter = router({
  status: adminProcedure.query(async ({ ctx }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    const stored = await read();
    const allowed = runtimeAllowed();
    const now = Date.now();
    return {
      state: !allowed ? "blocked" as const : stored.enabled ? "ready" as const : "off" as const,
      enabled: stored.enabled,
      canManage: isSuperAdmin(ctx.user.id),
      nextRunAt: allowed && stored.enabled ? nextDefenseRunAt(stored, now) : null,
      lastRun: defenseHistory(stored, now)[0] ?? null,
    };
  }),
  history: adminProcedure.query(async ({ ctx }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    return defenseHistory(await read(), Date.now());
  }),
  opportunities: adminProcedure.query(async ({ ctx }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    if (!runtimeAllowed()) return [];
    const state = await read();
    const now = Date.now();
    const last = state.history[0];
    return state.enabled && last?.status === "found" && last.finishedAt !== null
      && now - last.finishedAt <= 25 * 3_600_000
      ? state.opportunities.filter(opp => opp.deadline > dayOf(now)) : [];
  }),
  alerts: adminProcedure.input(z.strictObject({ after: number })).query(async ({ ctx, input }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    if (!runtimeAllowed()) return { count: 0, latest: 0 };
    const state = await read();
    if (!state.enabled) return { count: 0, latest: 0 };
    const today = dayOf(Date.now());
    const values = Object.values(state.seen).filter(x => x.deadline > today);
    return {
      count: values.filter(x => x.firstSeenAt > input.after).length,
      latest: Math.max(0, ...values.map(x => x.firstSeenAt)),
    };
  }),
  setEnabled: superAdminProcedure.input(z.strictObject({ enabled: z.boolean() })).mutation(async ({ input }) => {
    if (input.enabled && !runtimeAllowed()) throw fixedError("PRECONDITION_FAILED");
    try {
      for (let retry = 0; retry < 3; retry++) {
        const before = await postgresDefenseStore.read();
        if (before.enabled === input.enabled) return { enabled: input.enabled };
        const after = { ...before, enabled: input.enabled, opportunities: [], version: before.version + 1 };
        if (await postgresDefenseStore.compareAndSet(before.version, after)) return { enabled: input.enabled };
      }
    } catch { throw fixedError("SERVICE_UNAVAILABLE"); }
    throw fixedError("CONFLICT");
  }),
});
