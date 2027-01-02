import { z } from "zod";

/**
 * Campagne de vœux réutilisable (Communication → Suivi communication).
 *
 * Contrat partagé client/serveur. Aucun envoi ici : ce module décide
 * uniquement qui est éligible, ce qui est envoyé à qui et ce que l'on montre
 * à l'opérateur avant toute remise. Les seules adresses manipulées par les
 * tests sont fictives (`@example.test`).
 */

export const greetingsLocales = ["fr", "tr", "en", "ar", "ru", "uk"] as const;
export const greetingsLocale = z.enum(greetingsLocales);
export type GreetingsLocale = z.infer<typeof greetingsLocale>;

/** Message d'une langue, tel que l'opérateur peut le modifier. */
export const greetingsMessage = z.strictObject({
  subject: z.string().trim().min(1).max(200).regex(/^[^\r\n]+$/, "GREETINGS_SUBJECT_LINE"),
  body: z.string().trim().min(1).max(8000),
});
export type GreetingsMessage = z.infer<typeof greetingsMessage>;

/** Toutes les langues servies sont obligatoires : aucune campagne à moitié traduite. */
export const greetingsMessages = z.strictObject({
  fr: greetingsMessage, tr: greetingsMessage, en: greetingsMessage,
  ar: greetingsMessage, ru: greetingsMessage, uk: greetingsMessage,
});
export type GreetingsMessages = z.infer<typeof greetingsMessages>;

/**
 * Expéditeur de la campagne. Il reste un expéditeur « propre au service »
 * (jamais une boîte commerciale) et doit être un domaine Semel : la campagne
 * ne peut pas usurper une adresse étrangère.
 */
export const greetingsSender = z.strictObject({
  name: z.string().trim().min(1).max(120).regex(/^[^\r\n<>]+$/, "GREETINGS_SENDER_NAME"),
  address: z.email().max(254).regex(/@(?:[a-z0-9-]+\.)*semelsavunma\.com(?:\.tr)?$/i, "GREETINGS_SENDER_DOMAIN"),
});
export type GreetingsSender = z.infer<typeof greetingsSender>;

export const greetingsCampaign = z.strictObject({
  sender: greetingsSender,
  messages: greetingsMessages,
});
export type GreetingsCampaign = z.infer<typeof greetingsCampaign>;

export const greetingsCampaignInput = z.strictObject({
  sender: greetingsSender,
  messages: greetingsMessages,
});
export type GreetingsCampaignInput = z.infer<typeof greetingsCampaignInput>;

/** Identifiant stable d'une campagne de vœux : une seule exécution par année. */
export const greetingsCampaignId = z.string().trim().min(1).max(40).regex(/^[a-z0-9-]+$/);

/** Mode brouillon séparé de l'envoi : `draft` n'atteint aucun transport. */
export const greetingsModes = ["draft", "testCapture", "send"] as const;
export const greetingsMode = z.enum(greetingsModes);
export type GreetingsMode = z.infer<typeof greetingsMode>;

// ── Destinataires ────────────────────────────────────────────────────────────

/** Origine d'une adresse candidate. Les correspondants de la boîte ne sont jamais une source. */
export const greetingsSources = ["newsletter", "optIn", "manual", "mailboxCorrespondent"] as const;
export const greetingsSource = z.enum(greetingsSources);
export type GreetingsSource = z.infer<typeof greetingsSource>;

export const greetingsCandidate = z.strictObject({
  email: z.string().max(254),
  source: greetingsSource,
  locale: greetingsLocale.optional(),
  /** Consentement explicite : date d'acceptation, jamais déduite d'un échange. */
  consentAt: z.iso.datetime().nullable().default(null),
  consentSource: z.string().trim().max(120).nullable().default(null),
  /** Abonné à la lettre d'information (inscription explicite). */
  subscribed: z.boolean().default(false),
  /** Désinscription datée, toutes sources confondues. */
  unsubscribedAt: z.iso.datetime().nullable().default(null),
  /** Refus ou exclusion posée par l'opérateur. */
  refused: z.boolean().default(false),
});
export type GreetingsCandidate = z.infer<typeof greetingsCandidate>;

