import { beforeEach, describe, expect, it, vi } from "vitest";

// Payload de l'événement d'offre du parcours commercial (#75/#141).
//
// Tout est fictif (référence DOS-2026-FICTIF, identifiants en 1111…/2222…,
// adresse example.invalid) : aucun appel réseau, aucun envoi FCM, aucune base.
//
// Le mobile résout un tap en cherchant la cible dans la table d'origine :
// `dossierId` dans `row['id']` de `commercialFlow.mine`, `orderId` dans
// `row['order']['id']`. Un événement d'offre de dossier commercial doit donc
// porter `dossierId` et jamais `orderId`, sinon le tap n'ouvre aucun dossier
// (constat du contrôle précédent, écart A).

const mocks = vi.hoisted(() => ({
  sendPushToUser: vi.fn(),
  findUserIdByEmail: vi.fn(),
}));

vi.mock("./fcm", async () => {
  const actual = await vi.importActual<typeof import("./fcm")>("./fcm");
  return { ...actual, sendPushToUser: mocks.sendPushToUser, sendPushToAdmins: vi.fn() };
});
vi.mock("../db", () => ({
  findUserIdByEmail: mocks.findUserIdByEmail,
  writeAudit: vi.fn(),
}));

import { orderStepPushContent } from "./fcm";

const dossier = {
  id: "11111111-1111-4111-8111-111111111111",
  reference: "DOS-2026-FICTIF",
  customerEmail: "client@example.invalid",
  customerName: "Client Fictif",
  locale: "fr",
};
const userId = "22222222-2222-4222-8222-222222222222";

/** Même logique que `notifyCustomer` de commercial-flow.ts. */
async function notifyCustomer(email: string, content: { title: string; body: string; data?: Record<string, string> }) {
  const id = await mocks.findUserIdByEmail(email);
  if (id) await mocks.sendPushToUser(id, content);
}

/** Même règle que `DossierNotification.recordTap` : orderId prioritaire, sinon dossierId. */
function resolveTarget(mine: Array<{ id: string; order: { id: string } | null }>, data: Record<string, string>) {
  const byOrder = Boolean(data.orderId);
  const target = byOrder ? data.orderId : data.dossierId;
  if (!target) return null;
  const matches = mine.filter((row) => (byOrder ? row.order?.id === target : row.id === target));
  return matches.length === 1 ? matches[0]!.id : null;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.sendPushToUser.mockResolvedValue({ configured: true, sent: 1, failed: 0, detail: null });
  mocks.findUserIdByEmail.mockResolvedValue(userId);
});

describe("parcours commercial — routage de l'événement d'offre vers le dossier", () => {
  it("porte dossierId, jamais orderId, et le tap ouvre le dossier du client", async () => {
    const content = orderStepPushContent({
      reference: dossier.reference, step: "offer", locale: dossier.locale, dossierId: dossier.id,
    });
    expect(content.data).toEqual({
      kind: "order_step", step: "offer", reference: dossier.reference, dossierId: dossier.id,
    });
    expect(content.data).not.toHaveProperty("orderId");

    // La liste que l'application cliente reçoit (commercialFlow.mine) porte
    // le même identifiant : le dossier existe et c'est le seul à le porter.
    const mine = [
      { id: dossier.id, order: null },
      { id: "33333333-3333-4333-8333-333333333333", order: { id: "44444444-4444-4444-8444-444444444444" } },
    ];
    expect(resolveTarget(mine, content.data)).toBe(dossier.id);
    // Un autre compte ne voit pas ce dossier : rien ne s'ouvre.
    expect(resolveTarget([mine[1]!], content.data)).toBeNull();
  });

  it("l'envoi au client cible son compte avec le payload dossierId", async () => {
    await notifyCustomer(dossier.customerEmail, orderStepPushContent({
      reference: dossier.reference, step: "offer", locale: dossier.locale, dossierId: dossier.id,
    }));
    expect(mocks.sendPushToUser).toHaveBeenCalledTimes(1);
    const [recipient, sent] = mocks.sendPushToUser.mock.calls[0]!;
    expect(recipient).toBe(userId);
    expect(sent.data).toEqual({
      kind: "order_step", step: "offer", reference: dossier.reference, dossierId: dossier.id,
    });
  });

  it("une offre de commande client garde orderId et se résout par row.order.id", () => {
    const content = orderStepPushContent({
      reference: "CMD-2026-FICTIF", step: "offer", locale: "fr", orderId: "44444444-4444-4444-8444-444444444444",
    });
    expect(content.data).not.toHaveProperty("dossierId");
    const mine = [
      { id: dossier.id, order: null },
      { id: "33333333-3333-4333-8333-333333333333", order: { id: "44444444-4444-4444-8444-444444444444" } },
    ];
    expect(resolveTarget(mine, content.data)).toBe("33333333-3333-4333-8333-333333333333");
  });
});

describe("parcours commande client — le dossier commercial lié reçoit le tap", () => {
  it("un événement de commande client rattaché à un dossier porte les deux cibles et ouvre le dossier", () => {
    // `commercialDossierIdForCustomerOrder` (dossier.legacyCustomerOrderId)
    // fournit le dossier lié ; l'événement garde `orderId` pour l'ordre de la
    // commande et ajoute `dossierId`, prioritaire au routage.
    const content = orderStepPushContent({
      reference: "CMD-2026-FICTIF", step: "proforma", locale: "fr",
      orderId: "44444444-4444-4444-8444-444444444444", dossierId: dossier.id,
    });
    expect(content.data).toMatchObject({
      kind: "order_step", step: "proforma", orderId: "44444444-4444-4444-8444-444444444444",
      dossierId: dossier.id,
    });
    // La commande liée est celle du dossier : `row.order.id` est l'id de la
    // commande client, et le dossier commercial lié porte le même.
    const mine = [
      { id: dossier.id, order: { id: "44444444-4444-4444-8444-444444444444" } },
      { id: "33333333-3333-4333-8333-333333333333", order: null },
    ];
    expect(resolveTarget(mine, content.data)).toBe(dossier.id);
    // Une commande sans dossier lié n'ajoute pas `dossierId` : le tap ne
    // résout vers aucun dossier.
    const withoutDossier = orderStepPushContent({
      reference: "CMD-2026-FICTIF", step: "offer", locale: "fr",
      orderId: "55555555-5555-4555-8555-555555555555",
    });
    expect(withoutDossier.data).not.toHaveProperty("dossierId");
    expect(resolveTarget(mine, withoutDossier.data)).toBeNull();
  });
});
