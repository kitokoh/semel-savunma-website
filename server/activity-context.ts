import { getConnInfo } from "@hono/node-server/conninfo";
import { isIP } from "node:net";
import { normalizeActivityIp, normalizeActivityUserAgent } from "../shared/userActivity";

export function trustedActivityIp(peer: unknown, forwarded: unknown, configured: unknown): string | null {
  if (typeof configured !== "string" || isIP(configured) === 0 || configured === "127.0.0.1" || configured === "::1") return null;
  if (peer !== configured || typeof forwarded !== "string" || forwarded.includes(",") || isIP(forwarded) === 0 || forwarded.includes("%")) return null;
  return normalizeActivityIp(forwarded);
}

export function activityIp(ctx: { c?: { req?: { header?: (name: string) => string | undefined } } }): string | null {
  const c = ctx.c;
  const header = c?.req?.header;
  if (!c || typeof header !== "function") return null;
  try {
    const peer = getConnInfo(c as never).remote.address;
    return trustedActivityIp(peer, header.call(c.req, "x-forwarded-for"), process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER);
  } catch {
    return null;
  }
}

export function activityUserAgent(ctx: { c?: { req?: { header?: (name: string) => string | undefined } } }): string | null {
  try {
    return normalizeActivityUserAgent(ctx.c?.req?.header?.("user-agent"));
  } catch {
    return null;
  }
}
