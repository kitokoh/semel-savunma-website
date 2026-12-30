import { beforeEach, expect, test, vi } from "vitest";
import { deliverBulletin } from "./stock-bulletin-delivery";
import { bulletinDraft, filterBulletinRecipients, type BulletinLocale, type BulletinOptIn, type BulletinScope, type BulletinSnapshot } from "@shared/stock-bulletin";

/**
 * Livraison du bulletin de stock (#185) : consentement vérifié juste avant
 * chaque remise et lors d'une reprise, avec deux contacts fictifs et un
 * transport simulé. Aucun envoi réel, aucune base : le stockage est mocké.
 */

const store = vi.hoisted(() => ({
  buildBulletinSnapshot: vi.fn(),
  bulletinDeliveryState: vi.fn(),
  finishBulletinRun: vi.fn(),
  sendBulletinTo: vi.fn(),
  bulletinOrigin: vi.fn(),
}));

vi.mock("../stock-bulletin-storage", () => ({
  buildBulletinSnapshot: store.buildBulletinSnapshot,
  bulletinDeliveryState: store.bulletinDeliveryState,
  finishBulletinRun: store.finishBulletinRun,
}));

vi.mock("./stock-bulletin-send", () => ({
  sendBulletinTo: store.sendBulletinTo,
  bulletinOrigin: store.bulletinOrigin,
}));

const scope: BulletinScope = { categories: [], references: [], showQuantities: true };

const snapshot: BulletinSnapshot = {
  generatedAt: "2026-12-28T08:00:00.000Z",
  rows: [
    { code: "STK-1", nsn: "5340-00-000-0001", name: "Filtre à huile", quantity: 3, url: "https://semelsavunma.com/fr/urun/STK-1" },
    { code: "STK-2", nsn: null, name: "Joint torique", quantity: 0, url: "https://semelsavunma.com/fr/urun/STK-2" },
  ],
};

/** Deux contacts fictifs, consentants, dans deux langues. */
const alice: BulletinOptIn = {
  email: "alice@example.test", locale: "fr", consentAt: "2026-12-01T10:00:00.000Z",
  consentSource: "form", unsubscribedAt: null, excluded: false,
};
const bob: BulletinOptIn = {
  email: "bob@example.test", locale: "en", consentAt: "2026-12-02T09:00:00.000Z",
  consentSource: "form", unsubscribedAt: null, excluded: false,
};

/** Transport simulé : mémorise chaque remise, n'ouvre aucune connexion. */
type Handoff = { to: string; locale: BulletinLocale; snapshot: BulletinSnapshot; scope: BulletinScope; subject?: string; body?: string };
let transport: Handoff[] = [];

const deliver = (input: Partial<Parameters<typeof deliverBulletin>[0]> = {}) =>
  deliverBulletin({
    runId: "run-1", recipients: [alice, bob], snapshot, scope, locale: "fr", ...input,
  });

/** Destinataires effectivement servis, dans l'ordre. */
const targets = () => transport.map((handoff) => handoff.to);

beforeEach(() => {
  vi.clearAllMocks();
  transport = [];
  store.bulletinOrigin.mockReturnValue("https://semelsavunma.com");
  // Traduction relue à l'instant de l'envoi : mêmes lignes, même stock.
  store.buildBulletinSnapshot.mockResolvedValue(snapshot);
  store.bulletinDeliveryState.mockResolvedValue("allowed");
  store.finishBulletinRun.mockResolvedValue(undefined);
  // Le transport simulé rend un identifiant de message fictif.
  store.sendBulletinTo.mockImplementation(async (input: Handoff) => {
    transport.push(input);
    return { sent: true, id: `sim-${transport.length}` };
  });
});

test("un envoi planifié sert chaque contact consenti une seule fois", async () => {
  const result = await deliver();

  expect(result).toEqual({ sent: 2, failed: 0 });
  expect(targets()).toEqual(["alice@example.test", "bob@example.test"]);
  // Le consentement est vérifié avant chaque remise, pas une fois pour toutes.
  expect(store.bulletinDeliveryState).toHaveBeenCalledTimes(2);
  expect(store.bulletinDeliveryState.mock.calls.map((call) => call[1])).toEqual(["alice@example.test", "bob@example.test"]);
  expect(store.finishBulletinRun).toHaveBeenCalledWith("run-1", 2, 0, null);
});

