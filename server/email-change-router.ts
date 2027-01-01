// Procédures tRPC du changement d'adresse e-mail (lot DM).
//
// Point de raccordement dans server/routers.ts : une seule ligne
//   emailChange: emailChangeRouter,
// dans `appRouter`. Aucune autre modification du routeur partagé.
//
// Le routeur reste mince : il vérifie l'authentification récente, appelle le
// service et traduit les échecs en TRPCError lisibles. Il ne renvoie JAMAIS le
// jeton : le lien de confirmation ne part que vers la nouvelle boîte.
import { compare } from "bcryptjs";
import { z } from "zod";
import { db } from "./_core/db";
import { env } from "./_core/env";
import { protectedProcedure, router } from "./_core/trpc";
import * as q from "./db";
import { users } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import {
  EMAIL_CHANGE_TTL_MINUTES,
  cancelEmailChangeRequest,
  confirmEmailChange,
  emailChangeTrpcError,
  requestEmailChange,
} from "./services/email-change";
import { emailChangeConfirmUrl, emailChangeOrigin } from "./email-change-origin";
import { emailChangeMail, sendEmailChangeMail } from "./services/email-change-mail";

/**
 * Preuve d'identité récente : le mot de passe actuel est comparé au hash du
 * compte connecté. Sans mot de passe (compte lié à un fournisseur), la
 * confirmation est refusée plutôt que contournée : on ne modifie jamais un
 * lien fournisseur implicitement.
 */
async function verifyRecentAuth(userId: string, password: string): Promise<boolean> {
  const [row] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!row?.passwordHash) return false;
  try {
    return await compare(password, row.passwordHash);
  } catch {
    return false;
  }
}

export const emailChangeRouter = router({
  /** État de la demande en attente du compte connecté (jamais le jeton). */
  status: protectedProcedure.query(async ({ ctx }) => {
    const pending = await q.listPendingEmailChange(ctx.user.id);
    return { pending };
  }),

  /**
   * Demande le changement : exige le mot de passe actuel (authentification
   * récente) et la confirmation de la nouvelle adresse. Renvoie seulement
   * l'échéance ; le jeton part par courrier vers la nouvelle boîte.
   */
  request: protectedProcedure
    .input(z.object({
      newEmail: z.string().trim().min(3).max(254),
      confirmEmail: z.string().trim().min(3).max(254),
      /** Mot de passe actuel : preuve d'authentification récente. */
      currentPassword: z.string().min(1).max(200).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const recentAuth = input.currentPassword
        ? await verifyRecentAuth(ctx.user.id, input.currentPassword)
        : false;
      const result = await requestEmailChange({
        userId: ctx.user.id,
        currentEmail: ctx.user.email,
        newEmail: input.newEmail,
        confirmEmail: input.confirmEmail,
        recentAuth,
      });
      if (!result.ok) throw emailChangeTrpcError(result.reason);

      // Le lien de confirmation pointe vers l'écran de compte ; il n'est
      // jamais renvoyé au client HTTP. L'origine vient de la configuration du
      // site, jamais de l'en-tête Host de la requête.
      const origin = emailChangeOrigin({
        configured: process.env.SITE_URL,
        requestOrigin: typeof ctx.origin === "string" ? ctx.origin : null,
        isProduction: env.isProd,
      });
      const confirmUrl = emailChangeConfirmUrl(origin, result.token);
      const mail = emailChangeMail({
        kind: "confirm",
        to: result.targetEmail,
        locale: ctx.user.locale,
        minutes: EMAIL_CHANGE_TTL_MINUTES,
        newEmail: result.targetEmail,
        confirmUrl,
      });
      const delivery = await sendEmailChangeMail(mail);
      if (!delivery.sent) {
        await cancelEmailChangeRequest({ userId: ctx.user.id, requestId: result.requestId });
        throw emailChangeTrpcError("mail-not-sent");
      }

      try {
        await q.writeAudit({
          actorId: ctx.user.id,
          actorEmail: ctx.user.email,
          action: "email.change.requested",
          entity: "user",
          entityId: ctx.user.id,
          after: { requestId: result.requestId, expiresAt: result.expiresAt.toISOString() },
        });
      } catch {
        // Le journal ne doit jamais bloquer une action de compte.
      }
      return { ok: true as const, requestId: result.requestId, expiresAt: result.expiresAt.toISOString() };
    }),

  /**
   * Confirme le changement avec le jeton reçu par courrier. Le compte
   * connecté doit être celui de la demande : un lien ouvert dans un autre
   * compte est refusé (FORBIDDEN) sans rien modifier.
   */
  confirm: protectedProcedure
    .input(z.object({ token: z.string().min(20).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const result = await confirmEmailChange({ userId: ctx.user.id, token: input.token });
      if (!result.ok) throw emailChangeTrpcError(result.reason);

      const notice = emailChangeMail({
        kind: "notice",
        to: result.previousEmail,
        locale: ctx.user.locale,
        previousEmail: result.previousEmail,
        newEmail: result.email,
      });
      // L'avertissement de l'ancienne adresse ne bloque pas la confirmation :
      // il est tenté, son échec est journalisé sans le jeton.
      const delivery = await sendEmailChangeMail(notice);
      if (!delivery.sent) console.warn("email.change.notice_not_sent");

      try {
        await q.writeAudit({
          actorId: ctx.user.id,
          actorEmail: ctx.user.email,
          action: "email.change.confirmed",
          entity: "user",
          entityId: ctx.user.id,
          before: { email: result.previousEmail },
          after: {
            email: result.email,
            requestId: result.requestId,
            revokedSessions: result.revokedSessions,
            noticeSent: delivery.sent,
          },
        });
      } catch {
        // Journal facultatif : ne bloque jamais la confirmation.
      }
      return {
        ok: true as const,
        email: result.email,
        previousEmail: result.previousEmail,
        revokedSessions: result.revokedSessions,
        noticeSent: delivery.sent,
      };
    }),
});

export type EmailChangeRouter = typeof emailChangeRouter;