export const greetingsExclusionReasons = [
  "invalidAddress", "mailboxCorrespondent", "noConsent", "unsubscribed", "refused", "duplicate",
] as const;
export const greetingsExclusionReason = z.enum(greetingsExclusionReasons);
export type GreetingsExclusionReason = z.infer<typeof greetingsExclusionReason>;

export const greetingsRecipient = z.strictObject({
  email: z.email().max(254),
  locale: greetingsLocale,
  source: greetingsSource,
  consentAt: z.iso.datetime(),
  consentSource: z.string().max(120),
});
export type GreetingsRecipient = z.infer<typeof greetingsRecipient>;

export const greetingsExclusion = z.strictObject({
  email: z.string().max(254),
  reason: greetingsExclusionReason,
  source: greetingsSource,
});
export type GreetingsExclusion = z.infer<typeof greetingsExclusion>;

export const greetingsRecipients = z.strictObject({
  eligible: z.array(greetingsRecipient),
  excluded: z.array(greetingsExclusion),
  /** Nombre de lignes candidates dédoublonnées (exclues comprises). */
  deduplicated: z.number().int().nonnegative(),
  /** Adresses retirées parce qu'une autre ligne, valide, porte déjà cette adresse. */
  duplicates: z.number().int().nonnegative(),
});
export type GreetingsRecipients = z.infer<typeof greetingsRecipients>;

// ── Transport et livraison ───────────────────────────────────────────────────

export const greetingsDelivery = z.strictObject({
  email: z.email().max(254),
  locale: greetingsLocale,
  subject: z.string().min(1),
  messageId: z.string().min(1),
});
export type GreetingsDelivery = z.infer<typeof greetingsDelivery>;

export const greetingsSendOutcome = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("draft"), deliveries: z.array(greetingsDelivery), recipients: z.number().int().nonnegative() }),
  z.strictObject({ status: z.literal("sent"), deliveries: z.array(greetingsDelivery), sent: z.number().int().nonnegative(), failed: z.number().int().nonnegative() }),
  z.strictObject({ status: z.literal("duplicate"), deliveries: z.array(greetingsDelivery).length(0), sent: z.number().int().nonnegative() }),
]);
export type GreetingsSendOutcome = z.infer<typeof greetingsSendOutcome>;

/** Confirmation nominative demandée avant toute remise réelle. */
export const greetingsConfirmation = z.strictObject({
  campaignId: greetingsCampaignId,
  volume: z.number().int().nonnegative(),
  confirmNamed: z.literal(true),
});
export type GreetingsConfirmation = z.infer<typeof greetingsConfirmation>;

// ── Texte par défaut ─────────────────────────────────────────────────────────

const DEFAULT_SUBJECT: Record<GreetingsLocale, string> = {
  fr: "Bonne année — Semel Savunma",
  tr: "Mutlu yıllar — Semel Savunma",
  en: "Happy New Year — Semel Savunma",
  ar: "عام سعيد — Semel Savunma",
  ru: "С Новым годом — Semel Savunma",
  uk: "З Новим роком — Semel Savunma",
};

const DEFAULT_BODY: Record<GreetingsLocale, string> = {
  fr: "Semel Savunma vous souhaite une excellente année.\nMerci de votre confiance et de votre fidélité.",
  tr: "Semel Savunma ekibi olarak yeni yılınızı kutlar, güveniniz ve iş birliğiniz için teşekkür ederiz.",
  en: "Semel Savunma wishes you a very happy New Year.\nThank you for your trust and your business.",
  ar: "يتمنى لكم سيمل سافونما عاماً سعيداً.\nشكراً لثقتكم وثقتكم بنا.",
  ru: "Semel Savunma поздравляет вас с Новым годом.\nБлагодарим за доверие и сотрудничество.",
  uk: "Semel Savunma вітає вас з Новим роком.\nДякуємо за довіру та співпрацю.",
};

