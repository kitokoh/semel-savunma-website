/**
 * Qualification et cadence de prospection.
 *
 * Décide, à partir des qualifications présentes dans la liste de contacts et
 * de l'historique du module, si un contact peut être prospecté, s'il faut
 * plutôt une relance, ou s'il faut s'arrêter (client, en cours de conversion,
 * désinscrit, déjà contacté récemment).
 *
 * Fonctions pures : aucune I/O, testables directement.
 */

export const qualificationValues = ["client", "in_progress", "prospect", "do_not_contact"] as const;
export type Qualification = (typeof qualificationValues)[number];

export const replyOutcomes = ["interested", "not_interested", "converted"] as const;
export type ReplyOutcome = (typeof replyOutcomes)[number];

/** Délais (en jours) entre l'envoi initial et chaque relance. */
export const FOLLOW_UP_DELAYS_DAYS = [4, 10, 21] as const;
/** Délai minimal avant de recontacter une adresse déjà contactée (toutes campagnes). */
export const CONTACT_COOLDOWN_DAYS = 14;

export type QualificationInput = {
  email: string;
  /** Qualification déclarée dans la liste importée (colonne « qualification »). */
  declared?: string | null;
  /** L'adresse correspond à un compte client SEMEL. */
  isCustomer?: boolean;
  /** L'adresse a une demande de devis ou une commande en cours. */
  hasOpenBusiness?: boolean;
  /** L'adresse est dans la liste de suppression (désinscription). */
  suppressed?: boolean;
  /** Dernier contact toutes campagnes confondues. */
  lastContactedAt?: Date | null;
  /** Le contact a répondu. */
  repliedAt?: Date | null;
  replyOutcome?: string | null;
  unsubscribedAt?: Date | null;
  now?: Date;
};

export type QualificationResult = {
  qualification: Qualification | null;
  /** Motif lisible, affiché à l'opérateur. */
  reason: string;
  /** Le contact ne doit pas recevoir de nouveau message. */
  blocked: boolean;
  /** Une relance est pertinente (contact déjà joint, sans réponse, délai écoulé). */
  followUpDue: boolean;
};

/** Normalise une qualification libre (Excel) vers une valeur connue. */
export function parseQualification(raw: string | null | undefined): Qualification | null {
  if (!raw) return null;
  const value = raw.trim().toLowerCase();
  if (!value) return null;
  if (/^(client|client existant|existing client|customer|müşteri|عميل|клиент|клієнт)$/.test(value)) return "client";
  if (/^(en cours|in progress|in_progress|conversion|devis|quote|teklif|قيد|в процессе|в роботі)$/.test(value)) return "in_progress";
  if (/^(prospect|prospekt|potentiel|lead|aday|محتمل|потенциальный|потенційний)$/.test(value)) return "prospect";
  if (/^(ne pas contacter|do not contact|do_not_contact|stop|désinscrit|unsubscribed|opt.?out|çıkma|إلغاء|отписаться|відписатися)$/.test(value)) return "do_not_contact";
  return null;
}

function daysBetween(a: Date, b: Date): number {
  return (b.getTime() - a.getTime()) / 86_400_000;
}

/**
 * Qualifie un contact et détermine si un envoi ou une relance est possible.
 * Priorité : suppression > client > en cours > désinscription > réponse > cooldown.
 */
export function qualifyContact(input: QualificationInput): QualificationResult {
  const now = input.now ?? new Date();
  const declared = parseQualification(input.declared);

  if (input.suppressed || input.unsubscribedAt || declared === "do_not_contact") {
    return { qualification: "do_not_contact", reason: "unsubscribed", blocked: true, followUpDue: false };
  }
  if (input.isCustomer || declared === "client") {
    return { qualification: "client", reason: "existing_customer", blocked: true, followUpDue: false };
  }
  if (input.hasOpenBusiness || declared === "in_progress") {
    return { qualification: "in_progress", reason: "conversion_in_progress", blocked: true, followUpDue: false };
  }
  if (input.repliedAt) {
    const outcome = input.replyOutcome ?? null;
    if (outcome === "not_interested" || outcome === "converted") {
      return { qualification: "prospect", reason: "replied_" + outcome, blocked: true, followUpDue: false };
    }
    // Réponse positive : on ne relance pas automatiquement, l'opérateur prend le relais.
    return { qualification: "prospect", reason: "replied", blocked: true, followUpDue: false };
  }
  if (input.lastContactedAt) {
    const elapsed = daysBetween(input.lastContactedAt, now);
    if (elapsed < CONTACT_COOLDOWN_DAYS) {
      return { qualification: declared ?? "prospect", reason: "recently_contacted", blocked: true, followUpDue: false };
    }
    return { qualification: declared ?? "prospect", reason: "follow_up_due", blocked: false, followUpDue: true };
  }
  return { qualification: declared ?? "prospect", reason: "new_contact", blocked: false, followUpDue: false };
}

/** Date de la prochaine relance pour un contact déjà joint, ou null si le cycle est terminé. */
export function nextFollowUpDate(lastContactedAt: Date, followUpCount: number): Date | null {
  if (followUpCount >= FOLLOW_UP_DELAYS_DAYS.length) return null;
  const delay = FOLLOW_UP_DELAYS_DAYS[followUpCount];
  return new Date(lastContactedAt.getTime() + delay * 86_400_000);
}

/** Vrai si un contact validé peut être envoyé maintenant (planification + garde-fous). */
export function isSendable(
  contact: {
    status: string;
    scheduledAt?: Date | null;
    qualification?: string | null;
    unsubscribedAt?: Date | null;
    repliedAt?: Date | null;
  },
  now: Date = new Date(),
): boolean {
  if (contact.status !== "approved") return false;
  if (contact.qualification === "client" || contact.qualification === "in_progress" || contact.qualification === "do_not_contact") return false;
  if (contact.unsubscribedAt || contact.repliedAt) return false;
  if (contact.scheduledAt && contact.scheduledAt.getTime() > now.getTime()) return false;
  return true;
}

/** Étape de séquence à utiliser pour un brouillon : 0 = premier contact, 1..3 = relances. */
export function sequenceStepFor(contact: { lastContactedAt?: Date | null; followUpCount?: number | null }): number {
  if (!contact.lastContactedAt) return 0;
  return Math.min((contact.followUpCount ?? 0) + 1, FOLLOW_UP_DELAYS_DAYS.length);
}
