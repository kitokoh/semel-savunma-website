import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  greetingsCampaignId,
  greetingsCampaignInput,
  greetingsConfirmation,
  planGreetingsRecipients,
  renderGreetingsPreview,
  type GreetingsCandidate,
  type GreetingsConfirmation,
  type GreetingsDelivery,
  type GreetingsMessages,
  type GreetingsRecipients,
  type GreetingsSendOutcome,
} from "@shared/greetings-campaign";
import { captureGreetingsTransport, type GreetingsTransport } from "./greetings-campaign-transport";

/**
 * Préparation d'une campagne de vœux : brouillon, aperçu, comptes de
 * destinataires, test vers la capture locale et envoi confirmé.
 *
 * Le service ne connaît ni Resend ni aucun fournisseur externe : il ne parle
 * qu'à un transport injecté, par défaut la boîte de capture locale. Les
 * accès aux données sont injectés de la même façon, ce qui permet de tester
 * toute la chaîne sans base et sans réseau.
 */

export type GreetingsClock = () => Date;

export type GreetingsTransportRecord = GreetingsDelivery & { campaignId: string };

export type GreetingsTransportLog = {
  /** Adresses déjà servies, par campagne : la double validation ne renvoie rien. */
  has(campaignId: string, email: string): Promise<boolean>;
  record(entry: GreetingsTransportRecord): Promise<void>;
  /** Exclusions relues juste avant l'envoi (désinscriptions, refus). */
  exclusions?(campaignId: string): Promise<ReadonlySet<string>>;
};

export type GreetingsDependencies = {
  now?: GreetingsClock;
  transport?: GreetingsTransport;
  log?: GreetingsTransportLog;
  /** Adresses candidates, relues au moment de chaque contrôle. */
  candidates: (campaignId: string) => Promise<GreetingsCandidate[]>;
};

export type GreetingsErrorCode =
  | "GREETINGS_INVALID"
  | "GREETINGS_CONFIRMATION_REQUIRED"
  | "GREETINGS_VOLUME_CHANGED"
  | "GREETINGS_CAPTURE_REQUIRED"
  | "GREETINGS_CAPTURE_FORBIDDEN"
  | "GREETINGS_NO_RECIPIENT"
  | "GREETINGS_TRANSPORT_NOT_CONFIGURED"
  | "GREETINGS_TRANSPORT_FAILED";

export class GreetingsError extends Error {
  constructor(readonly code: GreetingsErrorCode, message?: string) {
    super(message ?? code);
  }
}

/**
 * Adresse de la boîte de capture : locale, jamais un tiers. Le test de
 * campagne ne part que vers une adresse non routable, quel que soit le
 * destinataire saisi par l'opérateur.
 */
const CAPTURE_ADDRESS = z.email().max(254).regex(
  /@(?:[a-z0-9-]+\.)*example\.(?:test|invalid|com)$/i,
  "GREETINGS_CAPTURE_FORBIDDEN",
);

function parseCampaign(input: { sender: unknown; messages: unknown }) {
  const parsed = greetingsCampaignInput.safeParse(input);
  if (!parsed.success) throw new GreetingsError("GREETINGS_INVALID", parsed.error.issues[0]?.message);
  return parsed.data;
}

/** Un identifiant de campagne est technique : minuscules, chiffres, tirets. */
function parseCampaignId(value: string) {
  const parsed = greetingsCampaignId.safeParse(value);
  if (!parsed.success) throw new GreetingsError("GREETINGS_INVALID", "GREETINGS_CAMPAIGN_ID");
  return parsed.data;
}

export type GreetingsSendRequest = {
  campaignId: string;
  sender: ReturnType<typeof greetingsCampaignInput.parse>["sender"];
  messages: GreetingsMessages;
  mode: "draft" | "testCapture" | "send";
  /** Obligatoire pour `testCapture` : boîte de capture, jamais un tiers. */
  captureTo?: string;
  /** Langue du message de test ; par défaut le français. */
  captureLocale?: "fr" | "tr" | "en" | "ar" | "ru" | "uk";
  confirmation?: GreetingsConfirmation;
  /** Clé d'un même clic : rejouée, elle ne renvoie rien. */
  idempotencyKey?: string;
};

export type GreetingsSendService = {
  send(request: GreetingsSendRequest): Promise<GreetingsSendOutcome>;
  recipients(campaignId: string): Promise<GreetingsRecipients>;
};

/**
 * `draft` ne remet rien, `testCapture` remet un seul message à la boîte de
 * capture, `send` remet aux éligibles après confirmation nominative et
 * nouveau contrôle des exclusions.
 */