test("un destinataire retiré entre le planning et la remise ne reçoit rien", async () => {
  // Alice se désabonne entre la planification et son tour : le stockage le dit.
  store.bulletinDeliveryState.mockImplementation(async (_runId: string, email: string) =>
    email === alice.email ? "withdrawn" : "allowed");

  const result = await deliver();

  expect(result).toEqual({ sent: 1, failed: 0 });
  expect(targets()).toEqual(["bob@example.test"]);
  // La désinscription d'Alice n'interrompt pas la file : Bob est bien servi.
  expect(store.finishBulletinRun).toHaveBeenCalledWith("run-1", 1, 0, null);
});

test("un envoi annulé par l'opérateur s'arrête net, sans message suivant", async () => {
  store.bulletinDeliveryState.mockResolvedValue("stopped");

  const result = await deliver();

  expect(result).toEqual({ sent: 0, failed: 0 });
  expect(transport).toEqual([]);
  expect(store.bulletinDeliveryState).toHaveBeenCalledTimes(1);
  expect(store.finishBulletinRun).toHaveBeenCalledWith("run-1", 0, 0, "cancelled");
});

test("les pièces indisponibles font échouer la remise sans interrompre le lot", async () => {
  store.sendBulletinTo.mockImplementation(async (input: Handoff) => {
    if (input.to === alice.email) return { sent: false, reason: "provider_error" };
    transport.push(input);
    return { sent: true, id: "sim-1" };
  });

  const result = await deliver();

  expect(result).toEqual({ sent: 1, failed: 1 });
  expect(targets()).toEqual(["bob@example.test"]);
  expect(store.finishBulletinRun).toHaveBeenCalledWith("run-1", 1, 1, null);
});

test("une pièce indisponible levée par le transport est comptée, pas propagée", async () => {
  store.sendBulletinTo.mockImplementation(async (input: Handoff) => {
    if (input.to === bob.email) throw new Error("simulated transport failure");
    transport.push(input);
    return { sent: true, id: "sim-1" };
  });

  const result = await deliver();

  expect(result).toEqual({ sent: 1, failed: 1 });
  expect(targets()).toEqual(["alice@example.test"]);
  expect(store.finishBulletinRun).toHaveBeenCalledWith("run-1", 1, 1, null);
});

test("après un échec, une reprise relance le lot et revérifie chaque consentement", async () => {
  // Première passe : le transport refuse le message d'Alice, Bob est servi.
  store.sendBulletinTo.mockImplementation(async (input: Handoff) => {
    if (input.to === alice.email) return { sent: false, reason: "provider_error" };
    transport.push(input);
    return { sent: true, id: "sim-bob" };
  });
  const first = await deliver();
  expect(first).toEqual({ sent: 1, failed: 1 });
  expect(targets()).toEqual(["bob@example.test"]);
  expect(store.finishBulletinRun).toHaveBeenLastCalledWith("run-1", 1, 1, null);

  // Reprise du même envoi (même runId, même instantané) : le transport répond.
  // Alice, elle, s'est désabonnée entre-temps.
  store.bulletinDeliveryState.mockImplementation(async (_runId: string, email: string) =>
    email === alice.email ? "withdrawn" : "allowed");
  store.sendBulletinTo.mockImplementation(async (input: Handoff) => {
    transport.push(input);
    return { sent: true, id: `sim-${transport.length}` };
  });
  const second = await deliver();

  // Le lot est rejoué depuis la liste d'origine : Alice est revérifiée et écartée.
  expect(second).toEqual({ sent: 1, failed: 0 });
  expect(targets()).toEqual(["bob@example.test", "bob@example.test"]);
  expect(store.bulletinDeliveryState).toHaveBeenCalledTimes(4);
  expect(store.finishBulletinRun).toHaveBeenLastCalledWith("run-1", 1, 0, null);
});

