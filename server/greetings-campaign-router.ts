import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { adminProcedure, router } from "./_core/trpc";
import { isSuperAdmin } from "./permissions";
import {
  greetingsCampaignInput,
  greetingsCampaignId,
  greetingsConfirmationPhrase,
  greetingsConfirmationMatches,
  planGreetingsRecipients,
  renderGreetingsPreview,
  type GreetingsCandidate,
} from "@shared/greetings-campaign";
import { approvedInput, dispatchGreetings, dispatchInput, greetingsAudience, reviewGreetings, scheduledOverview, cancelScheduled } from "./services/greetings-dispatch";
import { GreetingsDraftError, readGreetingsDraft, writeGreetingsDraft } from "./greetings-campaign-draft";
import { createGreetingsSendService, GreetingsError, memoryLog } from "./services/greetings-campaign-service";

/**
 * Routeur tRPC des campagnes de vœux.
 *
 * Compteurs agrégés, aperçu des six langues, brouillon privé par
 * administrateur (relu à la réouverture du panneau) et test vers la boîte de
 * capture locale. Seul un super-administrateur peut valider une sélection
 * figée, puis demander explicitement sa remise, par lots bornés.
 *
 * `overview` ne rend que des compteurs et la liste des adresses exclues avec
 * leur motif ; les adresses éligibles ne quittent jamais le serveur.
 */

function unavailable() {
  return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "GREETINGS_UNAVAILABLE" });
}

function invalid(message: string) {
  return new TRPCError({ code: "BAD_REQUEST", message });
}

const campaignContent = z.strictObject({
  sender: greetingsCampaignInput.shape.sender,
  messages: greetingsCampaignInput.shape.messages,
});

const draftInput = z.strictObject({
  campaignId: greetingsCampaignId,
  sender: greetingsCampaignInput.shape.sender,
  messages: greetingsCampaignInput.shape.messages,
});

const confirmInput = z.strictObject({
  campaignId: greetingsCampaignId,
  volume: z.number().int().nonnegative(),
  typed: z.string().min(1).max(200),
});

/** Sources de destinataires : en base en production, simulées en test. */
export type GreetingsCandidateReader = (campaignId: string) => Promise<GreetingsCandidate[]>;

const databaseCandidates: GreetingsCandidateReader = () => greetingsAudience({source:"subscribers"});

