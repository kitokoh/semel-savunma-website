/**
 * Draft-review contract only. No I/O or authority to send.
 *
 * Inputs named Trusted must be loaded from a dedicated server-owned civilian
 * verification and suppression store, never reconstructed from CSV, mailbox
 * contacts, AI output, or request JSON. This module does not implement that store.
 * Missing verification, missing permission, or a mixed/unknown recipient is ineligible.
 * Directory presence alone is not contact permission. Both fields need separate review.
 * Trusted revisions must advance on any edit or re-verification, including restores and
 * preference changes, so reverting text or re-enabling a preference cannot revive approval.
 * If ever wired: resolve current trusted records and verify the operator's permission
 * before each approval; never accept a saved approval from a browser/importer or log it.
 * History must summarize all verified aliases across canonical business recipient ID,
 * normalized address, and organization (including organization-wide suppression).
 * Unknown coverage is not an empty history. "Confirmed" excludes SMTP's mere queue
 * acceptance and every uncertain outcome. A pending or uncertain attempt stays
 * blocked until reconciled intentionally; never retry automatically.
 * This checker alone does not reserve anything. Any future delivery implementation
 * must recheck and consume the exact approval, lock canonical IDs/address/org keys
 * in one transaction, and reserve a uniquely identified pending attempt before
 * external effects. Concurrent reviewers must not start duplicate attempts.
 */
export const AGRICULTURE_SCOPE = "civil-agricultural-machinery";
export const MAX_EXACT_RECIPIENTS = 10;
const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

type Content = Readonly<{ subject: string; body: string; signature: string }>;
export type TrustedAgricultureDraft = Content & Readonly<{
  id: string;
  revision: string;
  scope: typeof AGRICULTURE_SCOPE;
  recipientIds: readonly string[];
}>;
export type TrustedAgricultureRecipient = Readonly<{
  id: string;
  address: string;
  businessRecipientId: string;
  organizationId: string;
  scope: typeof AGRICULTURE_SCOPE;
  scopeFinding: "exclusively_civil_agriculture" | "mixed" | "unknown";
  sourceKind: "approved_directory" | "approved_document";
  sourceId: string;
  evidenceRevision: string;
  verifiedUntil: number;
  preference: "permitted" | "opted_out" | "unknown";
  preferenceRevision: string;
}>;
export type TrustedAgricultureMaterialReview = Content & Readonly<{
  draftId: string;
  draftRevision: string;
  scope: typeof AGRICULTURE_SCOPE;
  finding: "exclusively_civil_agriculture" | "mixed" | "unknown";
  reviewRevision: string;
  verifiedUntil: number;
}>;
export type TrustedAgricultureHistory = Readonly<{
  scope: typeof AGRICULTURE_SCOPE;
  businessRecipientId: string;
  normalizedAddress: string;
  organizationId: string;
  revision: string;
  lastConfirmedContactAt: number | null;
  unresolvedDelivery: "none" | "pending" | "uncertain";
}>;
export type TrustedAgricultureReviewContext = Readonly<{
  approvedSourceIds: ReadonlySet<string>;
  recipients: ReadonlyMap<string, TrustedAgricultureRecipient>;
  materialReview: TrustedAgricultureMaterialReview | null;
  historyByContactId: ReadonlyMap<string, TrustedAgricultureHistory>;
  nowMs: number;
}>;
export type AgricultureRecipientReview = Readonly<{
  id: string;
  address: string;
  organizationId: string;
  action: "first_contact" | "manual_follow_up";
  historyRevision: string;
  lastConfirmedContactAt: number | null;
}>;
type DisplayRecipient = AgricultureRecipientReview;
type SnapshotRecipient = DisplayRecipient & Readonly<{
  sourceKind: TrustedAgricultureRecipient["sourceKind"];
  sourceId: string;
  evidenceRevision: string;
  preferenceRevision: string;
  businessRecipientId: string;
}>;
export type PreparedAgriculturePreview = Content & Readonly<{
  draftId: string;
  draftRevision: string;
  recipients: readonly DisplayRecipient[];
}>;
export type ConfirmedAgriculturePreview = PreparedAgriculturePreview & Readonly<{
  explicitlyConfirmed: true;
}>;
export type AgricultureApproval = Content & Readonly<{
  draftId: string;
  draftRevision: string;
  scope: typeof AGRICULTURE_SCOPE;
  approverId: string;
  approvedAt: number;
  expiresAt: number;
  materialRevision: string;
  recipients: readonly SnapshotRecipient[];
}>;
type Rejection = "invalid_draft" | "unverified_material" | "ineligible_recipient"
  | "preview_mismatch" | "approval_expired" | "approval_stale"
  | "duplicate_recipient" | "history_unavailable" | "delivery_pending" | "delivery_uncertain";
