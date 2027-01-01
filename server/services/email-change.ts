// Changement de sa propre adresse e-mail.
//
// Le service est volontairement hors du routeur : le routeur reste mince
// (une procédure -> un appel), et la logique — unicité, jeton à usage unique,
// expiration, anti-renvoi, révocation des sessions, journal sans secret — est
// testable seule sur une base isolée.
//
// Règles tenues ici :
//   · l'adresse d'origine n'est modifiée qu'au moment de la confirmation ;
//   · aucune écriture de rôle, de mot de passe ni de lien fournisseur ;
//   · le jeton n'est jamais journalisé ni renvoyé par l'API (le lien de
//     confirmation part vers la nouvelle boîte par le service de courrier) ;
//   · toute session active est révoquée à la confirmation, y compris celle
//     qui a demandé le changement.
import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull, lte, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { atomic, db } from "../_core/db";
import { isUniqueViolation } from "../_core/db-errors";
import { authSessions, emailChangeRequests, users } from "../../drizzle/schema";
import { normalizeEmailChangeAddress } from "../../shared/email-change";

/** Durée de vie d'un lien de confirmation. */
export const EMAIL_CHANGE_TTL_MINUTES = 30;
/** Délai minimal entre deux demandes pour un même compte. */
export const EMAIL_CHANGE_RESEND_SECONDS = 60;
/** Délai minimal avant qu'un nouvel envoi puisse partir pour la même adresse cible. */
export const EMAIL_CHANGE_RESEND_SAME_TARGET_SECONDS = 5 * 60;

export type EmailChangeFailure =
  | "invalid"
  | "same-address"
  | "recent-auth"
  | "address-taken"
  | "resend-too-soon"
  | "not-found"
  | "expired"
  | "used"
  | "cancelled"
  | "wrong-account"
  | "mail-not-sent";

export class EmailChangeError extends Error {
  constructor(public readonly reason: EmailChangeFailure) {
    super(reason);
    this.name = "EmailChangeError";
  }
}

export type EmailChangeOutcome =
  | { ok: true; requestId: string; expiresAt: Date }
  | { ok: false; reason: EmailChangeFailure };

/** Le jeton est stocké haché : la base ne contient jamais le lien utilisable. */
export function hashEmailChangeToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Une session encore utilisable est une session non révoquée et non expirée. */
export function isSessionActive(session: { revokedAt: Date | null; expiresAt: Date }, now = new Date()): boolean {
  return !session.revokedAt && session.expiresAt > now;
}

export function isRequestExpired(expiresAt: Date, now = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function emailChangeExpiry(now = new Date()): Date {
  return new Date(now.getTime() + EMAIL_CHANGE_TTL_MINUTES * 60_000);
}

function secondsSince(date: Date, now = new Date()): number {
  return (now.getTime() - date.getTime()) / 1000;
}

/**
 * Vrai si une demande récente (moins de `EMAIL_CHANGE_RESEND_SECONDS`) existe
 * déjà pour ce compte : protège contre le renvoi en rafale et l'énumération
 * d'adresses.
 */
export function isResendThrottled(requests: { createdAt: Date }[], now = new Date()): boolean {
  const last = requests.reduce<Date | null>(
    (acc, row) => (acc === null || row.createdAt > acc ? row.createdAt : acc),
    null,
  );
  return last !== null && secondsSince(last, now) < EMAIL_CHANGE_RESEND_SECONDS;
}

/** Vrai si une demande encore en attente vise déjà cette adresse cible. */
export function hasPendingSameTarget(
  requests: { targetEmail: string; expiresAt: Date; usedAt: Date | null; cancelledAt: Date | null }[],
  target: string,
  now = new Date(),
): boolean {
  return requests.some(
    (row) =>
      row.targetEmail === target &&
      row.usedAt === null &&
      row.cancelledAt === null &&
      !isRequestExpired(row.expiresAt, now),
  );
}

/** Adresse déjà utilisée par un autre compte (la comparaison est faite en minuscules). */
export async function isAddressTaken(target: string, exceptUserId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, target))
    .limit(1);
  return !!row && row.id !== exceptUserId;
}

export type RequestEmailChangeInput = {
  userId: string;
  currentEmail: string;
  newEmail: string;
  /** Confirmation saisie par l'utilisateur (sans espace ni casse). */
  confirmEmail: string;
  /** Vrai si l'utilisateur a prouvé son identité récemment (mot de passe). */
  recentAuth: boolean;
  now?: Date;
};

/**
 * Enregistre une demande et renvoie le jeton en clair au seul appelant
 * autorisé à composer le lien : le service de courrier. Rien d'autre ne le
 * reçoit — la procédure tRPC ne renvoie jamais le jeton.
 */
