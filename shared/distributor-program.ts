/**
 * Programme partenaire distributeur (#165) — modèle métier pur.
 *
 * Aucune dépendance à la base, au réseau ou à l'horloge : le temps, les
 * identifiants et les dates arrivent en paramètres. Ce module est partagé
 * serveur/client et fixe les règles vérifiables du lot P :
 *
 *  - seul un achat livré et vérifiable donne un point ; une demande de devis,
 *    une commande annulée ou une offre non acceptée n'en donnent aucun ;
 *  - le seuil et la période sont configurables et datés ;
 *  - une proposition de statut porte une version de conditions, une zone,
 *    une durée, un engagement et des avantages ; elle n'accorde rien avant
 *    l'acceptation explicite du client ;
 *  - l'exclusivité territoriale n'existe qu'après accord explicite sur une
 *    zone et une durée : aucune exclusivité implicite, aucune remise
 *    automatique ;
 *  - le statut commercial ne modifie jamais les rôles d'accès (admin, stock).
 */

export const distributorLocales = ["fr", "en", "tr", "ar", "ru", "uk"] as const;
export type DistributorLocale = (typeof distributorLocales)[number];

export const PROPOSAL_STATES = ["proposed", "accepted", "declined", "expired", "revoked"] as const;
export type ProposalState = (typeof PROPOSAL_STATES)[number];

export const BENEFIT_KINDS = [
  "offer_discount",
  "response_priority",
  "early_availability",
  "commercial_support",
] as const;
export type BenefitKind = (typeof BENEFIT_KINDS)[number];

export const DEFAULT_THRESHOLD = 3;
export const DEFAULT_PERIOD_DAYS = 365;

/** Valeurs par défaut, administrables : seuil 3 commandes livrées, 365 jours. */
export type ProgramSettings = {
  threshold: number;
  periodDays: number;
  /** Aucun avantage n'est accordé sans règle datée et visible côté admin. */
  benefitsApproved: boolean;
  updatedAt: string;
};

export const defaultProgramSettings: ProgramSettings = {
  threshold: DEFAULT_THRESHOLD,
  periodDays: DEFAULT_PERIOD_DAYS,
  benefitsApproved: false,
  updatedAt: "1970-01-01T00:00:00.000Z",
};

export type ProgramSettingsInput = Partial<Pick<ProgramSettings, "threshold" | "periodDays" | "benefitsApproved">>;

export type ProgramSettingsResult =
  | { ok: true; settings: ProgramSettings }
  | { ok: false; error: "THRESHOLD_OUT_OF_RANGE" | "PERIOD_OUT_OF_RANGE" };

/**
 * Valide la configuration administrateur. Le seuil et la période restent dans
 * des bornes raisonnables et ne sont jamais modifiés par une proposition.
 */
export function normalizeProgramSettings(
  input: ProgramSettingsInput,
  now: string,
  current: ProgramSettings = defaultProgramSettings,
): ProgramSettingsResult {
  const threshold = input.threshold ?? current.threshold;
  const periodDays = input.periodDays ?? current.periodDays;
  const benefitsApproved = input.benefitsApproved ?? current.benefitsApproved;
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 50) {
    return { ok: false, error: "THRESHOLD_OUT_OF_RANGE" };
  }
  if (!Number.isInteger(periodDays) || periodDays < 30 || periodDays > 1095) {
    return { ok: false, error: "PERIOD_OUT_OF_RANGE" };
  }
  return {
    ok: true,
    settings: { threshold, periodDays, benefitsApproved, updatedAt: now },
  };
}

/** Un achat vérifiable est une commande livrée, jamais une demande ou une offre. */
export type VerifiedPurchase = {
  orderId: string;
  customerId: string;
  /** Statut de la commande au moment de l'évaluation : delivered | cancelled | … */
  status: string;
  deliveredAt: string | null;
  cancelledAt?: string | null;
};

export type PurchaseSource =
  | "order"
  | "quote_request"
  | "offer"
  | "dossier"
  | "cancelled_order";

/**
 * Filtre les événements métier acceptés comme preuve d'achat. Seule une
 * commande au statut `delivered`, datée, non annulée et rattachée au client
 * compte un point. Une demande de devis (`quote_request`), une offre non
 * acceptée (`offer`), un dossier (`dossier`) ou une commande annulée
 * (`cancelled_order`) n'en donnent aucun, quelle que soit la quantité.
 */
