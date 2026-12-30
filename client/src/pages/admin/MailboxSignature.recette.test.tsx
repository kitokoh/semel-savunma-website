import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentProps } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { MAILBOX_SIGNATURE_LIMIT, normalizeMailboxSignature } from "@shared/mailboxSignatures";
import { MailboxSignatureEditor, MailboxSignatureForDraft, readBrowserSignature, resolveSignatureForDraft, signatureCopy } from "./MailboxSignature";
import { signedBody, signatureKey } from "./mailbox-compose";
import { mailCopy } from "./mailCopy";

test("keeps Ukrainian reply and forward actions distinct", () => {
  expect(mailCopy.uk.reply).toBe("Відповісти");
  expect(mailCopy.uk.forward).toBe("Переслати");
});

// Recette AC #180 : signature en texte brut, deux identités fictives
// distinctes (Info et Contact), aucun réseau, aucune base ni transport.
const fixture = vi.hoisted(() => ({ locale: "fr" }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => fixture }));
beforeEach(() => { fixture.locale = "fr"; });

// Deux administrateurs et deux boîtes, tous fictifs : aucun domaine réel.
const ALICE = "00000000-0000-4000-8000-000000000001";
const BRUNO = "00000000-0000-4000-8000-000000000002";
const infoAlice = signatureKey(ALICE, "info");
const contactAlice = signatureKey(ALICE, "contact");
const infoBruno = signatureKey(BRUNO, "info");
const contactBruno = signatureKey(BRUNO, "contact");

const infoSignature = "Service Info\nSEMEL Savunma — exemple.test\ninfo@exemple.test";
const contactSignature = "Service Contact\nSEMEL Savunma — exemple.test\ncontact@exemple.test";

function memoryStorage(seed: Record<string, string>) {
  const values = new Map(Object.entries(seed));
  return {
    values,
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
  };
}

function controllerFor(text: string, revision: string | null, browserText?: string) {
  return {
    current: { text, source: revision === null ? "empty" : "account" },
    remote: { text, revision },
    browserText, loading: false, unavailable: false, saving: false,
    refresh: vi.fn(), storeBrowser: vi.fn(), storeAccount: vi.fn(),
  } as unknown as ComponentProps<typeof MailboxSignatureEditor>["controller"];
}

test("deux boîtes et deux administrateurs gardent quatre signatures distinctes, sans mélange", () => {
  const storage = memoryStorage({
    [infoAlice]: infoSignature,
    [contactAlice]: contactSignature,
    [infoBruno]: "Bruno Info\nbruno@exemple.test",
    [contactBruno]: "Bruno Contact\nbruno@exemple.test",
  });
  const read = (scope: string) => readBrowserSignature(storage, scope);
  expect(read(infoAlice).legacy).toBe(infoSignature);
  expect(read(contactAlice).legacy).toBe(contactSignature);
  expect(read(infoBruno).legacy).toBe("Bruno Info\nbruno@exemple.test");
  expect(read(contactBruno).legacy).toBe("Bruno Contact\nbruno@exemple.test");
  // Chaque lecture ne touche que sa propre clé et sa préférence d'appareil.
  expect(storage.getItem.mock.calls.flat()).toEqual([
    infoAlice, infoAlice + ":device", contactAlice, contactAlice + ":device",
    infoBruno, infoBruno + ":device", contactBruno, contactBruno + ":device",
  ]);
  expect(storage.setItem).not.toHaveBeenCalled();
  // Aucune clé ne contient d'adresse réelle : identifiants fictifs uniquement.
  expect([infoAlice, contactAlice]).toEqual([
    "semel:mail-signature:v1:" + ALICE + ":info",
    "semel:mail-signature:v1:" + ALICE + ":contact",
  ]);
});

test("la signature d'une boîte n'est jamais proposée pour l'autre boîte ni pour un autre admin", () => {
  const storage = memoryStorage({ [infoAlice]: infoSignature, [contactAlice]: contactSignature });
  expect(readBrowserSignature(storage, infoAlice).legacy).not.toContain("Service Contact");
  expect(readBrowserSignature(storage, contactAlice).legacy).not.toContain("Service Info");
  // Un scope absent (boîte jamais réglée, autre admin) ne reprend rien.
  expect(readBrowserSignature(storage, infoBruno)).toEqual({ scope: infoBruno, legacy: undefined, device: undefined });
  expect(readBrowserSignature(storage, "semel:mail-signature:v1:other:info")).toEqual({
    scope: "semel:mail-signature:v1:other:info", legacy: undefined, device: undefined,
  });
  // Une valeur stockée en JSON d'appareil reste confinée à son scope.
  const device = JSON.stringify({ text: "Info sur appareil", useBrowser: true });
  const withDevice = memoryStorage({ [infoAlice + ":device"]: device });
  expect(readBrowserSignature(withDevice, infoAlice).device).toEqual({ text: "Info sur appareil", useBrowser: true });
  expect(readBrowserSignature(withDevice, contactAlice).device).toBeUndefined();
});

