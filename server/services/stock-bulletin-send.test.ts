import { beforeEach, expect, test, vi } from "vitest";
import { inflateRawSync } from "node:zlib";
import { bulletinDraft, type BulletinScope, type BulletinSnapshot } from "@shared/stock-bulletin";

/**
 * Remise d'un bulletin de stock (#185) : transport VDS simulé, aucune
 * connexion SMTP, aucune base. On vérifie ce qui part réellement dans le
 * message — destinataire, objet, corps HTML et pièce XLSX — et non le
 * chemin réseau.
 */

const transport = vi.hoisted(() => ({
  localReady: vi.fn(),
  submitLocal: vi.fn(),
}));

vi.mock("./vds-mail", () => ({
  localReady: transport.localReady,
  submitLocal: transport.submitLocal,
}));

import { sendBulletinTo, bulletinHtml, bulletinOrigin } from "./stock-bulletin-send";
import { buildStockBulletinXlsx, stockBulletinFilename } from "./stock-bulletin-xlsx";

const scope: BulletinScope = { categories: [], references: [], showQuantities: true };

const snapshot: BulletinSnapshot = {
  generatedAt: "2026-12-28T08:00:00.000Z",
  rows: [
    { code: "STK-1", nsn: "5340-00-000-0001", name: "Filtre à huile", quantity: 3, url: "https://semelsavunma.com/fr/urun/STK-1" },
    { code: "STK-2", nsn: null, name: "Joint torique", quantity: 0, url: "https://semelsavunma.com/fr/urun/STK-2" },
  ],
};

/** Un destinataire fictif, le seul que ce fichier utilise. */
const alice = "alice@example.test";

type SentMessage = {
  to: string[];
  subject: string;
  html: string;
  sales?: boolean;
  xlsx?: { filename: string; base64: string };
};

const send = (over: Partial<Parameters<typeof sendBulletinTo>[0]> = {}) =>
  sendBulletinTo({ to: alice, locale: "fr", snapshot, scope, ...over });

/** Dernier message remis au transport simulé. */
const lastSent = () => transport.submitLocal.mock.calls.at(-1)?.[0] as SentMessage;

/** Relit les entrées du classeur ZIP comme le fait le test XLSX dédié. */
function readZipEntries(buffer: Buffer): Map<string, string> {
  const files = new Map<string, string>();
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = buffer.subarray(nameStart, nameStart + nameLength).toString("utf8");
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
    const content = method === 8 ? inflateRawSync(compressed) : compressed;
    files.set(name, content.toString("utf8"));
    offset = dataStart + compressedSize;
  }
  return files;
}

beforeEach(() => {
  vi.clearAllMocks();
  transport.localReady.mockReturnValue(true);
  transport.submitLocal.mockResolvedValue("sim-msg-1");
});

test("remet le bulletin avec le XLSX du périmètre et rend l'identifiant du transport", async () => {
  const outcome = await send();

  expect(outcome).toEqual({ sent: true, id: "sim-msg-1" });
  expect(transport.submitLocal).toHaveBeenCalledOnce();
  const message = lastSent();
  expect(message.to).toEqual([alice]);
  expect(message.sales).toBe(true);
  expect(message.subject).toBe(bulletinDraft("fr", snapshot, scope).subject);
  expect(message.html).toBe(bulletinHtml(bulletinDraft("fr", snapshot, scope).body));
});

test("sans messagerie VDS configurée, rien n'est remis", async () => {
  transport.localReady.mockReturnValue(false);

  const outcome = await send();

  expect(outcome).toEqual({ sent: false, reason: "not_configured" });
  expect(transport.submitLocal).not.toHaveBeenCalled();
});

test("un transport qui lève rend un échec explicite, jamais une exception", async () => {
  transport.submitLocal.mockRejectedValue(new Error("simulated SMTP failure"));

  const outcome = await send();

  expect(outcome).toEqual({ sent: false, reason: "provider_error" });
});