test("un destinataire déjà servi n'est pas resservi si le stockage le signale", async () => {
  // Le stockage dit « withdrawn » pour un contact déjà remis : on ne double pas.
  const alreadyServed = new Set<string>([bob.email]);
  store.bulletinDeliveryState.mockImplementation(async (_runId: string, email: string) =>
    alreadyServed.has(email) ? "withdrawn" : "allowed");
  store.sendBulletinTo.mockImplementation(async (input: Handoff) => {
    transport.push(input);
    alreadyServed.add(input.to);
    return { sent: true, id: `sim-${transport.length}` };
  });

  const result = await deliver();

  expect(result).toEqual({ sent: 1, failed: 0 });
  expect(targets()).toEqual(["alice@example.test"]);
});

test("une reprise après annulation ne renvoie rien", async () => {
  store.bulletinDeliveryState.mockResolvedValue("stopped");

  const first = await deliver();
  const second = await deliver();

  expect(first).toEqual({ sent: 0, failed: 0 });
  expect(second).toEqual({ sent: 0, failed: 0 });
  expect(transport).toEqual([]);
});

test("un changement de stock entre planning et remise ne réécrit pas les quantités figées", async () => {
  // Le stock a changé : une traduction relue maintenant annonce d'autres quantités.
  store.buildBulletinSnapshot.mockResolvedValue({
    ...snapshot,
    rows: [
      { ...snapshot.rows[0], name: "Oil filter", quantity: 99 },
      { ...snapshot.rows[1], name: "O-ring", quantity: 42 },
    ],
  });

  await deliver();

  const [toAlice, toBob] = transport;
  expect(toAlice.locale).toBe("fr");
  expect(toBob.locale).toBe("en");
  // Les libellés suivent la langue du contact…
  expect(toBob.snapshot.rows.map((row) => row.name)).toEqual(["Oil filter", "O-ring"]);
  // …mais les quantités restent celles de l'instantané horodaté du départ.
  expect(toBob.snapshot.rows.map((row) => row.quantity)).toEqual([3, 0]);
  expect(toBob.snapshot.generatedAt).toBe(snapshot.generatedAt);
  // Un seul instantané par langue : la deuxième remise ne relit pas le stock.
  expect(store.buildBulletinSnapshot).toHaveBeenCalledTimes(1);
  expect(store.buildBulletinSnapshot).toHaveBeenCalledWith(scope, "https://semelsavunma.com", "en", new Date(snapshot.generatedAt));
});

test("le message remis porte le brouillon de la langue du contact", async () => {
  await deliver();

  const [toAlice, toBob] = transport;
  expect(toAlice.subject).toBe(bulletinDraft("fr", snapshot, scope).subject);
  expect(toAlice.body).toBe(bulletinDraft("fr", snapshot, scope).body);
  expect(toBob.subject).toBe(bulletinDraft("en", snapshot, scope).subject);
  expect(toBob.body).toBe(bulletinDraft("en", snapshot, scope).body);
});

test("un destinataire désabonné ou exclu est écarté avant toute remise", async () => {
  const records: BulletinOptIn[] = [
    alice,
    bob,
    { ...bob, email: "BOB@example.test" },
    { ...alice, email: "carol@example.test", unsubscribedAt: "2026-12-20T08:00:00.000Z" },
    { ...alice, email: "dave@example.test", excluded: true },
  ];

  const recipients = filterBulletinRecipients(records);
  expect(recipients.map((r) => r.email)).toEqual(["alice@example.test", "bob@example.test"]);

  const result = await deliver({ recipients });
  expect(result).toEqual({ sent: 2, failed: 0 });
  expect(targets()).toEqual(["alice@example.test", "bob@example.test"]);
});

test("une annulation en cours de lot laisse les messages déjà remis comptés", async () => {
  // Alice reçoit son message, puis l'opérateur annule avant le tour de Bob.
  store.bulletinDeliveryState
    .mockResolvedValueOnce("allowed")
    .mockResolvedValueOnce("stopped");

  const result = await deliver();

  expect(result).toEqual({ sent: 1, failed: 0 });
  expect(targets()).toEqual(["alice@example.test"]);
  expect(store.finishBulletinRun).toHaveBeenCalledWith("run-1", 1, 0, "cancelled");
});

test("un envoi pour un seul contact ne produit qu'une remise", async () => {
  const result = await deliver({ recipients: [alice] });

  expect(result).toEqual({ sent: 1, failed: 0 });
  expect(targets()).toEqual(["alice@example.test"]);
  expect(store.bulletinDeliveryState).toHaveBeenCalledOnce();
});
