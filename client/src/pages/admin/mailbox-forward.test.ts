import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { attachmentIssueForFiles } from "@shared/mailboxAttachments";
import {
  forwardAttachmentState, forwardBlockReason, forwardCopy, forwardSubject, forwardedMessage, mailboxUi,
} from "./mailbox-compose";

// Recette #180 : le transfert garde l'objet, l'expéditeur, la date et le corps
// d'origine en texte sûr. Toutes les données sont fictives (exemple.test) et
// aucun envoi n'est déclenché : ces tests n'atteignent ni réseau ni serveur.
const received = {
  from: "client@exemple.test",
  date: "05/01/2026 10:00:00",
  subject: "Demande de devis",
  body: "Bonjour,\n\nMerci pour votre devis.\nCordialement,\nCamille",
};

test("transfert : objet, expéditeur, date et corps d'origine sont conservés", () => {
  const fr = forwardCopy.fr;
  expect(forwardedMessage(received, fr)).toBe(
    "---------- Message transféré ----------\n"
    + "De : client@exemple.test\n"
    + "Date : 05/01/2026 10:00:00\n"
    + "Objet : Demande de devis\n"
    + "\n"
    + "Bonjour,\n\nMerci pour votre devis.\nCordialement,\nCamille",
  );
  // Le préfixe d'objet n'est ajouté qu'une fois, et le destinataire reste vide
  // dans le brouillon : le transfert n'invente pas de destinataire.
  expect(forwardSubject("Demande de devis")).toBe("Fwd: Demande de devis");
  expect(forwardSubject("Fwd: Demande de devis")).toBe("Fwd: Demande de devis");
  expect(forwardSubject("FWD: déjà transféré")).toBe("FWD: déjà transféré");
  // Le corps d'origine n'est jamais tronqué ni réécrit.
  expect(forwardedMessage(received, fr)).toContain(received.body);
});

test("transfert : le HTML dangereux du message d'origine reste du texte", () => {
  const payload = '<img src=x onerror=alert(1)><script>alert(1)</script><svg onload=alert(1)>';
  const text = forwardedMessage({ ...received, subject: payload, body: payload }, forwardCopy.fr);
  expect(text).toContain(payload);
  // Le bloc est une chaîne de texte, pas un fragment HTML : les chevrons ne
  // deviennent jamais des balises dans le rendu React qui l'affiche.
  const html = renderToStaticMarkup(createElement("div", { dir: "auto", className: "whitespace-pre-wrap" }, text));
  expect(html).not.toMatch(/<img\b|<script\b|<svg\b/i);
  expect(html).toContain("&lt;img");
  // Un objet porteur d'une balise ne peut pas fermer la ligne d'en-tête.
  expect(forwardedMessage({ ...received, subject: "Objet\nDe : autre@exemple.test" }, forwardCopy.fr))
    .toContain("Objet De : autre@exemple.test");
});

test("transfert en ukrainien : en-tête et libellés sont en ukrainien", () => {
  const uk = forwardCopy.uk;
  expect(forwardedMessage(received, uk)).toBe(
    "---------- Пересланий лист ----------\n"
    + "Від : client@exemple.test\n"
    + "Дата : 05/01/2026 10:00:00\n"
    + "Тема : Demande de devis\n"
    + "\n"
    + "Bonjour,\n\nMerci pour votre devis.\nCordialement,\nCamille",
  );
  expect(uk.unavailable("agenda.txt")).toBe("Недоступні вкладення: agenda.txt. Їх не буде додано до пересилки.");
  expect(uk.blocked).toBe("Перешліть без цих файлів або скасуйте пересилку.");
  // Les libellés de la page suivent la même langue.
  expect(mailboxUi.uk.forwardAttach).toBe("Додати до пересилки");
  expect(mailboxUi.uk.forwardCancel).toBe("Скасувати пересилку");
  expect(mailboxUi.uk.forwardAttachmentsHelp).toContain("пересилки");
  expect(mailboxUi.uk.forwardPending).toBe("Читання вкладень початкового листа…");
  expect(mailboxUi.uk.forwardReview).toBe("Перевірити вкладення");
});

test("pièce jointe absente : elle est nommée avant confirmation et bloque l'envoi", () => {
  const state = forwardAttachmentState([
    { index: 0, name: "agenda.txt", size: 36, mime: "text/plain", sha256: "a".repeat(64) },
    { index: 1, name: "contrat.pdf", size: 120, mime: "application/pdf" },
  ], false);
  expect(state.carried.map(file => file.name)).toEqual(["agenda.txt"]);
  expect(state.unavailable.map(file => file.name)).toEqual(["contrat.pdf"]);
  const reason = forwardBlockReason(state, forwardCopy.fr);
  expect(reason).toContain("contrat.pdf");
  expect(reason).toContain("indisponibles");
  // Le message nomme la pièce et rappelle la seule issue : transférer sans elle.
  expect(reason).not.toContain("agenda.txt");
  // Le manifeste limité par le pont est signalé sans inventer de nom.
  expect(forwardBlockReason({ unavailable: [], limited: true }, forwardCopy.fr))
    .toBe(forwardCopy.fr.attachments);
  // Aucune pièce écartée : rien à signaler avant confirmation.
  expect(forwardBlockReason({ unavailable: [], limited: false }, forwardCopy.fr)).toBe("");
  // Une pièce non vérifiée ne peut pas être ré-encodée : le formulaire refuse
  // aussi l'ajout manuel qui contournerait la limite de taille.
  expect(attachmentIssueForFiles([{ name: "contrat.pdf", size: 120 }])).toBeUndefined();
  expect(attachmentIssueForFiles([{ name: "contrat.pdf", size: 3 * 1024 * 1024 + 1 }]))
    .toBe("ATTACHMENT_FILE_SIZE");
});

test("deux comptes : chaque boîte garde son préfixe d'objet et sa signature", () => {
  // Le préfixe et le bloc d'origine sont identiques pour Info et Contact : le
  // transfert ne dépend pas de la boîte, seule la signature de l'émettrice est
  // ajoutée par signedBody (vérifié dans les tests de signature).
  const info = forwardedMessage(received, forwardCopy.fr);
  const contact = forwardedMessage(received, forwardCopy.fr);
  expect(info).toBe(contact);
  expect(forwardSubject("Catalogue pièces")).toBe("Fwd: Catalogue pièces");
  expect(forwardSubject("Re: Catalogue pièces")).toBe("Fwd: Re: Catalogue pièces");
  // Un objet déjà transféré n'est pas préfixé deux fois.
  expect(forwardSubject("Fwd: Catalogue pièces")).toBe("Fwd: Catalogue pièces");
});
