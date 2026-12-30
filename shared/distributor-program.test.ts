import { describe, expect, it } from "vitest";
import {
  acceptProposal,
  appendProposalHistory,
  countVerifiedPurchases,
  declineProposal,
  defaultProgramSettings,
  distributorCapabilities,
  evaluateProgress,
  expireProposal,
  isReservationActive,
  normalizeProgramSettings,
  reserveTerritory,
  revokeProposal,
  validateProposalTerms,
  type Proposal,
  type VerifiedPurchase,
} from "./distributor-program";

const NOW = "2026-12-29T12:00:00.000Z";
const CUSTOMER = "customer-1";

function delivered(orderId: string, at: string): VerifiedPurchase {
  return { orderId, customerId: CUSTOMER, status: "delivered", deliveredAt: at };
}

function proposal(overrides: Partial<Proposal> = {}): Proposal {
  return {
    id: "proposal-1",
    customerId: CUSTOMER,
    state: "proposed",
    issuedAt: "2026-12-20T12:00:00.000Z",
    issuedBy: "admin-1",
    validUntil: "2027-01-20T12:00:00.000Z",
    terms: {
      version: "2026.12",
      zone: { code: "TR-KONYA", label: "Konya, Türkiye", exclusive: true },
      startsAt: "2027-01-01T00:00:00.000Z",
      durationDays: 365,
      commitment: "Volume annuel minimal de 50 000 EUR",
      benefits: [
        { kind: "response_priority", label: "Réponse sous 24 h" },
        { kind: "commercial_support", label: "Soutien commercial dédié" },
      ],
    },
    ...overrides,
  };
}

