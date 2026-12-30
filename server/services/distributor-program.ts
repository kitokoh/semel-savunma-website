// ── Programme partenaire distributeur (#165, lot P) ─────────────────────────
// Source de vérité additive : réglages datés, propositions versionnées,
// acceptation explicite et réservation exclusive de zone. Le statut commercial
// ne modifie jamais users.role ni inventory_access : il n'ouvre aucun droit
// d'administration ou d'accès magasin.
//
// Règles absolues :
//  - une demande de devis, une offre non acceptée, un dossier ou une commande
//    annulée ne donnent aucun point ; seule une commande livrée en donne un ;
//  - une proposition n'accorde rien avant l'acceptation explicite du client ;
//  - l'exclusivité territoriale exige une zone et une durée, et la base
//    refuse une seconde exclusivité active sur la même zone ;
//  - aucune remise n'est appliquée sans règle datée et visible par l'admin.

import { and, asc, eq, sql } from "drizzle-orm";
import { isUniqueViolation } from "../_core/db-errors";
import { atomic, db } from "../_core/db";
import {
  auditLog,
  commercialDossiers,
  commercialOffers,
  commercialOrders,
  distributorProgramSettings,
  distributorProposalEvents,
  distributorProposals,
  inventoryAccess,
  users,
} from "../../drizzle/schema";
import {
  acceptProposal,
  countVerifiedPurchases,
  declineProposal,
  defaultProgramSettings,
  evaluateProgress,
  expireProposal,
  normalizeProgramSettings,
  reserveTerritory,
  revokeProposal,
  validateProposalTerms,
  type Benefit,
  type Proposal,
  type ProposalEvent,
  type ProposalTerms,
  type VerifiedPurchase,
} from "../../shared/distributor-program";
import { writeAudit } from "../db";
import { sendPushToAdmins, sendPushToUser } from "./fcm";

export type DistributorProgramSettings = typeof distributorProgramSettings.$inferSelect;
export type DistributorProposalRow = typeof distributorProposals.$inferSelect;

export type ProposalIssueInput = {
  customerEmail: string;
  terms: ProposalTerms;
  validUntil: string;
  issuedBy: string;
  issuedByEmail?: string | null;
};

export type ProposalDecisionInput = {
  proposalId: string;
  actorId: string;
  actorEmail?: string | null;
  now: string;
};