export function createGreetingsRouter(readCandidates: GreetingsCandidateReader = databaseCandidates) {
  const service = () =>
    createGreetingsSendService({ candidates: (campaignId) => readCandidates(campaignId), log: memoryLog() });

  return router({
    scheduled: adminProcedure.query(async({ctx})=>{
      if(!isSuperAdmin(ctx.user.id))throw new TRPCError({code:"FORBIDDEN"});
      ctx.c.header("Cache-Control","private, no-store");
      return scheduledOverview(ctx.user.id);
    }),
    cancelScheduled: adminProcedure.input(z.strictObject({id:z.uuid()})).mutation(async({ctx,input})=>{
      if(!isSuperAdmin(ctx.user.id))throw new TRPCError({code:"FORBIDDEN"});
      return cancelScheduled(ctx.user.id,input.id);
    }),
    // POST for both steps. Pasted addresses and content must stay out of URLs.
    reviewAudience: adminProcedure.input(dispatchInput).mutation(async ({ctx,input})=>{
      if (!isSuperAdmin(ctx.user.id)) throw new TRPCError({code:"FORBIDDEN"});
      try { return await reviewGreetings(ctx.user.id,input); }
      catch(e) { if(e instanceof TRPCError) throw e; throw unavailable(); }
    }),
    deliverApproved: adminProcedure.input(approvedInput).mutation(async ({ctx,input})=>{
      if (!isSuperAdmin(ctx.user.id)) throw new TRPCError({code:"FORBIDDEN"});
      try { return await dispatchGreetings(ctx.user.id,input); }
      catch(e) { if(e instanceof TRPCError) throw e; throw unavailable(); }
    }),
    /** Compteurs agrégés et phrase de confirmation attendue. Aucun envoi, aucune écriture. */
    overview: adminProcedure.input(z.strictObject({ campaignId: greetingsCampaignId })).query(async ({ ctx, input }) => {
      try {
        const recipients = planGreetingsRecipients(await readCandidates(input.campaignId));
        return {
          campaignId: input.campaignId,
          eligible: recipients.eligible.length,
          excluded: recipients.excluded,
          deduplicated: recipients.deduplicated,
          duplicates: recipients.duplicates,
          confirmationPhrase: greetingsConfirmationPhrase(input.campaignId, recipients.eligible.length),
          canManage: isSuperAdmin(ctx.user.id),
          captureAllowed: process.env.VDS_MAIL_ENABLED !== "true" && process.env.NODE_ENV !== "production",
        };
      } catch {
        throw unavailable();
      }
    }),

    /** Aperçu des six langues. Aucune remise. */
    preview: adminProcedure.input(campaignContent).query(({ input }) => {
      const campaign = greetingsCampaignInput.safeParse({ sender: input.sender, messages: input.messages });
      if (!campaign.success) throw invalid(campaign.error.issues[0]?.message ?? "GREETINGS_INVALID");
      return { messages: renderGreetingsPreview(campaign.data.messages) };
    }),

    /** Brouillon privé du compte connecté : relu à la réouverture, jamais partagé. */
    readDraft: adminProcedure.input(z.strictObject({ campaignId: greetingsCampaignId })).query(async ({ ctx, input }) => {
      try {
        return await readGreetingsDraft(ctx.user.id, input.campaignId);
      } catch (error) {
        if (error instanceof GreetingsDraftError) throw invalid(error.code);
        throw unavailable();
      }
    }),

    /** Enregistre le brouillon du compte connecté. Aucune remise. */
    storeDraft: adminProcedure.input(draftInput).mutation(async ({ ctx, input }) => {
      const campaign = greetingsCampaignInput.safeParse({ sender: input.sender, messages: input.messages });
      if (!campaign.success) throw invalid(campaign.error.issues[0]?.message ?? "GREETINGS_INVALID");
      try {
        return await writeGreetingsDraft(ctx.user.id, {
          campaignId: input.campaignId,
          sender: campaign.data.sender,
          messages: campaign.data.messages,
        });
      } catch (error) {
        if (error instanceof GreetingsDraftError) throw invalid(error.code);
        throw unavailable();
      }
    }),

    /** Mode brouillon : compte les destinataires, ne remet jamais rien. */
    saveDraft: adminProcedure.input(draftInput).mutation(async ({ input }) => {
      const campaign = greetingsCampaignInput.safeParse({ sender: input.sender, messages: input.messages });
      if (!campaign.success) throw invalid(campaign.error.issues[0]?.message ?? "GREETINGS_INVALID");
      try {
        const outcome = await service().send({
          campaignId: input.campaignId,
          sender: campaign.data.sender,
          messages: campaign.data.messages,
          mode: "draft",
        });
        // Retour agrégé : aucun destinataire, aucune livraison.
        return { status: outcome.status, recipients: outcome.status === "draft" ? outcome.recipients : 0 };
      } catch (error) {
        if (error instanceof GreetingsError) throw invalid(error.code);
        throw unavailable();
      }
    }),

    /** Test vers la boîte de capture locale, réservé au super-administrateur. */
    testCapture: adminProcedure
      .input(draftInput.extend({ captureTo: z.email().max(254), captureLocale: greetingsCampaignInput.shape.messages.keyof().optional() }))
      .mutation(async ({ ctx, input }) => {
        if (!isSuperAdmin(ctx.user.id) || process.env.VDS_MAIL_ENABLED === "true" || process.env.NODE_ENV === "production")
          throw new TRPCError({ code: "FORBIDDEN" });
        const campaign = greetingsCampaignInput.safeParse({ sender: input.sender, messages: input.messages });
        if (!campaign.success) throw invalid(campaign.error.issues[0]?.message ?? "GREETINGS_INVALID");
        try {
          const outcome = await service().send({
            campaignId: input.campaignId,
            sender: campaign.data.sender,
            messages: campaign.data.messages,
            mode: "testCapture",
            captureTo: input.captureTo,
            captureLocale: input.captureLocale,
          });
          // Retour agrégé : la boîte de capture et l'identifiant du message
          // restent côté serveur.
          if (outcome.status === "sent") {
            return { status: outcome.status, sent: outcome.sent, failed: outcome.failed };
          }
          if (outcome.status === "duplicate") {
            return { status: outcome.status, sent: outcome.sent, failed: 0 };
          }
          return { status: outcome.status, sent: 0, failed: 0 };
        } catch (error) {
          if (error instanceof GreetingsError) throw invalid(error.code);
          throw unavailable();
        }
      }),

    /**
     * Contrôle la phrase de confirmation nominative (campagne + volume).
     * Ne déclenche aucun envoi. La remise utilise une sélection signée distincte.
     */
    confirm: adminProcedure.input(confirmInput).mutation(async ({ input }) => {
      const recipients = planGreetingsRecipients(await readCandidates(input.campaignId));
      const matched = input.volume === recipients.eligible.length &&
        greetingsConfirmationMatches(input.typed, input.campaignId, recipients.eligible.length);
      return {
        matched,
        volume: recipients.eligible.length,
        phrase: greetingsConfirmationPhrase(input.campaignId, recipients.eligible.length),
        sent: 0,
      };
    }),
  });
}

export const greetingsCampaignRouter = createGreetingsRouter();