export function countVerifiedPurchases(input: {
  customerId: string;
  purchases: VerifiedPurchase[];
  source?: PurchaseSource;
  periodDays?: number;
  now: string;
}) {
  const periodDays = input.periodDays ?? DEFAULT_PERIOD_DAYS;
  const nowMs = Date.parse(input.now);
  const startMs = nowMs - periodDays * 86_400_000;
  const seen = new Set<string>();
  const accepted: string[] = [];

  for (const purchase of input.purchases) {
    if (purchase.customerId !== input.customerId) continue;
    if (purchase.status !== "delivered") continue;
    if (!purchase.deliveredAt) continue;
    if (purchase.cancelledAt) continue;
    const deliveredMs = Date.parse(purchase.deliveredAt);
    if (!Number.isFinite(deliveredMs)) continue;
    if (deliveredMs < startMs || deliveredMs > nowMs) continue;
    if (seen.has(purchase.orderId)) continue;
    seen.add(purchase.orderId);
    accepted.push(purchase.orderId);
  }

  const ignored = input.purchases.filter((purchase) =>
    purchase.customerId === input.customerId && !accepted.includes(purchase.orderId),
  );
  return {
    count: accepted.length,
    acceptedOrderIds: accepted,
    ignored,
    /** Une source qui n'est pas une commande livrée ne produit jamais de point. */
    counted: input.source && input.source !== "order" ? 0 : accepted.length,
  };
}

export type ProgressInput = {
  customerId: string;
  purchases: VerifiedPurchase[];
  settings: ProgramSettings;
  now: string;
  source?: PurchaseSource;
};

export type ProgressView = {
  /** Nombre de commandes livrées retenues (jamais une demande de devis). */
  deliveredCount: number;
  threshold: number;
  remaining: number;
  periodDays: number;
  /** 0..100, arrondi bas pour ne jamais afficher un seuil atteint à tort. */
  percent: number;
  eligible: boolean;
  nextStep: "keep_collecting" | "offer_available";
  /** Aucun avantage tant qu'une proposition n'est pas acceptée. */
  activeBenefits: BenefitKind[];
  exclusiveTerritory: null;
};

export function evaluateProgress(input: ProgressInput): ProgressView {
  const result = countVerifiedPurchases({
    customerId: input.customerId,
    purchases: input.purchases,
    source: input.source,
    periodDays: input.settings.periodDays,
    now: input.now,
  });
  const threshold = input.settings.threshold;
  // Une source qui n'est pas une commande livrée (devis, offre, dossier,
  // commande annulée) ne produit aucun point, même si des commandes livrées
  // figurent par ailleurs dans le lot.
  const deliveredCount = result.counted;
  const remaining = Math.max(0, threshold - deliveredCount);
  const percent = threshold <= 0 ? 0 : Math.min(100, Math.floor((deliveredCount / threshold) * 100));
  return {
    deliveredCount,
    threshold,
    remaining,
    periodDays: input.settings.periodDays,
    percent,
    eligible: remaining === 0,
    nextStep: remaining === 0 ? "offer_available" : "keep_collecting",
    activeBenefits: [],
    exclusiveTerritory: null,
  };
}

export type Territory = {
  /** Code de zone stable et lisible (ex. « TR-KONYA »). */
  code: string;
  label: string;
  /** Exclusivité demandée dans la proposition ; jamais accordée implicitement. */
  exclusive: boolean;
};

export type Benefit = {
  kind: BenefitKind;
  label: string;
  /** Remise en points de pourcentage, uniquement si une règle datée l'approuve. */
  discountPercent?: number | null;
};

export type ProposalTerms = {
  version: string;
  zone: Territory;
  startsAt: string;
  durationDays: number;
  commitment: string;
  benefits: Benefit[];
};

export type Proposal = {
  id: string;
  customerId: string;
  /** Version des conditions acceptée : jamais modifiée après émission. */
  terms: ProposalTerms;
  state: ProposalState;
  issuedAt: string;
  issuedBy: string;
  validUntil: string;
  decidedAt?: string | null;
  decidedBy?: string | null;
  decisionNote?: string | null;
  revokedAt?: string | null;
  revokedBy?: string | null;
  revokedReason?: string | null;
};

export type ProposalEvent = {
  proposalId: string;
  action: "issued" | "accepted" | "declined" | "expired" | "revoked";
  at: string;
  actorId: string | null;
  actorRole: "admin" | "customer" | "system";
  version: string;
  detail?: string | null;
};

export type ProposalValidation =
  | { ok: true }
  | {
      ok: false;
      error:
        | "ZONE_REQUIRED"
        | "TERRITORY_CODE_REQUIRED"
        | "VERSION_REQUIRED"
        | "DURATION_OUT_OF_RANGE"
        | "VALIDITY_REQUIRED"
        | "COMMITMENT_REQUIRED"
        | "BENEFIT_NOT_APPROVED"
        | "DISCOUNT_NOT_APPROVED"
        | "EXCLUSIVITY_REQUIRES_ZONE_AND_DURATION";
    };

/**
 * Valide une proposition avant émission. Une exclusivité exige explicitement
 * une zone et une durée ; une remise exige une règle datée approuvée.
 */