export async function requestEmailChange(input: RequestEmailChangeInput): Promise<
  | { ok: true; requestId: string; targetEmail: string; token: string; expiresAt: Date }
  | { ok: false; reason: EmailChangeFailure }
> {
  const now = input.now ?? new Date();
  const target = normalizeEmailChangeAddress(input.newEmail);
  const confirmation = normalizeEmailChangeAddress(input.confirmEmail);
  const previous = normalizeEmailChangeAddress(input.currentEmail);
  if (!target || !confirmation || !previous) return { ok: false, reason: "invalid" };
  if (target !== confirmation) return { ok: false, reason: "invalid" };
  if (target === normalizeEmailChangeAddress(input.currentEmail)) return { ok: false, reason: "same-address" };
  if (!input.recentAuth) return { ok: false, reason: "recent-auth" };

  const recent = await db
    .select({ createdAt: emailChangeRequests.createdAt, targetEmail: emailChangeRequests.targetEmail, expiresAt: emailChangeRequests.expiresAt, usedAt: emailChangeRequests.usedAt, cancelledAt: emailChangeRequests.cancelledAt })
    .from(emailChangeRequests)
    .where(and(eq(emailChangeRequests.userId, input.userId),sql`${emailChangeRequests.previousEmail} IS NOT NULL`));
  if (isResendThrottled(recent, now)) return { ok: false, reason: "resend-too-soon" };
  if (hasPendingSameTarget(recent, target, now)) return { ok: false, reason: "resend-too-soon" };

  if (await isAddressTaken(target, input.userId)) return { ok: false, reason: "address-taken" };

  const token = randomBytes(32).toString("hex");
  const requestId = crypto.randomUUID();
  const expiresAt = emailChangeExpiry(now);
  try {
    const [, , [created]] = await atomic(d => [
      d.select({id: users.id}).from(users).where(eq(users.id,input.userId)).for("update"),
      d.update(emailChangeRequests).set({ cancelledAt: now }).where(and(
        eq(emailChangeRequests.targetEmail,target), isNull(emailChangeRequests.usedAt),
        isNull(emailChangeRequests.cancelledAt), lte(emailChangeRequests.expiresAt,now),
      )),
      d.insert(emailChangeRequests).select(sql`
        SELECT ${requestId}::uuid, id, ${target}, ${previous}, NULL::uuid,
          ${hashEmailChangeToken(token)}, ${expiresAt.toISOString()}::timestamptz,
          NULL::timestamptz, NULL::timestamptz, ${now.toISOString()}::timestamptz
        FROM users WHERE id=${input.userId} AND lower(email)=${previous}
          AND NOT EXISTS (SELECT 1 FROM email_change_requests
            WHERE user_id=${input.userId} AND created_at > ${new Date(now.getTime()-1000*EMAIL_CHANGE_RESEND_SECONDS).toISOString()}::timestamptz)
      `).returning({id:emailChangeRequests.id}),
    ] as const);
    if (!created) return {ok:false, reason:"resend-too-soon"};
  } catch (error) {
    // Course entre deux comptes pour la même adresse : la contrainte unique
    // sur `target_email` tranche, et l'utilisateur reçoit un refus lisible.
    if (isUniqueViolation(error)) return { ok: false, reason: "address-taken" };
    throw error;
  }
  return { ok: true, requestId, targetEmail: target, token, expiresAt };
}

export type ConfirmEmailChangeInput = {
  /** Compte actuellement connecté (jamais celui du lien). */
  userId: string;
  token: string;
  now?: Date;
};

export type ConfirmEmailChangeResult =
  | { ok: true; requestId: string; previousEmail: string; email: string; revokedSessions: number }
  | { ok: false; reason: EmailChangeFailure };

/**
 * Confirme le changement : le jeton doit appartenir au compte connecté, être
 * non expiré, non utilisé, non annulé. L'adresse est écrite dans la même
 * opération que la consommation du jeton ; un échec d'unicité laisse
 * l'adresse d'origine intacte et n'utilise pas le jeton.
 */