test("l'éditeur affiche la boîte demandée et n'expose aucune signature de l'autre boîte", () => {
  const controller = controllerFor(infoSignature, "rev-info");
  for (const locale of LOCALES) {
    fixture.locale = locale;
    const html = renderToStaticMarkup(<MailboxSignatureEditor id="sig" controller={controller}
      address="info@exemple.test" open disabled={false} close={vi.fn()} />);
    expect(html).toContain("info@exemple.test");
    expect(html).not.toContain("contact@exemple.test");
    expect(html).not.toContain("Service Contact");
    expect(html).toContain(infoSignature);
  }
  fixture.locale = "fr";
  const contact = renderToStaticMarkup(<MailboxSignatureEditor id="sig" controller={controllerFor(contactSignature, "rev-contact")}
    address="contact@exemple.test" open disabled={false} close={vi.fn()} />);
  expect(contact).toContain("contact@exemple.test");
  expect(contact).not.toContain("info@exemple.test");
  expect(contact).not.toContain("Service Info");
});

test("un brouillon garde sa signature d'origine quand la préférence globale change", () => {
  // Le brouillon d'Info a capturé la signature Info à sa création.
  const snapshot = infoSignature;
  const bodyToSend = signedBody("Bonjour, voici le devis.", snapshot);
  // La préférence courante est devenue celle de Contact : elle ne doit pas fuiter.
  const html = renderToStaticMarkup(<MailboxSignatureForDraft selected snapshot={snapshot}
    current={contactSignature} bodyToSend={bodyToSend} toggle={vi.fn()} useLatest={vi.fn()} manage={vi.fn()} />);
  expect(html).toContain(snapshot);
  expect(html).not.toContain("Service Contact");
  expect(html).not.toContain("contact@exemple.test");
  expect(html).toContain(signatureCopy.fr[20]); // bouton « Utiliser la dernière signature enregistrée »
  expect(html).toContain(bodyToSend);
  // Sans signature incluse, le texte de secours est affiché et aucun corps n'est produit.
  const unsigned = renderToStaticMarkup(<MailboxSignatureForDraft selected={false} snapshot={snapshot}
    current={contactSignature} bodyToSend={signedBody("Bonjour", "")} toggle={vi.fn()} useLatest={vi.fn()} manage={vi.fn()} />);
  expect(unsigned).toContain(signatureCopy.fr[22]); // « Signature non incluse »
  expect(unsigned).not.toContain("Service Info");
});

test("réponse et transfert : la signature est celle de la boîte expéditrice, jamais celle du correspondant", () => {
  // Réponse depuis Contact à un message reçu sur Contact.
  const replyBody = signedBody("Bonjour,\n\nMerci pour votre message.", contactSignature);
  const reply = renderToStaticMarkup(<MailboxSignatureForDraft selected snapshot={contactSignature}
    current={contactSignature} bodyToSend={replyBody} toggle={vi.fn()} useLatest={vi.fn()} manage={vi.fn()} />);
  expect(reply).toContain("contact@exemple.test");
  expect(reply).not.toContain("info@exemple.test");
  expect(reply).toContain("Merci pour votre message.\n\n-- \nService Contact");
  // Transfert depuis Info : la signature Info est ajoutée au corps transféré,
  // la signature Contact de l'expéditeur d'origine n'apparaît pas.
  const forwarded = "---------- Message transféré ----------\nDe : contact@exemple.test\n\nTexte d'origine";
  const transferBody = signedBody(forwarded, infoSignature);
  const transfer = renderToStaticMarkup(<MailboxSignatureForDraft selected snapshot={infoSignature}
    current={infoSignature} bodyToSend={transferBody} toggle={vi.fn()} useLatest={vi.fn()} manage={vi.fn()} />);
  expect(transfer).toContain("Service Info");
  expect(transfer).toContain("Texte d&#x27;origine"); // apostrophe encodée par React, le texte reste brut
  expect(transfer).not.toContain("Service Contact");
  // Le séparateur exact reste « \n\n-- \n » (espace après les tirets).
  expect(transferBody).toBe(forwarded + "\n\n-- \n" + infoSignature);
});