test("la pièce jointe est un XLSX valide, au nom daté, décodable", async () => {
  await send();

  const { xlsx } = lastSent();
  expect(xlsx).toBeDefined();
  expect(xlsx!.filename).toBe(stockBulletinFilename(snapshot.generatedAt));
  expect(xlsx!.filename).toBe("semel-stock-202612280800.xlsx");

  const bytes = Buffer.from(xlsx!.base64, "base64");
  // Signature ZIP : le transport VDS refuse tout ce qui n'est pas un XLSX lisible.
  expect(bytes.subarray(0, 2).toString("latin1")).toBe("PK");
  // Aller-retour base64 exact, comme l'exige `validXlsx`.
  expect(bytes.toString("base64")).toBe(xlsx!.base64);

  const entries = readZipEntries(bytes);
  expect(entries.has("xl/worksheets/sheet1.xml")).toBe(true);
  const sheet = entries.get("xl/worksheets/sheet1.xml")!;
  // Le contenu est bien celui de l'instantané horodaté, sans aucun prix.
  expect(sheet).toContain("STK-1");
  expect(sheet).toContain("Filtre à huile");
  expect(sheet).toContain("https://semelsavunma.com/fr/urun/STK-1");
  expect(sheet).not.toMatch(/prix|price|€|\bEUR\b/i);
});

test("la pièce jointe correspond exactement au classeur du snapshot", async () => {
  await send();

  const expected = buildStockBulletinXlsx(snapshot, { locale: "fr", showQuantities: true });
  expect(Buffer.from(lastSent().xlsx!.base64, "base64").equals(expected)).toBe(true);
});

test("les quantités masquées le sont aussi dans le fichier joint", async () => {
  const hidden: BulletinScope = { ...scope, showQuantities: false };

  await send({ scope: hidden });

  const sheet = readZipEntries(Buffer.from(lastSent().xlsx!.base64, "base64")).get("xl/worksheets/sheet1.xml")!;
  expect(sheet).not.toContain("Disponibilité");
  expect(lastSent().html).not.toContain("Disponibilité");
});

test("la langue du contact pilote l'objet, le corps et les en-têtes du classeur", async () => {
  await send({ locale: "en" });

  const message = lastSent();
  expect(message.subject).toBe(bulletinDraft("en", snapshot, scope).subject);
  expect(message.html).toContain("Here is the availability of our references");
  const sheet = readZipEntries(Buffer.from(message.xlsx!.base64, "base64")).get("xl/worksheets/sheet1.xml")!;
  expect(sheet).toContain("Reference");
  expect(sheet).toContain("Availability");
});

test("un objet et un texte fournis remplacent le brouillon", async () => {
  await send({ subject: "  Bulletin de décembre  ", body: "  Bonjour,\nVoici le stock.  " });

  const message = lastSent();
  expect(message.subject).toBe("Bulletin de décembre");
  expect(message.html).toContain("Bonjour,");
  expect(message.html).not.toContain("Voici la disponibilité de nos références");
});

test("un objet ou un texte vide retombe sur le brouillon", async () => {
  await send({ subject: "   ", body: "   " });

  const message = lastSent();
  expect(message.subject).toBe(bulletinDraft("fr", snapshot, scope).subject);
  expect(message.html).toBe(bulletinHtml(bulletinDraft("fr", snapshot, scope).body));
});

test("le corps HTML échappe le texte et rend les liens cliquables", () => {
  const html = bulletinHtml("Bonjour <script>alert(1)</script> & co\nhttps://semelsavunma.com/fr/urun/STK-1");

  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain("&amp; co");
  expect(html).toContain('<a href="https://semelsavunma.com/fr/urun/STK-1">https://semelsavunma.com/fr/urun/STK-1</a>');
});

test("l'origine canonique retombe sur le domaine public, jamais sur une URL locale", () => {
  const previous = process.env.SITE_URL;
  try {
    process.env.SITE_URL = "https://boutique.example.test";
    // `example.test` est un domaine réservé : il ne peut pas devenir l'origine
    // publiée dans les liens du bulletin.
    expect(bulletinOrigin()).toBe("https://semelsavunma.com");

    process.env.SITE_URL = "http://localhost:5173";
    expect(bulletinOrigin()).toBe("https://semelsavunma.com");

    process.env.SITE_URL = "http://semelsavunma.com";
    expect(bulletinOrigin()).toBe("https://semelsavunma.com");

    delete process.env.SITE_URL;
    expect(bulletinOrigin()).toBe("https://semelsavunma.com");
  } finally {
    if (previous === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = previous;
  }
});

test("deux contacts fictifs produisent deux messages distincts", async () => {
  await send({ to: "alice@example.test", locale: "fr" });
  await send({ to: "bob@example.test", locale: "en" });

  expect(transport.submitLocal).toHaveBeenCalledTimes(2);
  expect(transport.submitLocal.mock.calls.map((call) => call[0].to[0])).toEqual(["alice@example.test", "bob@example.test"]);
  expect(transport.submitLocal.mock.calls[0][0].subject).not.toBe(transport.submitLocal.mock.calls[1][0].subject);
});
