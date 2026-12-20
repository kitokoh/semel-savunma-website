import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { integrationSettings } from "../drizzle/schema";
import { adminProcedure, router } from "./_core/trpc";
import type { db as appDb } from "./_core/db";
import {
  advanceInboundCaseInput, createInboundCaseInput, inboundBoard, inboundCaseLimit,
  type InboundBoard, type InboundCase,
} from "@shared/admin-inbound-requests";
import type { z } from "zod";

const rowKey = "admin.inbound-support.v1";
const empty = (): InboundBoard => ({ revision: null, cases: [] });
type InboundDb = Pick<typeof appDb, "select" | "insert" | "update">;

export class InboundCaseConflict extends Error {}
export class InboundCaseCapacity extends Error {}
export class InboundCaseMissing extends Error {}

type BoardStore = {
  read(): Promise<InboundBoard>;
  compareAndSwap(expected: string | null, value: InboundBoard): Promise<boolean>;
};

export function inboundCaseStore(database: InboundDb): BoardStore {
  return {
    async read() {
      const [row] = await database.select({ settings: integrationSettings.settings })
        .from(integrationSettings).where(eq(integrationSettings.provider, rowKey)).limit(1);
      if (!row) return empty();
      const value = inboundBoard.parse({
        revision: row.settings.revision,
        cases: JSON.parse(row.settings.cases ?? ""),
      });
      if (value.revision === null) throw new Error("Invalid inbound board revision");
      return value;
    },
    async compareAndSwap(expected, value) {
      const checked = inboundBoard.parse(value);
      if (checked.revision === null || checked.revision === expected) throw new Error("Invalid inbound board write");
      const settings = { revision: checked.revision, cases: JSON.stringify(checked.cases) };
      // Only one dedicated row, without actor/contact identifiers or provider secrets.
      const written = expected === null
        ? await database.insert(integrationSettings).values({ provider: rowKey, settings })
          .onConflictDoNothing({ target: integrationSettings.provider })
          .returning({ key: integrationSettings.provider })
        : await database.update(integrationSettings).set({ settings, updatedAt: new Date() })
          .where(and(eq(integrationSettings.provider, rowKey), sql`${integrationSettings.settings}->>'revision' = ${expected}`))
          .returning({ key: integrationSettings.provider });
      return written.length === 1;
    },
  };
}

export function inboundCaseOperations(store: BoardStore, uuid: () => string = randomUUID, now = () => new Date()) {
  async function change(expected: string | null, apply: (existing: InboundCase[]) => InboundCase[]) {
    const board = await store.read();
    if (board.revision !== expected) throw new InboundCaseConflict();
    const next = inboundBoard.parse({ revision: uuid(), cases: apply(board.cases) });
    if (!(await store.compareAndSwap(expected, next))) throw new InboundCaseConflict();
    return next;
  }
  return {
    list: () => store.read(),
    create: ({ revision, kind }: z.infer<typeof createInboundCaseInput>) => change(revision, cases => {
      let kept = cases;
      if (cases.length === inboundCaseLimit) {
        const oldestDone = cases.filter(item => item.state === "done")
          .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.id.localeCompare(b.id))[0];
        if (!oldestDone) throw new InboundCaseCapacity();
        kept = cases.filter(item => item.id !== oldestDone.id);
      }
      const at = now().toISOString();
      return [{ id: uuid(), kind, state: "new", createdAt: at, updatedAt: at }, ...kept];
    }),
    advance: ({ revision, id, state }: z.infer<typeof advanceInboundCaseInput>) => change(revision, cases => {
      const current = cases.find(item => item.id === id);
      if (!current) throw new InboundCaseMissing();
      if ((current.state === "new" && state === "inProgress") || (current.state === "inProgress" && state === "done")) {
        const observed = now().toISOString();
        const at = observed > current.updatedAt ? observed : current.updatedAt;
        return cases.map(item => item.id === id ? { ...item, state, updatedAt: at } : item);
      }
      throw new InboundCaseConflict();
    }),
  };
}

async function guarded<T>(fn: () => Promise<T>) {
  try { return await fn(); }
  catch (error) {
    if (error instanceof InboundCaseConflict) throw new TRPCError({ code: "CONFLICT", message: "The board changed." });
    if (error instanceof InboundCaseCapacity) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The board is full." });
    if (error instanceof InboundCaseMissing) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found." });
    // Do not pass DB/internal details into external diagnostics or client errors.
    throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "The board is unavailable." });
  }
}

export const inboundRequestsRouter = router({
  list: adminProcedure.output(inboundBoard).query(({ ctx }) =>
    guarded(() => inboundCaseOperations(inboundCaseStore(ctx.db)).list())),
  create: adminProcedure.input(createInboundCaseInput).output(inboundBoard).mutation(({ ctx, input }) =>
    guarded(() => inboundCaseOperations(inboundCaseStore(ctx.db)).create(input))),
  advance: adminProcedure.input(advanceInboundCaseInput).output(inboundBoard).mutation(({ ctx, input }) =>
    guarded(() => inboundCaseOperations(inboundCaseStore(ctx.db)).advance(input))),
});