describe("programme distributeur — seuil et achats livrés", () => {
  it("accorde un point par commande livrée dans la période", () => {
    const purchases = [
      delivered("order-1", "2026-12-01T10:00:00.000Z"),
      delivered("order-2", "2026-12-10T10:00:00.000Z"),
      delivered("order-3", "2026-12-20T10:00:00.000Z"),
    ];
    const result = countVerifiedPurchases({ customerId: CUSTOMER, purchases, now: NOW });
    expect(result.count).toBe(3);
    expect(result.acceptedOrderIds).toEqual(["order-1", "order-2", "order-3"]);
  });

  it("ne compte jamais deux fois la même commande livrée", () => {
    const purchases = [
      delivered("order-1", "2026-12-01T10:00:00.000Z"),
      delivered("order-1", "2026-12-02T10:00:00.000Z"),
    ];
    expect(countVerifiedPurchases({ customerId: CUSTOMER, purchases, now: NOW }).count).toBe(1);
  });

  it("ignore une commande annulée, même livrée", () => {
    const purchases = [
      { ...delivered("order-1", "2026-12-01T10:00:00.000Z"), cancelledAt: "2026-12-03T10:00:00.000Z" },
    ];
    expect(countVerifiedPurchases({ customerId: CUSTOMER, purchases, now: NOW }).count).toBe(0);
  });

  it("ignore une commande d'un autre client", () => {
    const purchases: VerifiedPurchase[] = [
      { orderId: "order-x", customerId: "customer-2", status: "delivered", deliveredAt: "2026-12-01T10:00:00.000Z" },
    ];
    expect(countVerifiedPurchases({ customerId: CUSTOMER, purchases, now: NOW }).count).toBe(0);
  });

  it("ignore une livraison hors période", () => {
    const purchases = [delivered("order-old", "2024-01-01T10:00:00.000Z")];
    expect(countVerifiedPurchases({ customerId: CUSTOMER, purchases, now: NOW, periodDays: 365 }).count).toBe(0);
  });

  it("ignore une commande livrée sans date de livraison", () => {
    const purchases: VerifiedPurchase[] = [
      { orderId: "order-1", customerId: CUSTOMER, status: "delivered", deliveredAt: null },
    ];
    expect(countVerifiedPurchases({ customerId: CUSTOMER, purchases, now: NOW }).count).toBe(0);
  });

  it("prouve qu'une demande de devis non validée ne donne aucun point", () => {
    const purchases = [
      delivered("order-1", "2026-12-01T10:00:00.000Z"),
      delivered("order-2", "2026-12-02T10:00:00.000Z"),
      delivered("order-3", "2026-12-03T10:00:00.000Z"),
    ];
    for (const source of ["quote_request", "offer", "dossier", "cancelled_order"] as const) {
      const result = countVerifiedPurchases({ customerId: CUSTOMER, purchases, source, now: NOW });
      expect(result.counted).toBe(0);
      const progress = evaluateProgress({
        customerId: CUSTOMER,
        purchases,
        settings: defaultProgramSettings,
        now: NOW,
        source,
      });
      expect(progress.deliveredCount).toBe(0);
      expect(progress.eligible).toBe(false);
    }
  });

  it("un devis et une offre en attente ne complètent pas le seuil de trois commandes", () => {
    const purchases = [
      delivered("order-1", "2026-12-01T10:00:00.000Z"),
      delivered("order-2", "2026-12-02T10:00:00.000Z"),
      { orderId: "offer-pending", customerId: CUSTOMER, status: "confirmed", deliveredAt: null },
      { orderId: "dossier-open", customerId: CUSTOMER, status: "open", deliveredAt: null },
    ];
    const progress = evaluateProgress({ customerId: CUSTOMER, purchases, settings: defaultProgramSettings, now: NOW });
    expect(progress.deliveredCount).toBe(2);
    expect(progress.remaining).toBe(1);
    expect(progress.eligible).toBe(false);
    expect(progress.percent).toBe(66);
  });

  it("atteint le seuil configuré à trois commandes livrées", () => {
    const purchases = [
      delivered("order-1", "2026-12-01T10:00:00.000Z"),
      delivered("order-2", "2026-12-02T10:00:00.000Z"),
      delivered("order-3", "2026-12-03T10:00:00.000Z"),
    ];
    const progress = evaluateProgress({ customerId: CUSTOMER, purchases, settings: defaultProgramSettings, now: NOW });
    expect(progress.deliveredCount).toBe(3);
    expect(progress.remaining).toBe(0);
    expect(progress.percent).toBe(100);
    expect(progress.eligible).toBe(true);
    expect(progress.nextStep).toBe("offer_available");
    expect(progress.activeBenefits).toEqual([]);
    expect(progress.exclusiveTerritory).toBeNull();
  });

  it("respecte un seuil administrable différent de trois", () => {
    const settings = { ...defaultProgramSettings, threshold: 5 };
    const purchases = [
      delivered("order-1", "2026-12-01T10:00:00.000Z"),
      delivered("order-2", "2026-12-02T10:00:00.000Z"),
      delivered("order-3", "2026-12-03T10:00:00.000Z"),
      delivered("order-4", "2026-12-04T10:00:00.000Z"),
    ];
    const progress = evaluateProgress({ customerId: CUSTOMER, purchases, settings, now: NOW });
    expect(progress.threshold).toBe(5);
    expect(progress.remaining).toBe(1);
    expect(progress.eligible).toBe(false);
    expect(progress.percent).toBe(80);
  });

  it("borne la configuration administrable", () => {
    expect(normalizeProgramSettings({ threshold: 0 }, NOW)).toEqual({ ok: false, error: "THRESHOLD_OUT_OF_RANGE" });
    expect(normalizeProgramSettings({ threshold: 51 }, NOW)).toEqual({ ok: false, error: "THRESHOLD_OUT_OF_RANGE" });
    expect(normalizeProgramSettings({ periodDays: 5 }, NOW)).toEqual({ ok: false, error: "PERIOD_OUT_OF_RANGE" });
    const ok = normalizeProgramSettings({ threshold: 4, periodDays: 180 }, NOW);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.settings.threshold).toBe(4);
      expect(ok.settings.periodDays).toBe(180);
      expect(ok.settings.updatedAt).toBe(NOW);
      expect(ok.settings.benefitsApproved).toBe(false);
    }
  });
});

