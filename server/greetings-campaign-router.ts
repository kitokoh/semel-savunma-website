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
import { buildGreetingsCandidates, readGreetingsCandidateSources } from "./greetings-campaign-candidates";
import { createGreetingsSendService, GreetingsError, memoryLog } from "./services/greetings-campaign-service";

/**
 * Routeur tRPC des campagnes de vœux.
 *
 * Raccordement volontairement minimal : compteurs, aperçu, brouillon en
 * mémoire et test vers la boîte de capture locale. Aucune procédure n'écrit
 * en base et aucune n'autorise un envoi de masse : ce raccordement et
 * l'autorisation d'envoi sont réservés au PM, qui branchera le magasin
 * persistant décrit dans `server/greetings-campaign-draft.ts`.
 */

function unavailable() {
  return new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "GREETINGS_UNAVAILABLE" });
}

function invalid(message: string) {
  return new TRPCError({ code: "BAD_REQUEST", message });
}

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

const databaseCandidates: GreetingsCandidateReader = async () =>
  buildGreetingsCandidates(await readGreetingsCandidateSources());

export function createGreetingsRouter(readCandidates: GreetingsCandidateReader = databaseCandidates) {
  const service = () =>
    createGreetingsSendService({ candidates: (campaignId) => readCandidates(campaignId), log: memoryLog() });

  return router({
    /** Compteurs et phrase de confirmation attendue. Aucun envoi, aucune écriture. */
    overview: adminProcedure.input(z.strictObject({ campaignId: greetingsCampaignId })).query(async ({ input }) => {
      try {
        const recipients = planGreetingsRecipients(await readCandidates(input.campaignId));
        return {
          campaignId: input.campaignId,
          recipients,
          confirmationPhrase: greetingsConfirmationPhrase(input.campaignId, recipients.eligible.length),
        };
      } catch {
        throw unavailable();
      }
    }),

    /** Aperçu des six langues. Aucune remise. */
    preview: adminProcedure.input(draftInput).query(({ input }) => {
      const campaign = greetingsCampaignInput.safeParse(input);
      if (!campaign.success) throw invalid(campaign.error.issues[0]?.message ?? "GREETINGS_INVALID");
      return { messages: renderGreetingsPreview(campaign.data.messages) };
    }),

    /** Mode brouillon : compte les destinataires, ne remet jamais rien. */
    saveDraft: adminProcedure.input(draftInput).mutation(async ({ input }) => {
      const campaign = greetingsCampaignInput.safeParse(input);
      if (!campaign.success) throw invalid(campaign.error.issues[0]?.message ?? "GREETINGS_INVALID");
      try {
        return await service().send({
          campaignId: input.campaignId,
          sender: campaign.data.sender,
          messages: campaign.data.messages,
          mode: "draft",
        });
      } catch (error) {
        if (error instanceof GreetingsError) throw invalid(error.code);
        throw unavailable();
      }
    }),

    /** Test vers la boîte de capture locale, réservé au super-administrateur. */
    testCapture: adminProcedure
      .input(draftInput.extend({ captureTo: z.email().max(254) }))
      .mutation(async ({ ctx, input }) => {
        if (!isSuperAdmin(ctx.user.id)) throw new TRPCError({ code: "FORBIDDEN" });
        const campaign = greetingsCampaignInput.safeParse(input);
        if (!campaign.success) throw invalid(campaign.error.issues[0]?.message ?? "GREETINGS_INVALID");
        try {
          return await service().send({
            campaignId: input.campaignId,
            sender: campaign.data.sender,
            messages: campaign.data.messages,
            mode: "testCapture",
            captureTo: input.captureTo,
          });
        } catch (error) {
          if (error instanceof GreetingsError) throw invalid(error.code);
          throw unavailable();
        }
      }),

    /**
     * Contrôle la phrase de confirmation nominative (campagne + volume).
     * Ne déclenche aucun envoi : l'envoi de masse n'est pas exposé ici.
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