type Failure = Readonly<{ ok: false; reason: Rejection }>;
const fail = (reason: Rejection): Failure => ({ ok: false, reason });

const isId = (value: string) =>
  typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}(?![\s\S])/.test(value);
const isTime = (value: number) => Number.isSafeInteger(value) && value >= 0;
const sameContent = (a: Content, b: Content) =>
  a.subject === b.subject && a.body === b.body && a.signature === b.signature;
const plain = (value: string, limit: number) => typeof value === "string"
  && Buffer.byteLength(value, "utf8") <= limit
  && !/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(value);
const addressIsSingle = (address: string) => {
  if (typeof address !== "string" || address.length > 254 || /[^\x21-\x7e]/.test(address)) return false;
  const [local, host, ...rest] = address.split("@");
  return !rest.length && !!local && !!host && local.length <= 64
    && /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i.test(local)
    && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(host);
};

function resolve(draft: TrustedAgricultureDraft, trust: TrustedAgricultureReviewContext):
  Failure | { ok: true; recipients: readonly SnapshotRecipient[]; materialRevision: string; validUntil: number } {
  if (draft.scope !== AGRICULTURE_SCOPE || !isId(draft.id) || !isId(draft.revision)
      || !isTime(trust.nowMs) || !isTime(trust.nowMs + APPROVAL_TTL_MS)
      || !plain(draft.subject, 512) || !draft.subject.trim() || /[\n\t\u2028\u2029]/u.test(draft.subject)
      || !plain(draft.body, 24_000) || !draft.body.trim() || !plain(draft.signature, 4_000)
      || !Array.isArray(draft.recipientIds)
      || draft.recipientIds.length < 1 || draft.recipientIds.length > MAX_EXACT_RECIPIENTS
      || new Set(draft.recipientIds).size !== draft.recipientIds.length) return fail("invalid_draft");
  const material = trust.materialReview;
  if (!material || material.scope !== AGRICULTURE_SCOPE || material.finding !== "exclusively_civil_agriculture"
      || material.draftId !== draft.id || material.draftRevision !== draft.revision
      || !sameContent(material, draft) || !isId(material.reviewRevision)
      || !isTime(material.verifiedUntil) || material.verifiedUntil <= trust.nowMs) {
    return fail("unverified_material");
  }

  let validUntil = material.verifiedUntil;
  const seenAddresses = new Set<string>();
  const seenBusinessRecipients = new Set<string>();
  const seenOrganizations = new Set<string>();
  const recipients: SnapshotRecipient[] = [];
  for (const id of draft.recipientIds) {
    const contact = isId(id) ? trust.recipients.get(id) : undefined;
    if (!contact || contact.id !== id || contact.scope !== AGRICULTURE_SCOPE
        || contact.scopeFinding !== "exclusively_civil_agriculture" || !addressIsSingle(contact.address)
        || !isId(contact.businessRecipientId) || !isId(contact.organizationId)
        || (contact.sourceKind !== "approved_directory" && contact.sourceKind !== "approved_document")
        || !isId(contact.sourceId) || !trust.approvedSourceIds.has(contact.sourceId)
        || !isId(contact.evidenceRevision) || !isTime(contact.verifiedUntil) || contact.verifiedUntil <= trust.nowMs
        || contact.preference !== "permitted" || !isId(contact.preferenceRevision)) {
      return fail("ineligible_recipient");
    }
    const normalizedAddress = contact.address.toLowerCase();
    if (seenAddresses.has(normalizedAddress) || seenBusinessRecipients.has(contact.businessRecipientId)
        || seenOrganizations.has(contact.organizationId)) return fail("duplicate_recipient");
    seenAddresses.add(normalizedAddress);
    seenBusinessRecipients.add(contact.businessRecipientId);
    seenOrganizations.add(contact.organizationId);
    const history = trust.historyByContactId.get(contact.id);
    if (!history || history.scope !== AGRICULTURE_SCOPE || !isId(history.revision)
        || history.businessRecipientId !== contact.businessRecipientId
        || history.normalizedAddress !== normalizedAddress || history.organizationId !== contact.organizationId
        || (history.lastConfirmedContactAt !== null
          && (!isTime(history.lastConfirmedContactAt) || history.lastConfirmedContactAt > trust.nowMs))) {
      return fail("history_unavailable");
    }
    if (history.unresolvedDelivery === "pending") return fail("delivery_pending");
    if (history.unresolvedDelivery === "uncertain") return fail("delivery_uncertain");
    if (history.unresolvedDelivery !== "none") return fail("history_unavailable");
    validUntil = Math.min(validUntil, contact.verifiedUntil);
    recipients.push(Object.freeze({
      id: contact.id, address: contact.address, sourceKind: contact.sourceKind, sourceId: contact.sourceId,
      evidenceRevision: contact.evidenceRevision, preferenceRevision: contact.preferenceRevision,
      organizationId: contact.organizationId, businessRecipientId: contact.businessRecipientId,
      historyRevision: history.revision, lastConfirmedContactAt: history.lastConfirmedContactAt,
      action: history.lastConfirmedContactAt === null ? "first_contact" : "manual_follow_up",
    }));
  }
  return { ok: true, recipients: Object.freeze(recipients), materialRevision: material.reviewRevision, validUntil };
}

