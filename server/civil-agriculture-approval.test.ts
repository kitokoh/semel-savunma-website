import { describe, expect, it } from "vitest";
import {
  AGRICULTURE_SCOPE, approveExactAgricultureDraft, checkAgricultureApproval, prepareAgriculturePreview,
  MAX_EXACT_RECIPIENTS, type ConfirmedAgriculturePreview, type TrustedAgricultureDraft,
  type TrustedAgricultureHistory, type TrustedAgricultureRecipient, type TrustedAgricultureReviewContext,
} from "./civil-agriculture-approval";

const now = 1_800_000_000_000;
const verifiedUntil = now + 4 * 86_400_000;
const draft: TrustedAgricultureDraft = {
  id: "draft-1", revision: "3", scope: AGRICULTURE_SCOPE, recipientIds: ["farm-a", "farm-b"],
  subject: "Entretien de moissonneuse", body: "Bonjour,\nDocumentation d’entretien.", signature: "L’équipe\nAtelier Démo",
};
const farm: TrustedAgricultureRecipient = {
  id: "farm-a", address: "atelier@example.invalid", scope: AGRICULTURE_SCOPE,
  businessRecipientId: "recipient-a", organizationId: "org-a",
  scopeFinding: "exclusively_civil_agriculture", sourceKind: "approved_directory", sourceId: "directory-1",
  evidenceRevision: "e1", verifiedUntil, preference: "permitted", preferenceRevision: "p1",
};
const farmB = { ...farm, id: "farm-b", address: "maintenance@example.invalid", businessRecipientId: "recipient-b", organizationId: "org-b" };
const historyFor = (contact: TrustedAgricultureRecipient): TrustedAgricultureHistory => ({
  scope: AGRICULTURE_SCOPE, businessRecipientId: contact.businessRecipientId,
  organizationId: contact.organizationId, normalizedAddress: contact.address.toLowerCase(),
  revision: "h1", lastConfirmedContactAt: null, unresolvedDelivery: "none",
});
const historyA = historyFor(farm);
const historyB = historyFor(farmB);
const displayed = (contact: TrustedAgricultureRecipient) => ({
  id: contact.id, address: contact.address, organizationId: contact.organizationId,
  action: "first_contact" as const, lastConfirmedContactAt: null, historyRevision: "h1",
});
const trust: TrustedAgricultureReviewContext = {
  nowMs: now, approvedSourceIds: new Set(["directory-1"]),
  recipients: new Map([["farm-a", farm], ["farm-b", farmB]]),
  historyByContactId: new Map([["farm-a", historyA], ["farm-b", historyB]]),
  materialReview: {
    draftId: draft.id, draftRevision: draft.revision, scope: AGRICULTURE_SCOPE, finding: "exclusively_civil_agriculture",
    subject: draft.subject, body: draft.body, signature: draft.signature, reviewRevision: "r1", verifiedUntil,
  },
};
const preview: ConfirmedAgriculturePreview = {
  explicitlyConfirmed: true, draftId: draft.id, draftRevision: draft.revision,
  subject: draft.subject, body: draft.body, signature: draft.signature,
  recipients: [displayed(farm), displayed(farmB)],
};
const wrapFarm = (fields: Partial<TrustedAgricultureRecipient>) => ({
  ...trust, recipients: new Map([["farm-a", { ...farm, ...fields }], ["farm-b", farmB]]),
});
const withHistory = (attrs: Partial<TrustedAgricultureHistory>) => ({
  ...trust, historyByContactId: new Map([["farm-a", { ...historyA, ...attrs }], ["farm-b", historyB]]),
});
const approve = (d = draft, t = trust, p: ConfirmedAgriculturePreview = preview, actor = "admin-1") => approveExactAgricultureDraft(d, t, p, actor);