function settingsFromRow(row: DistributorProgramSettings) {
  return {
    threshold: row.threshold,
    periodDays: row.periodDays,
    benefitsApproved: row.benefitsApproved,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function proposalFromRow(row: DistributorProposalRow): Proposal {
  return {
    id: row.id,
    customerId: row.customerId,
    state: row.state as Proposal["state"],
    issuedAt: row.issuedAt.toISOString(),
    issuedBy: row.issuedBy ?? "",
    validUntil: row.validUntil.toISOString(),
    decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
    decidedBy: row.decidedBy ?? null,
    decisionNote: row.decisionNote ?? null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    revokedBy: row.revokedBy ?? null,
    revokedReason: row.revokedReason ?? null,
    terms: {
      version: row.termsVersion,
      zone: { code: row.zoneCode, label: row.zoneLabel, exclusive: row.exclusive },
      startsAt: row.issuedAt.toISOString(),
      durationDays: row.durationDays,
      commitment: row.commitment,
      benefits: (row.benefits ?? []) as Benefit[],
    },
  };
}

async function notifyBothSides(input: {
  customerId: string;
  proposalId: string;
  title: string;
  body: string;
  kind: string;
}) {
  // Notification des deux parties, sans e-mail réel : push interne si des
  // appareils sont enregistrés, sinon l'événement reste dans l'historique.
  const [customerPush, adminPush] = await Promise.all([
    sendPushToUser(input.customerId, {
      title: input.title,
      body: input.body,
      data: { kind: input.kind, proposalId: input.proposalId },
    }).catch(() => ({ sent: 0, failed: 0 })),
    sendPushToAdmins({
      title: input.title,
      body: input.body,
      data: { kind: input.kind, proposalId: input.proposalId },
    }).catch(() => ({ sent: 0, failed: 0 })),
  ]);
  return {
    customerPushSent: "sent" in customerPush ? customerPush.sent : 0,
    adminPushSent: "sent" in adminPush ? adminPush.sent : 0,
  };
}

/** Réglages administrables : seuil, période et approbation des avantages. */
export async function readDistributorSettings() {
  const [row] = await db.select().from(distributorProgramSettings)
    .where(eq(distributorProgramSettings.id, 1)).limit(1);
  return row ? settingsFromRow(row) : defaultProgramSettings;
}

export async function saveDistributorSettings(input: {
  threshold?: number;
  periodDays?: number;
  benefitsApproved?: boolean;
  actorId: string;
  actorEmail?: string | null;
  now?: string;
}) {
  const now = input.now ?? new Date().toISOString();
  const current = await readDistributorSettings();
  const normalized = normalizeProgramSettings(
    {
      threshold: input.threshold,
      periodDays: input.periodDays,
      benefitsApproved: input.benefitsApproved,
    },
    now,
    current,
  );
  if (!normalized.ok) return normalized;
  const { settings } = normalized;
  const [row] = await db.insert(distributorProgramSettings).values({
    id: 1,
    threshold: settings.threshold,
    periodDays: settings.periodDays,
    benefitsApproved: settings.benefitsApproved,
    approvedRuleAt: settings.benefitsApproved ? new Date(now) : null,
    updatedBy: input.actorId,
    updatedAt: new Date(now),
  }).onConflictDoUpdate({
    target: distributorProgramSettings.id,
    set: {
      threshold: settings.threshold,
      periodDays: settings.periodDays,
      benefitsApproved: settings.benefitsApproved,
      approvedRuleAt: settings.benefitsApproved ? new Date(now) : null,
      updatedBy: input.actorId,
      updatedAt: new Date(now),
    },
  }).returning();
  await writeAudit({
    actorId: input.actorId,
    actorEmail: input.actorEmail ?? null,
    action: "distributor_program.settings_updated",
    entity: "distributor_program_settings",
    entityId: "1",
    before: current,
    after: settings,
  });
  return { ok: true as const, settings: row ? settingsFromRow(row) : settings };
}

/**
 * Commandes livrées et vérifiables d'un client. La source de vérité reste le
 * parcours commercial unifié (#159–#162) : seules les commandes dont le statut
 * est `delivered` et dont la date de livraison est connue comptent.
 */
export async function verifiedPurchasesFor(customerId: string): Promise<VerifiedPurchase[]> {
  // Un dossier ne porte pas de colonne customer_id : le rattachement au
  // compte se fait par l'e-mail du client (même règle que `mine`).
  const rows = await db.execute(sql`
    select o.id as order_id,
           o.status as status,
           (select max(s.delivered_at) from commercial_shipments s
             where s.order_id = o.id and s.status = 'delivered') as delivered_at,
           exists (select 1 from audit_log a
                    where a.entity = 'commercial_order' and a.entity_id = o.id::text
                      and a.action = 'commercial_order.cancelled') as cancelled
      from commercial_orders o
      join commercial_dossiers d on d.id = o.dossier_id
      join users u on lower(u.email) = lower(d.customer_email)
     where u.id = ${customerId}::uuid
  `);
  const list = (rows as { rows?: Array<Record<string, unknown>> }).rows ?? [];
  return list.map((row) => ({
    orderId: String(row.order_id),
    customerId,
    status: String(row.status),
    deliveredAt: row.delivered_at ? new Date(row.delivered_at as string).toISOString() : null,
    // Une commande annulée est identifiée par son statut ou par l'événement
    // d'audit ; le modèle pur refuse dans les deux cas d'y compter un point.
    cancelledAt: row.cancelled ? new Date().toISOString() : null,
  }));
}

/** Progression du client, calculée par le modèle pur partagé. */
export async function distributorProgress(input: { customerId: string; now?: string }) {
  const now = input.now ?? new Date().toISOString();
  const settings = await readDistributorSettings();
  const purchases = await verifiedPurchasesFor(input.customerId);
  return evaluateProgress({ customerId: input.customerId, purchases, settings, now });
}

async function appendEvent(input: {
  proposalId: string;
  event: ProposalEvent;
  actorId: string | null;
}) {
  await db.insert(distributorProposalEvents).values({
    proposalId: input.proposalId,
    action: input.event.action,
    actorId: input.actorId,
    actorRole: input.event.actorRole,
    termsVersion: input.event.version,
    detail: input.event.detail ?? null,
    createdAt: new Date(input.event.at),
  });
}

/**
 * Émet une proposition datée et versionnée. Aucun avantage n'est actif avant
 * l'acceptation ; l'émission n'écrit ni rôle ni accès magasin.
 */
export async function issueDistributorProposal(input: ProposalIssueInput) {
  const now = new Date().toISOString();
  const settings = await readDistributorSettings();
  const [customer] = await db.select({ id: users.id, email: users.email })
    .from(users).where(eq(users.email, input.customerEmail.trim().toLowerCase())).limit(1);
  if (!customer) return { ok: false as const, error: "CUSTOMER_NOT_FOUND" as const };

  const [settingsRow] = await db.select({ approvedRuleAt: distributorProgramSettings.approvedRuleAt })
    .from(distributorProgramSettings).where(eq(distributorProgramSettings.id, 1)).limit(1);
  const validation = validateProposalTerms({
    terms: input.terms,
    validUntil: input.validUntil,
    issuedAt: now,
    settings,
    approvedRuleAt: settingsRow?.approvedRuleAt ? settingsRow.approvedRuleAt.toISOString() : null,
  });
  if (!validation.ok) return validation;

  const id = crypto.randomUUID();
  const [row] = await db.insert(distributorProposals).values({
    id,
    customerId: customer.id,
    customerEmail: customer.email,
    zoneCode: input.terms.zone.code,
    zoneLabel: input.terms.zone.label,
    exclusive: input.terms.zone.exclusive,
    termsVersion: input.terms.version,
    durationDays: input.terms.durationDays,
    commitment: input.terms.commitment,
    benefits: input.terms.benefits,
    state: "proposed",
    issuedAt: new Date(now),
    issuedBy: input.issuedBy,
    validUntil: new Date(input.validUntil),
  }).returning();
  await appendEvent({
    proposalId: id,
    actorId: input.issuedBy,
    event: {
      proposalId: id,
      action: "issued",
      at: now,
      actorId: input.issuedBy,
      actorRole: "admin",
      version: input.terms.version,
      detail: input.terms.zone.code,
    },
  });
  await writeAudit({
    actorId: input.issuedBy,
    actorEmail: input.issuedByEmail ?? null,
    action: "distributor_proposal.issued",
    entity: "distributor_proposal",
    entityId: id,
    after: { version: input.terms.version, zone: input.terms.zone.code, exclusive: input.terms.zone.exclusive },
  });
  const notification = await notifyBothSides({
    customerId: customer.id,
    proposalId: id,
    title: "Proposition partenaire distributeur",
    body: `${input.terms.zone.label} · version ${input.terms.version}`,
    kind: "distributor_proposal",
  });
  return { ok: true as const, proposal: row ? proposalFromRow(row) : null, notification };
}

export async function listDistributorProposalsForCustomer(customerId: string) {
  const rows = await db.select().from(distributorProposals)
    .where(eq(distributorProposals.customerId, customerId))
    .orderBy(asc(distributorProposals.issuedAt));
  return rows.map(proposalFromRow);
}

export async function listDistributorProposals() {
  return db.select().from(distributorProposals).orderBy(asc(distributorProposals.issuedAt));
}

export async function listProposalHistory(proposalId: string) {
  return db.select().from(distributorProposalEvents)
    .where(eq(distributorProposalEvents.proposalId, proposalId))
    .orderBy(asc(distributorProposalEvents.createdAt));
}

/** Acceptation explicite : la version, la zone et la durée doivent correspondre. */
export async function acceptDistributorProposal(input: ProposalDecisionInput & {
  acceptedVersion: string;
  acceptedZoneCode: string;
  acceptedDurationDays: number;
}) {
  const [row] = await db.select().from(distributorProposals)
    .where(eq(distributorProposals.id, input.proposalId)).limit(1);
  if (!row) return { ok: false as const, error: "NOT_FOUND" as const };
  if (row.customerId !== input.actorId) return { ok: false as const, error: "FORBIDDEN" as const };

  const current = proposalFromRow(row);
  const decision = acceptProposal({
    proposal: current,
    actorId: input.actorId,
    now: input.now,
    acceptedVersion: input.acceptedVersion,
    acceptedZoneCode: input.acceptedZoneCode,
    acceptedDurationDays: input.acceptedDurationDays,
  });
  if (!decision.ok) {
    if (decision.error === "EXPIRED" && current.state === "proposed") {
      await expireDistributorProposal({ proposalId: row.id, now: input.now });
    }
    return { ok: false as const, error: decision.error };
  }

  const existingRows = await db.select().from(distributorProposals)
    .where(and(eq(distributorProposals.zoneCode, row.zoneCode), eq(distributorProposals.state, "accepted")));
  const reservation = reserveTerritory({
    zoneCode: row.zoneCode,
    exclusive: row.exclusive,
    now: input.now,
    existing: existingRows.filter((other) => other.id !== row.id).map(proposalFromRow).map((other) => ({
      proposalId: other.id,
      zoneCode: other.terms.zone.code,
      state: other.state,
      startsAt: other.terms.startsAt,
      durationDays: other.terms.durationDays,
      exclusive: other.terms.zone.exclusive,
    })),
    proposal: { id: row.id, startsAt: row.issuedAt.toISOString(), durationDays: row.durationDays },
  });
  if (!reservation.ok) return { ok: false as const, error: reservation.error };

  try {
    // Un seul UPDATE conditionnel par proposition concurrente : la base
    // départage, et l'index unique partiel refuse la seconde exclusivité.
    // Les deux requêtes partent dans le même batch : la première est un
    // SELECT de verrouillage (aucun résultat lu), la seconde porte la
    // décision. Le résultat du batch est [rows, updated, event].
    const [updated] = await atomic((d) => [
      d.select({ id: distributorProposals.id }).from(distributorProposals)
        .where(eq(distributorProposals.id, row.id)).for("update"),
      d.update(distributorProposals).set({
        state: "accepted",
        decidedAt: new Date(input.now),
        decidedBy: input.actorId,
        updatedAt: new Date(input.now),
      }).where(and(
        eq(distributorProposals.id, row.id),
        eq(distributorProposals.state, "proposed"),
        sql`exists (select 1 from distributor_proposals p where p.id = ${row.id}::uuid
          and p.state = 'proposed'
          and p.terms_version = ${input.acceptedVersion}
          and p.zone_code = ${input.acceptedZoneCode}
          and p.duration_days = ${input.acceptedDurationDays})`,
      )).returning(),
      d.insert(distributorProposalEvents).values({
        proposalId: row.id,
        action: "accepted",
        actorId: input.actorId,
        actorRole: "customer",
        termsVersion: row.termsVersion,
        createdAt: new Date(input.now),
      }).returning(),
    ]);
    if (!updated) return { ok: false as const, error: "ALREADY_DECIDED" as const };
  } catch (error) {
    if (isUniqueViolation(error, "distributor_proposals_zone_exclusive_uq")) {
      return { ok: false as const, error: "ZONE_ALREADY_RESERVED" as const };
    }
    throw error;
  }

  await writeAudit({
    actorId: input.actorId,
    actorEmail: input.actorEmail ?? null,
    action: "distributor_proposal.accepted",
    entity: "distributor_proposal",
    entityId: row.id,
    after: { version: row.termsVersion, zone: row.zoneCode, exclusive: row.exclusive },
  });
  const notification = await notifyBothSides({
    customerId: row.customerId,
    proposalId: row.id,
    title: "Proposition partenaire acceptée",
    body: `${row.zoneLabel} · version ${row.termsVersion}`,
    kind: "distributor_proposal",
  });
  const [fresh] = await db.select().from(distributorProposals)
    .where(eq(distributorProposals.id, row.id)).limit(1);
  return { ok: true as const, proposal: fresh ? proposalFromRow(fresh) : decision.proposal, notification };
}

export async function declineDistributorProposal(input: ProposalDecisionInput & { note?: string | null }) {
  const [row] = await db.select().from(distributorProposals)
    .where(eq(distributorProposals.id, input.proposalId)).limit(1);
  if (!row) return { ok: false as const, error: "NOT_FOUND" as const };
  if (row.customerId !== input.actorId) return { ok: false as const, error: "FORBIDDEN" as const };
  const decision = declineProposal({
    proposal: proposalFromRow(row),
    actorId: input.actorId,
    now: input.now,
    note: input.note ?? null,
  });
  if (!decision.ok) return { ok: false as const, error: decision.error };
  const [updated] = await db.update(distributorProposals).set({
    state: "declined",
    decidedAt: new Date(input.now),
    decidedBy: input.actorId,
    decisionNote: input.note ?? null,
    updatedAt: new Date(input.now),
  }).where(and(eq(distributorProposals.id, row.id), eq(distributorProposals.state, "proposed"))).returning();
  if (!updated) return { ok: false as const, error: "ALREADY_DECIDED" as const };
  await appendEvent({ proposalId: row.id, event: decision.event, actorId: input.actorId });
  await writeAudit({
    actorId: input.actorId,
    actorEmail: input.actorEmail ?? null,
    action: "distributor_proposal.declined",
    entity: "distributor_proposal",
    entityId: row.id,
    after: { note: input.note ?? null },
  });
  await notifyBothSides({
    customerId: row.customerId,
    proposalId: row.id,
    title: "Proposition partenaire refusée",
    body: `${row.zoneLabel} · version ${row.termsVersion}`,
    kind: "distributor_proposal",
  });
  return { ok: true as const, proposal: proposalFromRow(updated) };
}

/** Expiration : une proposition non décidée au-delà de sa validité. */
export async function expireDistributorProposal(input: { proposalId: string; now: string }) {
  const [row] = await db.select().from(distributorProposals)
    .where(eq(distributorProposals.id, input.proposalId)).limit(1);
  if (!row) return { ok: false as const, error: "NOT_FOUND" as const };
  const decision = expireProposal({ proposal: proposalFromRow(row), now: input.now });
  if (!decision.ok) return { ok: false as const, error: decision.error };
  const [updated] = await db.update(distributorProposals).set({
    state: "expired",
    updatedAt: new Date(input.now),
  }).where(and(
    eq(distributorProposals.id, row.id),
    eq(distributorProposals.state, "proposed"),
    sql`${distributorProposals.validUntil} < ${new Date(input.now)}`,
  )).returning();
  if (!updated) return { ok: false as const, error: "NOT_EXPIRED" as const };
  await appendEvent({ proposalId: row.id, event: decision.event, actorId: null });
  await writeAudit({
    actorId: null,
    action: "distributor_proposal.expired",
    entity: "distributor_proposal",
    entityId: row.id,
    after: { version: row.termsVersion },
  });
  await notifyBothSides({
    customerId: row.customerId,
    proposalId: row.id,
    title: "Proposition partenaire expirée",
    body: `${row.zoneLabel} · version ${row.termsVersion}`,
    kind: "distributor_proposal",
  });
  return { ok: true as const, proposal: proposalFromRow(updated) };
}

/** Révocation par l'administration : le statut retombe, l'historique reste. */
export async function revokeDistributorProposal(input: {
  proposalId: string;
  actorId: string;
  actorEmail?: string | null;
  reason: string;
  now: string;
}) {
  const [row] = await db.select().from(distributorProposals)
    .where(eq(distributorProposals.id, input.proposalId)).limit(1);
  if (!row) return { ok: false as const, error: "NOT_FOUND" as const };
  const decision = revokeProposal({
    proposal: proposalFromRow(row),
    actorId: input.actorId,
    now: input.now,
    reason: input.reason,
  });
  if (!decision.ok) return { ok: false as const, error: decision.error };
  const [updated] = await db.update(distributorProposals).set({
    state: "revoked",
    revokedAt: new Date(input.now),
    revokedBy: input.actorId,
    revokedReason: input.reason.trim(),
    updatedAt: new Date(input.now),
  }).where(and(
    eq(distributorProposals.id, row.id),
    sql`${distributorProposals.state} in ('proposed','accepted')`,
  )).returning();
  if (!updated) return { ok: false as const, error: "NOT_ACCEPTED" as const };
  await appendEvent({ proposalId: row.id, event: decision.event, actorId: input.actorId });
  await writeAudit({
    actorId: input.actorId,
    actorEmail: input.actorEmail ?? null,
    action: "distributor_proposal.revoked",
    entity: "distributor_proposal",
    entityId: row.id,
    before: { state: row.state },
    after: { state: "revoked", reason: input.reason.trim() },
  });
  await notifyBothSides({
    customerId: row.customerId,
    proposalId: row.id,
    title: "Proposition partenaire révoquée",
    body: `${row.zoneLabel} · version ${row.termsVersion}`,
    kind: "distributor_proposal",
  });
  return { ok: true as const, proposal: proposalFromRow(updated) };
}

/** Vérifie qu'une acceptation n'a créé ni droit admin ni accès stock. */
export async function distributorAccountBoundaries(userId: string) {
  const [account] = await db.select({ id: users.id, role: users.role })
    .from(users).where(eq(users.id, userId)).limit(1);
  const access = await db.select({ id: inventoryAccess.id, role: inventoryAccess.role })
    .from(inventoryAccess).where(eq(inventoryAccess.userId, userId));
  return {
    isAdmin: account?.role === "admin",
    hasStockAccess: access.length > 0,
    stockRoles: access.map((row) => row.role),
  };
}

/**
 * Point d'entrée de contrôle des achats : les devis, offres et dossiers ne
 * comptent jamais, seule une commande livrée compte. Utilisé par les tests et
 * la recette pour vérifier la source de vérité.
 */
export function purchasePoints(input: {
  customerId: string;
  purchases: VerifiedPurchase[];
  source?: "order" | "quote_request" | "offer" | "dossier" | "cancelled_order";
  now: string;
  periodDays?: number;
}) {
  return countVerifiedPurchases(input);
}

export const distributorProgramTables = {
  distributorProgramSettings,
  distributorProposals,
  distributorProposalEvents,
  commercialOrders,
  commercialOffers,
  commercialDossiers,
  auditLog,
};