export function validateProposalTerms(input: {
  terms: ProposalTerms;
  validUntil: string;
  issuedAt: string;
  settings: ProgramSettings;
  approvedRuleAt?: string | null;
}): ProposalValidation {
  const { terms } = input;
  if (!terms.version.trim()) return { ok: false, error: "VERSION_REQUIRED" };
  if (!terms.zone || !terms.zone.code.trim()) return { ok: false, error: "TERRITORY_CODE_REQUIRED" };
  if (!terms.zone.label.trim()) return { ok: false, error: "ZONE_REQUIRED" };
  if (!Number.isInteger(terms.durationDays) || terms.durationDays < 1 || terms.durationDays > 3650) {
    return { ok: false, error: "DURATION_OUT_OF_RANGE" };
  }
  if (!terms.commitment.trim()) return { ok: false, error: "COMMITMENT_REQUIRED" };
  if (!input.validUntil || Date.parse(input.validUntil) <= Date.parse(input.issuedAt)) {
    return { ok: false, error: "VALIDITY_REQUIRED" };
  }
  if (terms.zone.exclusive && (!terms.zone.code.trim() || terms.durationDays < 1)) {
    return { ok: false, error: "EXCLUSIVITY_REQUIRES_ZONE_AND_DURATION" };
  }
  if (terms.benefits.some((benefit) => benefit.kind === "offer_discount")) {
    if (!input.settings.benefitsApproved) return { ok: false, error: "BENEFIT_NOT_APPROVED" };
    const discount = terms.benefits.find((benefit) => benefit.kind === "offer_discount")?.discountPercent ?? null;
    if (discount === null || discount <= 0 || discount > 60 || !input.approvedRuleAt) {
      return { ok: false, error: "DISCOUNT_NOT_APPROVED" };
    }
  }
  return { ok: true };
}

export type AcceptanceInput = {
  proposal: Proposal;
  actorId: string;
  now: string;
  /** Le client accepte explicitement la version, la zone et la durée. */
  acceptedVersion: string;
  acceptedZoneCode: string;
  acceptedDurationDays: number;
};

export type AcceptanceResult =
  | { ok: true; proposal: Proposal; event: ProposalEvent }
  | {
      ok: false;
      error:
        | "NOT_PROPOSED"
        | "EXPIRED"
        | "REVOKED"
        | "ALREADY_DECIDED"
        | "TERMS_MISMATCH";
    };

/** Acceptation explicite : la version, la zone et la durée doivent correspondre. */
export function acceptProposal(input: AcceptanceInput): AcceptanceResult {
  const { proposal } = input;
  if (proposal.state !== "proposed") {
    if (proposal.state === "expired") return { ok: false, error: "EXPIRED" };
    if (proposal.state === "revoked") return { ok: false, error: "REVOKED" };
    return { ok: false, error: "ALREADY_DECIDED" };
  }
  if (Date.parse(input.now) > Date.parse(proposal.validUntil)) {
    return { ok: false, error: "EXPIRED" };
  }
  if (
    input.acceptedVersion !== proposal.terms.version ||
    input.acceptedZoneCode !== proposal.terms.zone.code ||
    input.acceptedDurationDays !== proposal.terms.durationDays
  ) {
    return { ok: false, error: "TERMS_MISMATCH" };
  }
  const next: Proposal = {
    ...proposal,
    state: "accepted",
    decidedAt: input.now,
    decidedBy: input.actorId,
  };
  return {
    ok: true,
    proposal: next,
    event: {
      proposalId: proposal.id,
      action: "accepted",
      at: input.now,
      actorId: input.actorId,
      actorRole: "customer",
      version: proposal.terms.version,
    },
  };
}

export type DeclineInput = { proposal: Proposal; actorId: string; now: string; note?: string | null };

export function declineProposal(input: DeclineInput):
  | { ok: true; proposal: Proposal; event: ProposalEvent }
  | { ok: false; error: "NOT_PROPOSED" | "EXPIRED" | "REVOKED" | "ALREADY_DECIDED" } {
  const { proposal } = input;
  if (proposal.state === "expired") return { ok: false, error: "EXPIRED" };
  if (proposal.state === "revoked") return { ok: false, error: "REVOKED" };
  if (proposal.state !== "proposed") return { ok: false, error: "ALREADY_DECIDED" };
  if (Date.parse(input.now) > Date.parse(proposal.validUntil)) {
    return { ok: false, error: "EXPIRED" };
  }
  return {
    ok: true,
    proposal: {
      ...proposal,
      state: "declined",
      decidedAt: input.now,
      decidedBy: input.actorId,
      decisionNote: input.note ?? null,
    },
    event: {
      proposalId: proposal.id,
      action: "declined",
      at: input.now,
      actorId: input.actorId,
      actorRole: "customer",
      version: proposal.terms.version,
      detail: input.note ?? null,
    },
  };
}