export function createGreetingsSendService(deps: GreetingsDependencies): GreetingsSendService {
  const now = deps.now ?? (() => new Date());
  const transport = deps.transport ?? captureGreetingsTransport;
  const log = deps.log ?? memoryLog();
  const usedKeys = new Set<string>();

  async function recipientsFor(campaignId: string): Promise<GreetingsRecipients> {
    return planGreetingsRecipients(await deps.candidates(campaignId), now());
  }

  return {
    recipients: recipientsFor,

    async send(request: GreetingsSendRequest): Promise<GreetingsSendOutcome> {
      const campaignId = parseCampaignId(request.campaignId);
      const campaign = parseCampaign({ sender: request.sender, messages: request.messages });

      // 1. Brouillon : aucun transport, aucune trace de livraison.
      if (request.mode === "draft") {
        const recipients = await recipientsFor(campaignId);
        return { status: "draft", deliveries: [], recipients: recipients.eligible.length };
      }

      // 2. Test vers la boîte de capture locale uniquement.
      if (request.mode === "testCapture") {
        const to = (request.captureTo ?? "").trim().toLowerCase();
        if (!to) throw new GreetingsError("GREETINGS_CAPTURE_REQUIRED");
        if (!CAPTURE_ADDRESS.safeParse(to).success) {
          throw new GreetingsError("GREETINGS_CAPTURE_FORBIDDEN");
        }
        const locale = request.captureLocale ?? "fr";
        const message = campaign.messages[locale];
        const rendered = renderGreetingsPreview(campaign.messages).find((entry) => entry.locale === locale)!;
        const outcome = await transport({ sender: campaign.sender, to, locale, message });
        if (!outcome.sent) {
          throw new GreetingsError(
            outcome.reason === "not_configured" ? "GREETINGS_TRANSPORT_NOT_CONFIGURED" : "GREETINGS_TRANSPORT_FAILED",
          );
        }
        const delivery: GreetingsDelivery = {
          email: to, locale, subject: rendered.subject, messageId: outcome.id,
        };
        await log.record({ ...delivery, campaignId });
        return { status: "sent", deliveries: [delivery], sent: 1, failed: 0 };
      }

      // 3. Envoi : la validation nominative est exigée avant tout calcul.
      const confirmation = greetingsConfirmation.safeParse(request.confirmation);
      if (!confirmation.success || confirmation.data.campaignId !== campaignId) {
        throw new GreetingsError("GREETINGS_CONFIRMATION_REQUIRED");
      }
      if (request.idempotencyKey && usedKeys.has(request.idempotencyKey)) {
        return { status: "duplicate", deliveries: [], sent: 0 };
      }
      const recipients = await recipientsFor(campaignId);
      if (confirmation.data.volume !== recipients.eligible.length) {
        throw new GreetingsError("GREETINGS_VOLUME_CHANGED");
      }
      if (recipients.eligible.length === 0) throw new GreetingsError("GREETINGS_NO_RECIPIENT");

      const exclusions = await log.exclusions?.(campaignId);
      const deliveries: GreetingsDelivery[] = [];
      let failed = 0;
      let skipped = 0;

      for (const recipient of recipients.eligible) {
        // Dernier contrôle avant remise : une désinscription ou un refus
        // survenu depuis la validation retire l'adresse.
        if (exclusions?.has(recipient.email)) { skipped++; continue; }
        if (await log.has(campaignId, recipient.email)) { skipped++; continue; }

        const message = campaign.messages[recipient.locale];
        const outcome = await transport({
          sender: campaign.sender, to: recipient.email, locale: recipient.locale, message,
        });
        if (!outcome.sent) {
          // Transport non configuré : inutile d'essayer les destinataires
          // suivants, la campagne ne peut pas partir du tout.
          if (outcome.reason === "not_configured") {
            throw new GreetingsError("GREETINGS_TRANSPORT_NOT_CONFIGURED");
          }
          failed++;
          continue;
        }
        const delivery: GreetingsDelivery = {
          email: recipient.email, locale: recipient.locale, subject: message.subject, messageId: outcome.id,
        };
        deliveries.push(delivery);
        await log.record({ ...delivery, campaignId });
      }

      if (request.idempotencyKey) usedKeys.add(request.idempotencyKey);
      if (deliveries.length === 0 && failed === 0 && skipped > 0) {
        return { status: "duplicate", deliveries: [], sent: 0 };
      }
      return { status: "sent", deliveries, sent: deliveries.length, failed };
    },
  };
}

/** Journal en mémoire : par défaut, aucune donnée n'est écrite hors processus. */
export function memoryLog(): GreetingsTransportLog {
  const seen = new Set<string>();
  const key = (campaignId: string, email: string) => `${campaignId}:${email.trim().toLowerCase()}`;
  return {
    async has(campaignId, email) { return seen.has(key(campaignId, email)); },
    async record(entry) { seen.add(key(entry.campaignId, entry.email)); },
  };
}

/** Clé de clic : une même clé rejouée ne renvoie rien. */
export function greetingsIdempotencyKey(campaignId: string): string {
  return `${campaignId}:${randomUUID()}`;
}