/** Expéditeur par défaut : boîte de service, jamais une boîte commerciale. */
export const greetingsDefaultSender: GreetingsSender = {
  name: "Semel Savunma",
  address: "no-reply@semelsavunma.com.tr",
};

/** Messages par défaut dans les six langues, modifiables avant envoi. */
export function defaultGreetingsMessages(): GreetingsMessages {
  return greetingsMessages.parse(
    Object.fromEntries(greetingsLocales.map((locale) => [locale, { subject: DEFAULT_SUBJECT[locale], body: DEFAULT_BODY[locale] }])),
  );
}

/** Campagne par défaut : expéditeur de service et six messages. */
export function defaultGreetingsCampaign(): GreetingsCampaign {
  return { sender: { ...greetingsDefaultSender }, messages: defaultGreetingsMessages() };
}

// ── Éligibilité ──────────────────────────────────────────────────────────────

const EMAIL = z.email().max(254);

/** Direction d'écriture du message, pour l'aperçu et l'e-mail. */
export function greetingsDirection(locale: GreetingsLocale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

/**
 * Éligibilité d'une adresse candidate.
 *
 * Ordre volontaire : le refus explicite prime sur tout (même sur un
 * consentement), puis la désinscription, puis l'invalidité, puis l'origine
 * « correspondant de la boîte » (jamais un abonné), puis l'absence de
 * consentement explicite. Un simple échange de courrier ne vaut pas accord.
 */
export function greetingsExclusionReasonOf(
  candidate: GreetingsCandidate,
  now: Date,
): GreetingsExclusionReason | null {
  const email = candidate.email.trim();
  if (candidate.refused) return "refused";
  if (candidate.unsubscribedAt && Date.parse(candidate.unsubscribedAt) <= now.getTime()) return "unsubscribed";
  if (!EMAIL.safeParse(email).success) return "invalidAddress";
  if (candidate.source === "mailboxCorrespondent") return "mailboxCorrespondent";
  if (!candidate.consentAt || candidate.consentAt.length === 0 || Date.parse(candidate.consentAt) > now.getTime()) {
    return "noConsent";
  }
  if (!candidate.consentSource || candidate.consentSource.trim() === "") return "noConsent";
  return null;
}

const REASON_ORDER: Record<GreetingsExclusionReason, number> = {
  refused: 0, unsubscribed: 1, invalidAddress: 2, mailboxCorrespondent: 3, noConsent: 4, duplicate: 5,
};

/**
 * Calcule les destinataires éligibles et la liste des exclus, à partir de
 * lignes candidates éventuellement redondantes.
 *
 * Une adresse (insensible à la casse) n'est retenue qu'une fois. Si une ligne
 * éligible et une ligne exclue portent la même adresse, l'exclusion gagne :
 * un refus ou une désinscription ne se perd jamais derrière un doublon.
 */
export function planGreetingsRecipients(
  candidates: readonly GreetingsCandidate[],
  now = new Date(),
): GreetingsRecipients {
  const eligibleByEmail = new Map<string, GreetingsRecipient>();
  const excludedByEmail = new Map<string, GreetingsExclusion>();
  let duplicates = 0;

  for (const candidate of candidates) {
    const email = candidate.email.trim().toLowerCase();
    const reason = greetingsExclusionReasonOf(candidate, now);
    if (reason) {
      const known = excludedByEmail.get(email);
      if (known) {
        duplicates++;
        if (REASON_ORDER[reason] < REASON_ORDER[known.reason]) {
          excludedByEmail.set(email, { email, reason, source: candidate.source });
        }
      } else {
        excludedByEmail.set(email, { email, reason, source: candidate.source });
      }
      continue;
    }
    if (eligibleByEmail.has(email)) {
      duplicates++;
      continue;
    }
    if (excludedByEmail.has(email)) {
      // L'exclusion déjà connue l'emporte : la ligne éligible est écartée.
      duplicates++;
      continue;
    }
    eligibleByEmail.set(email, {
      email,
      locale: greetingsLocale.safeParse(candidate.locale).data ?? "fr",
      source: candidate.source,
      consentAt: candidate.consentAt ?? "",
      consentSource: (candidate.consentSource ?? "").trim(),
    });
  }

  // Une exclusion rencontrée après une ligne éligible retire cette dernière.
  for (const email of excludedByEmail.keys()) {
    if (eligibleByEmail.delete(email)) duplicates++;
  }

  const eligible = [...eligibleByEmail.values()].sort((a, b) => a.email.localeCompare(b.email));
  const excluded = [...excludedByEmail.values()].sort((a, b) => a.email.localeCompare(b.email));
  return {
    eligible,
    excluded,
    deduplicated: eligible.length + excluded.length,
    duplicates,
  };
}

// ── Message rendu ────────────────────────────────────────────────────────────

export type GreetingsRendered = {
  locale: GreetingsLocale;
  subject: string;
  body: string;
  html: string;
  text: string;
  direction: "rtl" | "ltr";
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Pied de message : la désinscription est toujours présente et toujours
 * envoyée au même service. Le contenu saisi par l'opérateur ne peut pas la
 * retirer ni ajouter de HTML.
 */
const UNSUBSCRIBE_LINE: Record<GreetingsLocale, string> = {
  fr: "Vous recevez ce message car vous avez accepté de recevoir nos vœux. Pour ne plus les recevoir, répondez « STOP ».",
  tr: "Bu mesajı almayı kabul ettiğiniz için alıyorsunuz. Artık almak istemiyorsanız \"STOP\" yazıp yanıtlayın.",
  en: "You receive this message because you agreed to receive our greetings. To stop receiving them, reply \"STOP\".",
  ar: "تتلقى هذه الرسالة لأنك وافقت على استلام تهانينا. لإلغاء الاستلام، أجب بـ «STOP».",
  ru: "Вы получаете это сообщение, потому что согласились получать наши поздравления. Чтобы отказаться, ответьте «STOP».",
  uk: "Ви отримуєте це повідомлення, бо погодилися отримувати наші вітання. Щоб відмовитися, дайте відповідь «STOP».",
};

export function greetingsUnsubscribeLine(locale: GreetingsLocale): string {
  return UNSUBSCRIBE_LINE[locale];
}

/** Rend un message dans une langue : texte brut échappé, direction adaptée. */
export function renderGreetingsMessage(locale: GreetingsLocale, message: GreetingsMessage): GreetingsRendered {
  const direction = greetingsDirection(locale);
  const body = message.body.trim();
  const paragraphs = body
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 12px">${block.split("\n").map(escapeHtml).join("<br>")}</p>`)
    .join("");
  const footer = `<p style="margin:24px 0 0;font-size:12px;color:#5b6672">${escapeHtml(greetingsUnsubscribeLine(locale))}</p>`;
  const html = `<div dir="${direction}" style="font-family:Helvetica,Arial,sans-serif;color:#12161a;max-width:640px;text-align:start">${paragraphs}${footer}</div>`;
  const text = `${body}\n\n${greetingsUnsubscribeLine(locale)}`;
  return { locale, subject: message.subject, body, html, text, direction };
}

/** Aperçu des six langues, dans l'ordre de référence. */
export function renderGreetingsPreview(messages: GreetingsMessages): GreetingsRendered[] {
  return greetingsLocales.map((locale) => renderGreetingsMessage(locale, messages[locale]));
}

// ── Confirmation nominative ──────────────────────────────────────────────────

/** Phrase attendue de l'opérateur : campagne et volume, nommés. */
export function greetingsConfirmationPhrase(campaignId: string, volume: number): string {
  return `Je confirme l’envoi de la campagne ${campaignId} à ${volume} destinataire${volume > 1 ? "s" : ""}`;
}

/** La saisie doit reprendre exactement la phrase attendue (espaces normalisés). */
export function greetingsConfirmationMatches(typed: string, campaignId: string, volume: number): boolean {
  const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
  return normalize(typed) === normalize(greetingsConfirmationPhrase(campaignId, volume));
}
