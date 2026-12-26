import { isIP } from "node:net";
import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";
import { and, desc, eq, gte, lt } from "drizzle-orm";
import { z } from "zod";
import { db } from "./_core/db";
import { router } from "./_core/trpc";
import { superAdminProcedure } from "./permissions";
import { loginSecurityEvents } from "../drizzle/schema";

export const LOGIN_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/** A user-agent can contain arbitrarily supplied private text. Store only a fixed family. */
export function agentFamily(value: unknown): string {
  if (typeof value !== "string" || value.length > 512) return "Other";
  if (/Edg(?:e|A|iOS)?\//.test(value)) return "Edge";
  if (/(?:Firefox|FxiOS)\//.test(value)) return "Firefox";
  if (/(?:Chrome|CriOS)\//.test(value)) return "Chrome";
  if (/Safari\//.test(value)) return "Safari";
  return "Other";
}

/** Exact, explicitly configured proxy peer only. Never accept chains or fallback headers. */
export function trustedClientIp(peer: unknown, forwarded: unknown, configured: unknown): string | null {
  if (typeof configured !== "string" || !isIP(configured) || configured === "127.0.0.1" || configured === "::1" || configured.startsWith("::ffff:127.")) return null;
  if (peer !== configured || typeof forwarded !== "string" || !isIP(forwarded) || forwarded.includes("%")) return null;
  return forwarded;
}
function directPeer(request: Context | undefined): string | undefined {
  try { return request ? getConnInfo(request).remote.address : undefined; } catch { return undefined; }
}
export async function recordPasswordLogin(userId: string, request?: Context) {
  try {
    // Method is a server constant. Proxy IP collection is disabled by default.
    await db.insert(loginSecurityEvents).values({
      userId, method: "password", agentFamily: agentFamily(request?.req.header("user-agent")), trustedIp: trustedClientIp(directPeer(request), request?.req.header("x-forwarded-for"), process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER),
    });
  } catch {
    // Never log the bound values or change the outcome of an already successful login.
    console.warn("login.security.audit unavailable");
  }
}

const queryInput = z.object({
  userId: z.uuid(), from: z.iso.datetime().optional(), until: z.iso.datetime().optional(),
  offset: z.number().int().min(0).max(100_000).default(0),
}).refine(input => !input.from || !input.until || input.from < input.until);

export function retainedWindow(now: Date, from?: string, until?: string) {
  const oldest = now.getTime() - LOGIN_RETENTION_MS;
  return {
    from: new Date(from ? Math.max(oldest, Date.parse(from)) : oldest),
    until: new Date(until ? Math.min(now.getTime(), Date.parse(until)) : now.getTime()),
  };
}
export const loginSecurityAuditRouter = router({
  list: superAdminProcedure.input(queryInput).query(async ({ ctx, input }) => {
    ctx.c?.header("Cache-Control", "private, no-store");
    const { from, until } = retainedWindow(new Date(), input.from, input.until);
    const rows = await db.select({
      id: loginSecurityEvents.id, occurredAt: loginSecurityEvents.occurredAt,
      method: loginSecurityEvents.method, agentFamily: loginSecurityEvents.agentFamily, trustedIp: loginSecurityEvents.trustedIp,
    }).from(loginSecurityEvents).where(and(eq(loginSecurityEvents.userId, input.userId),
      gte(loginSecurityEvents.occurredAt, from), lt(loginSecurityEvents.occurredAt, until)))
      .orderBy(desc(loginSecurityEvents.occurredAt), desc(loginSecurityEvents.id)).limit(51).offset(input.offset);
    return { rows: rows.slice(0, 50), nextOffset: rows.length > 50 ? input.offset + 50 : null };
  }),
});