describe("civil agricultural draft approval (offline contract)", () => {
  it("captures and deep-freezes an exact individually enumerated preview and keeps no supplied extra fields", () => {
    const first = { ...preview.recipients[0], privateNotes: "not retained" };
    const p = { ...preview, recipients: [first, preview.recipients[1]] };
    const res = approve(draft, trust, p);
    if (!res.ok) throw Error(res.reason);
    first.address = "replacement@example.invalid";
    expect(res.approval).toMatchObject({
      draftId: "draft-1", draftRevision: "3", approverId: "admin-1", scope: AGRICULTURE_SCOPE,
      subject: draft.subject, body: draft.body, signature: draft.signature, expiresAt: now + 86_400_000,
      recipients: [{ id: "farm-a", address: farm.address }, { id: "farm-b", address: farmB.address }],
    });
    expect(res.approval.recipients[0]).not.toHaveProperty("privateNotes");
    expect(Object.isFrozen(res.approval)).toBe(true);
    expect(Object.isFrozen(res.approval.recipients)).toBe(true);
    expect(Object.isFrozen(res.approval.recipients[0])).toBe(true);
    expect(checkAgricultureApproval(res.approval, draft, trust)).toEqual({ ok: true });
  });

  it("accepts a separately confirmed individual with an explicitly empty signature", () => {
    const single = { ...draft, recipientIds: ["farm-a"], signature: "" };
    expect(approve(single, {
      ...trust, materialReview: { ...trust.materialReview!, signature: "" },
    }, { ...preview, recipients: preview.recipients.slice(0, 1), signature: "" }).ok).toBe(true);
  });

  it.each([
    { sourceId: "csv-upload" }, { sourceKind: "csv" }, { preference: "opted_out" }, { preference: "unknown" },
    { scopeFinding: "mixed" }, { scopeFinding: "unknown" }, { verifiedUntil: now }, { evidenceRevision: "" },
    { id: "some-other-contact" }, { address: "x@example.invalid, other@example.invalid" },
    { address: "x@example.invalid\n" },
  ])("rejects any unknown, ineligible or malformed directory entry: %j", fields => {
    expect(approve(draft, wrapFarm(fields as Partial<TrustedAgricultureRecipient>))).toEqual({
      ok: false, reason: "ineligible_recipient",
    });
  });

  it("fails closed for CSV-only data or a source no longer approved", () => {
    expect(approve(draft, { ...trust, recipients: new Map() }).ok).toBe(false);
    expect(approve(draft, { ...trust, approvedSourceIds: new Set() }).ok).toBe(false);
  });

  it("checks the specific content, scope and freshness in authoritative material review", () => {
    for (const trustVariant of [
      { ...trust, materialReview: null },
      { ...trust, materialReview: { ...trust.materialReview!, finding: "mixed" as const } },
      { ...trust, materialReview: { ...trust.materialReview!, verifiedUntil: now } },
      { ...trust, materialReview: { ...trust.materialReview!, body: draft.body + "!" } },
    ]) expect(approve(draft, trustVariant)).toEqual({ ok: false, reason: "unverified_material" });
  });

  it("does not allow hidden list expansion, reordered addresses, exact-text edits, or implicit approval", () => {
    for (const p of [
      { ...preview, recipients: [] },
      { ...preview, recipients: [...preview.recipients].reverse() },
      { ...preview, recipients: [{ ...preview.recipients[0], address: "changed@example.invalid" }, preview.recipients[1]] },
      { ...preview, subject: preview.subject + " " }, { ...preview, body: preview.body + "\n" },
      { ...preview, signature: "" }, { ...preview, draftRevision: "4" },
      { ...preview, explicitlyConfirmed: false },
    ]) expect(approve(draft, trust, p as ConfirmedAgriculturePreview)).toEqual({ ok: false, reason: "preview_mismatch" });
    expect(approve(draft, trust, preview, "").ok).toBe(false);
  });

  it("blocks empty, dynamic, duplicate and oversized recipient lists or unsafe text", () => {
    for (const d of [
      { ...draft, recipientIds: [] },
      { ...draft, recipientIds: Array.from({ length: MAX_EXACT_RECIPIENTS + 1 }, (_, i) => "farm-" + i) },
      { ...draft, recipientIds: ["farm-a", "farm-a"] },
      { ...draft, recipientIds: "all" as unknown as readonly string[] },
      { ...draft, subject: "Subject\nTo: someone" }, { ...draft, body: "test\u0000" },
      { ...draft, signature: "é".repeat(2001) }, { ...draft, id: "draft-1\n" },
    ]) expect(approve(d)).toEqual({ ok: false, reason: "invalid_draft" });
  });

  it("invalidates review for edits (even reverted with newer revision), revoked evidence or opt-outs", () => {
    const res = approve();
    if (!res.ok) throw Error(res.reason);
    expect(checkAgricultureApproval(res.approval, { ...draft, revision: "4" }, {
      ...trust, materialReview: { ...trust.materialReview!, draftRevision: "4" },
    })).toEqual({ ok: false, reason: "approval_stale" });
    expect(checkAgricultureApproval(res.approval, draft, {
      ...trust, materialReview: { ...trust.materialReview!, reviewRevision: "r2" },
    })).toEqual({ ok: false, reason: "approval_stale" });
    expect(checkAgricultureApproval(res.approval, draft, wrapFarm({ evidenceRevision: "updated" }))).toEqual({
      ok: false, reason: "approval_stale",
    });
    expect(checkAgricultureApproval(res.approval, draft, wrapFarm({ preferenceRevision: "new-permission" }))).toEqual({
      ok: false, reason: "approval_stale",
    });
    expect(checkAgricultureApproval(res.approval, draft, wrapFarm({ preference: "opted_out" }))).toEqual({
      ok: false, reason: "ineligible_recipient",
    });
  });

  it("never lasts beyond the earliest proof expiration and rejects rollback time", () => {
    const res = approve(draft, wrapFarm({ verifiedUntil: now + 1000 }));
    if (!res.ok) throw Error(res.reason);
    expect(res.approval.expiresAt).toBe(now + 1000);
    expect(checkAgricultureApproval(res.approval, draft, { ...trust, nowMs: now + 1000 })).toEqual({
      ok: false, reason: "approval_expired",
    });
    expect(checkAgricultureApproval(res.approval, draft, { ...trust, nowMs: now - 1 })).toEqual({
      ok: false, reason: "approval_expired",
    });
  });
});