/** Une proposition non décidée au-delà de sa validité est expirée, jamais acceptée. */
export function expireProposal(input: { proposal: Proposal; now: string }):
  | { ok: true; proposal: Proposal; event: ProposalEvent }
  | { ok: false; error: "NOT_PROPOSED" | "NOT_EXPIRED" } {
  const { proposal } = input;
  if (proposal.state !== "proposed") return { ok: false, error: "NOT_PROPOSED" };
  if (Date.parse(input.now) <= Date.parse(proposal.validUntil)) return { ok: false, error: "NOT_EXPIRED" };
  return {
    ok: true,
    proposal: { ...proposal, state: "expired" },
    event: {
      proposalId: proposal.id,
      action: "expired",
      at: input.now,
      actorId: null,
      actorRole: "system",
      version: proposal.terms.version,
    },
  };
}

/** Révocation par l'administration : le statut retombe, l'historique reste. */
export function revokeProposal(input: {
  proposal: Proposal;
  actorId: string;
  now: string;
  reason: string;
}):
  | { ok: true; proposal: Proposal; event: ProposalEvent }
  | { ok: false; error: "NOT_PROPOSED" | "NOT_ACCEPTED" | "REASON_REQUIRED" } {
  const { proposal } = input;
  if (!input.reason.trim()) return { ok: false, error: "REASON_REQUIRED" };
  if (proposal.state !== "proposed" && proposal.state !== "accepted") {
    return { ok: false, error: "NOT_ACCEPTED" };
  }
  return {
    ok: true,
    proposal: {
      ...proposal,
      state: "revoked",
      revokedAt: input.now,
      revokedBy: input.actorId,
      revokedReason: input.reason.trim(),
    },
    event: {
      proposalId: proposal.id,
      action: "revoked",
      at: input.now,
      actorId: input.actorId,
      actorRole: "admin",
      version: proposal.terms.version,
      detail: input.reason.trim(),
    },
  };
}

/**
 * Réservation d'une zone : deux invitations pour la même zone ne peuvent pas
 * aboutir à deux exclusivités actives. L'index unique partiel de la base est
 * la garantie ; cette fonction est la règle métier vérifiable avant écriture.
 */
export type TerritoryReservation = {
  proposalId: string;
  zoneCode: string;
  state: ProposalState;
  startsAt: string;
  durationDays: number;
  exclusive: boolean;
};

export function isReservationActive(reservation: TerritoryReservation, now: string) {
  if (!reservation.exclusive) return false;
  if (reservation.state !== "accepted") return false;
  const start = Date.parse(reservation.startsAt);
  const end = start + reservation.durationDays * 86_400_000;
  const nowMs = Date.parse(now);
  return nowMs >= start && nowMs <= end;
}

export type TerritoryDecision =
  | { ok: true; reservation: TerritoryReservation }
  | { ok: false; error: "ZONE_ALREADY_RESERVED"; holderProposalId: string };

export function reserveTerritory(input: {
  zoneCode: string;
  exclusive: boolean;
  now: string;
  existing: TerritoryReservation[];
  proposal: { id: string; startsAt: string; durationDays: number };
}): TerritoryDecision {
  if (input.exclusive) {
    const holder = input.existing.find(
      (reservation) =>
        reservation.zoneCode === input.zoneCode &&
        reservation.proposalId !== input.proposal.id &&
        isReservationActive(reservation, input.now),
    );
    if (holder) {
      return { ok: false, error: "ZONE_ALREADY_RESERVED", holderProposalId: holder.proposalId };
    }
  }
  return {
    ok: true,
    reservation: {
      proposalId: input.proposal.id,
      zoneCode: input.zoneCode,
      state: "accepted",
      startsAt: input.proposal.startsAt,
      durationDays: input.proposal.durationDays,
      exclusive: input.exclusive,
    },
  };
}

/**
 * Un statut commercial n'ouvre aucun droit d'administration ni d'accès stock.
 * Cette fonction est utilisée par les tests et la recette pour vérifier qu'une
 * acceptation ne modifie jamais le rôle du compte ni ne crée d'accès magasin.
 */
export function distributorCapabilities(input: { userRole: string; inventoryRole: string | null }) {
  return {
    isAdmin: input.userRole === "admin",
    hasStockAccess: input.inventoryRole !== null,
    canReadOwnProposals: true,
    canAcceptOwnProposal: true,
  };
}

export type ProposalHistoryEntry = {
  proposalId: string;
  state: ProposalState;
  version: string;
  zoneCode: string;
  at: string;
};

/** Historique conservé : aucune transition n'efface les précédentes. */
export function appendProposalHistory(history: ProposalHistoryEntry[], entry: ProposalHistoryEntry) {
  return [...history, entry];
}