describe("programme distributeur — proposition, conditions versionnées et acceptation", () => {
  it("refuse une proposition sans zone, sans version ou sans durée valide", () => {
    const base = proposal();
    expect(validateProposalTerms({
      terms: { ...base.terms, zone: { code: "", label: "", exclusive: false } },
      validUntil: base.validUntil, issuedAt: base.issuedAt, settings: defaultProgramSettings,
    })).toEqual({ ok: false, error: "TERRITORY_CODE_REQUIRED" });
    expect(validateProposalTerms({
      terms: { ...base.terms, version: "  " },
      validUntil: base.validUntil, issuedAt: base.issuedAt, settings: defaultProgramSettings,
    })).toEqual({ ok: false, error: "VERSION_REQUIRED" });
    expect(validateProposalTerms({
      terms: { ...base.terms, durationDays: 0 },
      validUntil: base.validUntil, issuedAt: base.issuedAt, settings: defaultProgramSettings,
    })).toEqual({ ok: false, error: "DURATION_OUT_OF_RANGE" });
  });

  it("exige une règle datée et approuvée pour toute remise", () => {
    const base = proposal();
    const withDiscount = {
      ...base.terms,
      benefits: [{ kind: "offer_discount" as const, label: "Remise distributeur", discountPercent: 5 }],
    };
    expect(validateProposalTerms({
      terms: withDiscount, validUntil: base.validUntil, issuedAt: base.issuedAt, settings: defaultProgramSettings,
    })).toEqual({ ok: false, error: "BENEFIT_NOT_APPROVED" });
    expect(validateProposalTerms({
      terms: withDiscount, validUntil: base.validUntil, issuedAt: base.issuedAt,
      settings: { ...defaultProgramSettings, benefitsApproved: true },
    })).toEqual({ ok: false, error: "DISCOUNT_NOT_APPROVED" });
    expect(validateProposalTerms({
      terms: withDiscount, validUntil: base.validUntil, issuedAt: base.issuedAt,
      settings: { ...defaultProgramSettings, benefitsApproved: true },
      approvedRuleAt: "2026-12-19T00:00:00.000Z",
    })).toEqual({ ok: true });
  });

  it("refuse une exclusivité sans zone et durée explicites", () => {
    const base = proposal();
    expect(validateProposalTerms({
      terms: { ...base.terms, zone: { code: "TR-KONYA", label: "Konya", exclusive: true }, durationDays: 0 },
      validUntil: base.validUntil, issuedAt: base.issuedAt, settings: defaultProgramSettings,
    })).toEqual({ ok: false, error: "DURATION_OUT_OF_RANGE" });
  });

  it("accepte une proposition seulement avec la version, la zone et la durée exactes", () => {
    const base = proposal();
    expect(acceptProposal({
      proposal: base, actorId: CUSTOMER, now: NOW,
      acceptedVersion: "2026.11", acceptedZoneCode: "TR-KONYA", acceptedDurationDays: 365,
    })).toEqual({ ok: false, error: "TERMS_MISMATCH" });
    expect(acceptProposal({
      proposal: base, actorId: CUSTOMER, now: NOW,
      acceptedVersion: "2026.12", acceptedZoneCode: "TR-ANKARA", acceptedDurationDays: 365,
    })).toEqual({ ok: false, error: "TERMS_MISMATCH" });
    const ok = acceptProposal({
      proposal: base, actorId: CUSTOMER, now: NOW,
      acceptedVersion: "2026.12", acceptedZoneCode: "TR-KONYA", acceptedDurationDays: 365,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.proposal.state).toBe("accepted");
      expect(ok.proposal.decidedAt).toBe(NOW);
      expect(ok.proposal.terms.version).toBe("2026.12");
      expect(ok.event.action).toBe("accepted");
      expect(ok.event.version).toBe("2026.12");
    }
  });

  it("refuse l'acceptation après la limite de validité", () => {
    const base = proposal();
    expect(acceptProposal({
      proposal: base, actorId: CUSTOMER, now: "2027-01-21T12:00:00.000Z",
      acceptedVersion: "2026.12", acceptedZoneCode: "TR-KONYA", acceptedDurationDays: 365,
    })).toEqual({ ok: false, error: "EXPIRED" });
  });

  it("refuse toute acceptation d'une proposition expirée, refusée ou révoquée", () => {
    const base = proposal();
    expect(acceptProposal({
      proposal: { ...base, state: "expired" }, actorId: CUSTOMER, now: NOW,
      acceptedVersion: "2026.12", acceptedZoneCode: "TR-KONYA", acceptedDurationDays: 365,
    })).toEqual({ ok: false, error: "EXPIRED" });
    expect(acceptProposal({
      proposal: { ...base, state: "declined" }, actorId: CUSTOMER, now: NOW,
      acceptedVersion: "2026.12", acceptedZoneCode: "TR-KONYA", acceptedDurationDays: 365,
    })).toEqual({ ok: false, error: "ALREADY_DECIDED" });
    expect(acceptProposal({
      proposal: { ...base, state: "revoked" }, actorId: CUSTOMER, now: NOW,
      acceptedVersion: "2026.12", acceptedZoneCode: "TR-KONYA", acceptedDurationDays: 365,
    })).toEqual({ ok: false, error: "REVOKED" });
  });

  it("enregistre le refus et l'expiration sans effacer la version", () => {
    const base = proposal();
    const declined = declineProposal({ proposal: base, actorId: CUSTOMER, now: NOW, note: "Zone déjà couverte" });
    expect(declined.ok).toBe(true);
    if (declined.ok) {
      expect(declined.proposal.state).toBe("declined");
      expect(declined.proposal.terms.version).toBe("2026.12");
      expect(declined.event.action).toBe("declined");
    }
    const expired = expireProposal({ proposal: base, now: "2027-01-21T12:00:00.000Z" });
    expect(expired.ok).toBe(true);
    if (expired.ok) expect(expired.proposal.state).toBe("expired");
    expect(expireProposal({ proposal: base, now: NOW })).toEqual({ ok: false, error: "NOT_EXPIRED" });
  });

  it("révoque une proposition acceptée avec motif et conserve l'historique", () => {
    const accepted = acceptProposal({
      proposal: proposal(), actorId: CUSTOMER, now: NOW,
      acceptedVersion: "2026.12", acceptedZoneCode: "TR-KONYA", acceptedDurationDays: 365,
    });
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;
    expect(revokeProposal({ proposal: accepted.proposal, actorId: "admin-1", now: NOW, reason: " " }))
      .toEqual({ ok: false, error: "REASON_REQUIRED" });
    const revoked = revokeProposal({
      proposal: accepted.proposal, actorId: "admin-1", now: NOW, reason: "Fin de contrat",
    });
    expect(revoked.ok).toBe(true);
    if (!revoked.ok) return;
    expect(revoked.proposal.state).toBe("revoked");
    expect(revoked.proposal.terms.version).toBe("2026.12");
    const history = appendProposalHistory([], {
      proposalId: "proposal-1", state: "proposed", version: "2026.12", zoneCode: "TR-KONYA", at: NOW,
    });
    const after = appendProposalHistory(history, {
      proposalId: "proposal-1", state: "revoked", version: "2026.12", zoneCode: "TR-KONYA", at: NOW,
    });
    expect(after.map((entry) => entry.state)).toEqual(["proposed", "revoked"]);
  });

  it("n'accorde aucune remise ni droit automatique sans acceptation", () => {
    const progress = evaluateProgress({
      customerId: CUSTOMER,
      purchases: [
        delivered("order-1", "2026-12-01T10:00:00.000Z"),
        delivered("order-2", "2026-12-02T10:00:00.000Z"),
        delivered("order-3", "2026-12-03T10:00:00.000Z"),
      ],
      settings: defaultProgramSettings,
      now: NOW,
    });
    expect(progress.activeBenefits).toEqual([]);
    expect(progress.exclusiveTerritory).toBeNull();
  });
});

