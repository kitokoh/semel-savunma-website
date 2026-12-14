import type { Context as HonoContext } from "hono";
import { db } from "./db";
import { authProvider } from "./auth";

// tRPC request context. Carries the Hono context (for cookie writes in auth
// mutations), the db handle, and the resolved user (null if anonymous).
export async function createContext(c: HonoContext) {
  const user = await authProvider().getSession(c);
  // Origine publique de la requête : sert à composer l adresse de retour à
  // déclarer chez un fournisseur d identité (Google, Facebook…).
  const proto = c.req.header("x-forwarded-proto") ?? new URL(c.req.url).protocol.replace(":", "");
  const host = c.req.header("x-forwarded-host") ?? c.req.header("host");
  const origin = host ? `${proto}://${host}` : new URL(c.req.url).origin;
  return { c, db, user, origin };
}

export type AppContext = Awaited<ReturnType<typeof createContext>>;