export async function confirmEmailChange(input: ConfirmEmailChangeInput): Promise<ConfirmEmailChangeResult> {
  const now = input.now ?? new Date();
  const tokenHash = hashEmailChangeToken(input.token);

  const [request] = await db
    .select()
    .from(emailChangeRequests)
    .where(eq(emailChangeRequests.tokenHash, tokenHash))
    .limit(1);
  if (!request) return { ok: false, reason: "not-found" };
  if (request.userId !== input.userId) return { ok: false, reason: "wrong-account" };
  if (request.usedAt) return { ok: false, reason: "used" };
  if (request.cancelledAt) return { ok: false, reason: "cancelled" };
  if (isRequestExpired(request.expiresAt, now)) return { ok: false, reason: "expired" };

  if (!request.previousEmail) return {ok:false,reason:"cancelled"};
  const owner = request.userId;
  const claim = crypto.randomUUID();
  // Only the transaction that consumed this link may mutate the account.
  // Timestamps alone cannot distinguish two requests in the same millisecond.
  const winner = sql`EXISTS (SELECT 1 FROM email_change_requests
    WHERE id=${request.id} AND user_id=${owner} AND confirmation_id=${claim})`;
  try {
    const [[account], [consumed], [changed], revoked] = await atomic(d => [
      d.select({email:users.email}).from(users).where(eq(users.id,owner)).for("update"),
      d.update(emailChangeRequests).set({usedAt:now,confirmationId:claim})
        .where(and(eq(emailChangeRequests.id,request.id),eq(emailChangeRequests.userId,owner),
          eq(emailChangeRequests.tokenHash,tokenHash), isNull(emailChangeRequests.usedAt),
          isNull(emailChangeRequests.cancelledAt), isNull(emailChangeRequests.confirmationId),
          sql`${emailChangeRequests.expiresAt} > greatest(clock_timestamp(), ${now.toISOString()}::timestamptz)`,
          sql`EXISTS (SELECT 1 FROM users WHERE id=${owner} AND lower(email)=${request.previousEmail})`,
        )).returning({id:emailChangeRequests.id}),
      d.update(users).set({email:request.targetEmail})
        .where(and(eq(users.id,owner),winner)).returning({email:users.email}),
      d.update(authSessions).set({revokedAt:now})
        .where(and(eq(authSessions.userId,owner),isNull(authSessions.revokedAt),winner))
        .returning({id:authSessions.id}),
      d.update(emailChangeRequests).set({cancelledAt:now}).where(and(
        eq(emailChangeRequests.userId,owner),isNull(emailChangeRequests.usedAt),
        isNull(emailChangeRequests.cancelledAt),winner)),
    ] as const);
    if (!account || !consumed || !changed) return {ok:false, reason:"cancelled"};
    return {ok:true,requestId:request.id,previousEmail:account.email,
      email:changed.email,revokedSessions:revoked.length};
  } catch (error) {
    if (isUniqueViolation(error)) return {ok:false,reason:"address-taken"};
    throw error;
  }
}

/** Annule une demande en attente (abandon explicite). */
export async function cancelEmailChangeRequest(input: { userId: string; requestId?: string; now?: Date }): Promise<{ cancelled: number }> {
  const now = input.now ?? new Date();
  const conditions = [
    eq(emailChangeRequests.userId, input.userId),
    isNull(emailChangeRequests.usedAt),
    isNull(emailChangeRequests.cancelledAt),
  ];
  if (input.requestId) conditions.push(eq(emailChangeRequests.id, input.requestId));
  const rows = await db
    .update(emailChangeRequests)
    .set({ cancelledAt: now })
    .where(and(...conditions))
    .returning({ id: emailChangeRequests.id });
  return { cancelled: rows.length };
}

/** Traduit une raison d'échec en TRPCError lisible (jamais de détail interne). */
export function emailChangeTrpcError(reason: EmailChangeFailure): TRPCError {
  switch (reason) {
    case "recent-auth":
      return new TRPCError({ code: "UNAUTHORIZED", message: "Confirmez votre mot de passe actuel pour changer d’adresse." });
    case "address-taken":
      return new TRPCError({ code: "CONFLICT", message: "Cette adresse est déjà utilisée par un autre compte." });
    case "resend-too-soon":
      return new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Une demande vient déjà d’être envoyée. Réessayez dans une minute." });
    case "same-address":
      return new TRPCError({ code: "BAD_REQUEST", message: "Cette adresse est déjà celle de votre compte." });
    case "wrong-account":
      return new TRPCError({ code: "FORBIDDEN", message: "Ce lien ne correspond pas à votre compte." });
    case "expired":
      return new TRPCError({ code: "BAD_REQUEST", message: "Ce lien a expiré. Demandez un nouveau changement." });
    case "used":
      return new TRPCError({ code: "BAD_REQUEST", message: "Ce lien a déjà été utilisé." });
    case "cancelled":
      return new TRPCError({ code: "BAD_REQUEST", message: "Cette demande a été annulée." });
    case "not-found":
      return new TRPCError({ code: "NOT_FOUND", message: "Lien de confirmation introuvable." });
    case "mail-not-sent":
      return new TRPCError({ code: "BAD_GATEWAY", message: "Le courrier de confirmation n’a pas pu être envoyé." });
    case "invalid":
    default:
      return new TRPCError({ code: "BAD_REQUEST", message: "Adresse invalide." });
  }
}