describe("programme distributeur — zone, concurrence et rôles", () => {
  const accepted = (proposalId: string): Parameters<typeof isReservationActive>[0] => ({
    proposalId,
    zoneCode: "TR-KONYA",
    state: "accepted",
    startsAt: "2027-01-01T00:00:00.000Z",
    durationDays: 365,
    exclusive: true,
  });

  it("refuse une seconde exclusivité active sur la même zone", () => {
    const existing = [accepted("proposal-1")];
    const decision = reserveTerritory({
      zoneCode: "TR-KONYA", exclusive: true, now: "2027-02-01T00:00:00.000Z",
      existing, proposal: { id: "proposal-2", startsAt: "2027-02-01T00:00:00.000Z", durationDays: 365 },
    });
    expect(decision).toEqual({ ok: false, error: "ZONE_ALREADY_RESERVED", holderProposalId: "proposal-1" });
  });

  it("autorise une seconde proposition non exclusive sur la même zone", () => {
    const decision = reserveTerritory({
      zoneCode: "TR-KONYA", exclusive: false, now: "2027-02-01T00:00:00.000Z",
      existing: [accepted("proposal-1")],
      proposal: { id: "proposal-2", startsAt: "2027-02-01T00:00:00.000Z", durationDays: 365 },
    });
    expect(decision.ok).toBe(true);
    if (decision.ok) expect(decision.reservation.exclusive).toBe(false);
  });

  it("libère la zone après l'échéance de l'exclusivité", () => {
    const decision = reserveTerritory({
      zoneCode: "TR-KONYA", exclusive: true, now: "2028-06-01T00:00:00.000Z",
      existing: [accepted("proposal-1")],
      proposal: { id: "proposal-2", startsAt: "2028-06-01T00:00:00.000Z", durationDays: 365 },
    });
    expect(decision.ok).toBe(true);
  });

  it("une acceptation ne donne ni droit admin ni accès stock", () => {
    const capabilities = distributorCapabilities({ userRole: "user", inventoryRole: null });
    expect(capabilities.isAdmin).toBe(false);
    expect(capabilities.hasStockAccess).toBe(false);
    expect(capabilities.canAcceptOwnProposal).toBe(true);
  });
});