test("le HTML dangereux d'une signature est refusé ou rendu en texte, jamais en balise", () => {
  const dangerous = [
    '<img src=x onerror=alert(1)>',
    '<script>alert(1)</script>',
    '<svg onload=alert(1)>',
    '<a href="javascript:alert(1)">lien</a>',
    '<iframe src="https://exemple.test"></iframe>',
    '<style>body{display:none}</style>',
    '<b onmouseover=alert(1)>gras</b>',
  ];
  for (const payload of dangerous) {
    // 1) Le contrôle d'envoi ne transmet pas de HTML dangereux : les chevrons
    //    restent du texte, encodés par React dans l'aperçu et le rendu éditeur.
    const html = renderToStaticMarkup(<MailboxSignatureEditor id="sig" controller={controllerFor(payload, "rev")}
      address="info@exemple.test" open disabled={false} close={vi.fn()} />);
    expect(html).not.toMatch(/<img\b|<script\b|<svg\b|<iframe\b|<style\b/i);
    expect(html).toContain("&lt;");
    const draft = renderToStaticMarkup(<MailboxSignatureForDraft selected snapshot={payload}
      current={payload} bodyToSend={signedBody("Bonjour", payload)} toggle={vi.fn()} useLatest={vi.fn()} manage={vi.fn()} />);
    expect(draft).not.toMatch(/<img\b|<script\b|<svg\b|<iframe\b|<style\b/i);
    expect(draft).toContain("&lt;");
    // 2) Le texte envoyé reste du texte brut : aucun tag HTML n'est interprété
    //    et le séparateur de signature est le seul ajout.
    const body = signedBody("Bonjour", payload);
    expect(body).toBe("Bonjour\n\n-- \n" + payload.trim());
  }
  // Les caractères de contrôle cachés (NUL, C1) sont refusés, pas silencieusement retirés.
  expect(normalizeMailboxSignature("Signature\u0000cachée")).toBeUndefined();
  expect(normalizeMailboxSignature("Signature\u0085cachée")).toBeUndefined();
  expect(normalizeMailboxSignature("a".repeat(MAILBOX_SIGNATURE_LIMIT + 1))).toBeUndefined();
  expect(normalizeMailboxSignature("  " + "a".repeat(MAILBOX_SIGNATURE_LIMIT) + "  ")).toBe("a".repeat(MAILBOX_SIGNATURE_LIMIT));
});

test("texte de secours : aucune signature ne remplace un brouillon vide, et un texte invalide est signalé", () => {
  // Aucune signature enregistrée : le brouillon reste sans signature.
  expect(resolveSignatureForDraft({})).toEqual({ text: "", source: "empty" });
  expect(resolveSignatureForDraft({ record: { text: "", revision: null } })).toEqual({ text: "", source: "empty" });
  expect(resolveSignatureForDraft({ record: { text: "", revision: "rev" } })).toEqual({ text: "", source: "account" });
  // Pendant une synchronisation (record absent) : pas de repli sur une copie périmée.
  expect(resolveSignatureForDraft({ device: { text: "Local", useBrowser: false }, legacy: "Ancien" }))
    .toEqual({ text: "", source: "empty" });
  // Le choix explicite de l'appareil prime et reste isolé.
  expect(resolveSignatureForDraft({ device: { text: "Mon appareil", useBrowser: true }, record: { text: "Compte", revision: "rev" } }))
    .toEqual({ text: "Mon appareil", source: "browser" });
  // Un message vide et une signature vide ne produisent aucun séparateur orphelin.
  expect(signedBody("", infoSignature)).toBe("");
  expect(signedBody("Bonjour", "")).toBe("Bonjour");
  expect(signedBody("   ", "   ")).toBe("");
  // L'éditeur signale le texte invalide sans offrir d'enregistrement possible.
  const invalid = renderToStaticMarkup(<MailboxSignatureEditor id="sig"
    controller={controllerFor("Signature\u0000cachée", "rev")} address="info@exemple.test" open disabled={false} close={vi.fn()} />);
  expect(invalid).toContain('role="alert"');
  expect(invalid).toContain(signatureCopy.fr[18]);
  expect(invalid).toMatch(/<button[^>]*disabled=""[^>]*>(?:Conserver sur cet appareil)/);
});