const exactRecipients = (approved: readonly DisplayRecipient[], current: readonly DisplayRecipient[]) =>
  Array.isArray(approved) && approved.length === current.length
  && current.every((recipient, i) => approved[i]?.id === recipient.id && approved[i]?.address === recipient.address
    && approved[i]?.organizationId === recipient.organizationId && approved[i]?.action === recipient.action
    && approved[i]?.lastConfirmedContactAt === recipient.lastConfirmedContactAt
    && approved[i]?.historyRevision === recipient.historyRevision);

/** Return only display fields and safe state for a human preview, never evidence records. */
export function prepareAgriculturePreview(
  draft: TrustedAgricultureDraft, trust: TrustedAgricultureReviewContext,
): Failure | { ok: true; preview: PreparedAgriculturePreview } {
  const resolved = resolve(draft, trust);
  if (!resolved.ok) return resolved;
  return { ok: true, preview: Object.freeze({
    draftId: draft.id, draftRevision: draft.revision, subject: draft.subject, body: draft.body,
    signature: draft.signature, recipients: Object.freeze(resolved.recipients.map(r => Object.freeze({
      id: r.id, address: r.address, organizationId: r.organizationId,
      action: r.action, lastConfirmedContactAt: r.lastConfirmedContactAt, historyRevision: r.historyRevision,
    }))),
  }) };
}

/** authorizedApproverId belongs to the authenticated admin session, not the preview payload. */
export function approveExactAgricultureDraft(
  draft: TrustedAgricultureDraft,
  trust: TrustedAgricultureReviewContext,
  preview: ConfirmedAgriculturePreview,
  authorizedApproverId: string,
): Failure | { ok: true; approval: AgricultureApproval } {
  const resolved = resolve(draft, trust);
  if (!resolved.ok) return resolved;
  if (!isId(authorizedApproverId) || preview?.explicitlyConfirmed !== true
      || preview.draftId !== draft.id || preview.draftRevision !== draft.revision
      || !sameContent(preview, draft) || !exactRecipients(preview.recipients, resolved.recipients)) {
    return fail("preview_mismatch");
  }
  return { ok: true, approval: Object.freeze({
    draftId: draft.id, draftRevision: draft.revision, scope: AGRICULTURE_SCOPE, approverId: authorizedApproverId,
    approvedAt: trust.nowMs, expiresAt: Math.min(trust.nowMs + APPROVAL_TTL_MS, resolved.validUntil),
    subject: draft.subject, body: draft.body, signature: draft.signature,
    materialRevision: resolved.materialRevision, recipients: resolved.recipients,
  }) };
}

/** Only assist review status; an approval is not a transport capability or bearer token. */
export function checkAgricultureApproval(
  approval: AgricultureApproval, draft: TrustedAgricultureDraft, trust: TrustedAgricultureReviewContext,
): Failure | { ok: true } {
  if (!isTime(trust.nowMs) || !isTime(approval.approvedAt) || !isTime(approval.expiresAt)
      || approval.approvedAt > trust.nowMs || approval.expiresAt <= trust.nowMs) return fail("approval_expired");
  const resolved = resolve(draft, trust);
  if (!resolved.ok) return resolved;
  if (approval.draftId !== draft.id || approval.draftRevision !== draft.revision
      || approval.scope !== AGRICULTURE_SCOPE || !isId(approval.approverId)
      || approval.expiresAt > Math.min(approval.approvedAt + APPROVAL_TTL_MS, resolved.validUntil)
      || approval.materialRevision !== resolved.materialRevision || !sameContent(approval, draft)
      || !exactRecipients(approval.recipients, resolved.recipients)
      || !resolved.recipients.every((current, i) => {
        const snapshot = approval.recipients[i];
        return snapshot.sourceKind === current.sourceKind && snapshot.sourceId === current.sourceId
          && snapshot.evidenceRevision === current.evidenceRevision
          && snapshot.preferenceRevision === current.preferenceRevision
          && snapshot.businessRecipientId === current.businessRecipientId;
      })) return fail("approval_stale");
  return { ok: true };
}