describe("deduplicated contact history and manual follow-up", () => {
  it.each([
    { address: "ATELIER@example.invalid" },
    { businessRecipientId: "recipient-a" },
    { organizationId: "org-a" },
  ])("blocks aliases sharing a canonical address, recipient or organization: %j", fields => {
    const alias = { ...farmB, ...fields };
    const updated = {
      ...trust,
      recipients: new Map([[farm.id, farm], [alias.id, alias]]),
      historyByContactId: new Map([[farm.id, historyA], [alias.id, historyFor(alias)]]),
    };
    expect(prepareAgriculturePreview(draft, updated)).toEqual({ ok: false, reason: "duplicate_recipient" });
  });

  it("requires complete authoritative identity-bound history, not a missing or invalid date", () => {
    expect(prepareAgriculturePreview(draft, { ...trust, historyByContactId: new Map() })).toEqual({
      ok: false, reason: "history_unavailable",
    });
    for (const mismatch of [
      { normalizedAddress: "other@example.invalid" },
      { businessRecipientId: "recipient-b" },
      { organizationId: "org-b" },
      { lastConfirmedContactAt: now + 1 },
      { lastConfirmedContactAt: Number.NaN },
      { revision: "" },
    ]) expect(prepareAgriculturePreview(draft, withHistory(mismatch))).toEqual({
      ok: false, reason: "history_unavailable",
    });
  });

  it.each(["pending", "uncertain"] as const)("blocks concurrent or unreconciled %s delivery even when there is an earlier confirmed date", unresolvedDelivery => {
    const res = approve();
    if (!res.ok) throw Error(res.reason);
    const updated = withHistory({ unresolvedDelivery, lastConfirmedContactAt: now - 100, revision: "h2" });
    expect(prepareAgriculturePreview(draft, updated)).toEqual({ ok: false, reason: `delivery_${unresolvedDelivery}` });
    expect(checkAgricultureApproval(res.approval, draft, updated)).toEqual({
      ok: false, reason: `delivery_${unresolvedDelivery}`,
    });
  });

  it("marks first contact or suggests a manual follow-up with the authoritative last confirmed date, without choosing another address", () => {
    const updated = withHistory({ lastConfirmedContactAt: now - 60_000, revision: "h2" });
    const result = prepareAgriculturePreview(draft, updated);
    if (!result.ok) throw Error(result.reason);
    expect(result.preview.recipients).toEqual([
      { ...displayed(farm), action: "manual_follow_up", lastConfirmedContactAt: now - 60_000, historyRevision: "h2" },
      displayed(farmB),
    ]);
    expect(result.preview.recipients[0]).not.toHaveProperty("businessRecipientId");
    expect(result.preview.recipients[0]).not.toHaveProperty("evidenceRevision");
    expect(approve(draft, updated, preview)).toEqual({ ok: false, reason: "preview_mismatch" });
    const r = approve(draft, updated, { ...result.preview, explicitlyConfirmed: true });
    if (!r.ok) throw Error(r.reason);
    expect(checkAgricultureApproval(r.approval, draft, updated)).toEqual({ ok: true });
    const newDate = withHistory({ lastConfirmedContactAt: now - 30_000, revision: "h3" });
    expect(checkAgricultureApproval(r.approval, draft, newDate)).toEqual({ ok: false, reason: "approval_stale" });
  });

  it("invalidates both approval and old preview if history changes without changing the visible date", () => {
    const res = approve();
    if (!res.ok) throw Error(res.reason);
    const changed = withHistory({ revision: "h2" });
    expect(checkAgricultureApproval(res.approval, draft, changed)).toEqual({ ok: false, reason: "approval_stale" });
    expect(approve(draft, changed, preview)).toEqual({ ok: false, reason: "preview_mismatch" });
  });

  it("never suggests follow-up for a suppressed recipient", () => {
    const optedOut = {
      ...withHistory({ lastConfirmedContactAt: now - 1, revision: "h2" }),
      recipients: wrapFarm({ preference: "opted_out" }).recipients,
    };
    expect(prepareAgriculturePreview(draft, optedOut)).toEqual({ ok: false, reason: "ineligible_recipient" });
  });
});
