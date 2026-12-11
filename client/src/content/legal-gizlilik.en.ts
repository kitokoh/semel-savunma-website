import type { LegalBlock } from "./legal";

/**
 * Version anglaise de la page Confidentialité et sécurité (issue #10).
 * Traduction du texte publié par la société, section par section.
 *
 * Relecture du 2026-12-10 : tournures calquées réécrites (« In files shared
 * for the evaluation of a production » → « In files you share so that we can
 * assess whether a part can be manufactured »), vocabulaire juridique anglais
 * (« audience measurement » conservé, « does not authorise the use … or its
 * unlimited sharing » → « … nor to share it without restriction »).
 */
export const bodyEn: LegalBlock[] = [
  { kind: "h", text: "Contact and quotation requests" },
  {
    kind: "p",
    text: "When you request a quotation or send product information, an order or a support request, provide the contact and product details needed for that transaction. Please do not attach to the contact form a copy of an identity document, a bank password, a card security code or any personal data unrelated to your request.",
  },

  { kind: "h", text: "Sharing technical files" },
  {
    kind: "p",
    text: "In files you share so that we can assess whether a part can be manufactured, state the product, the part number and the revision. If you are not authorised to share a document, or if it is subject to special access conditions, contact us before sending it. Where required, project-specific confidentiality terms are agreed separately in writing.",
  },

  { kind: "h", text: "Account and payment security" },
  {
    kind: "p",
    text: "Do not share your account password with anyone. Check the payment details against the quotation or proforma invoice for the order. If the bank account changes or a payment request looks suspicious, confirm it by telephone on the number published on this site. Never send a card number, a CVV, an online banking password or a one-time verification code by e-mail or WhatsApp.",
  },
  {
    kind: "p",
    text: "No internet service can guarantee absolute security. If you have any doubts, or notice an unusual transaction on your account, contact us.",
  },

  { kind: "h", text: "Personal data" },
  {
    kind: "p",
    text: "Information about personal data and how to make a request are set out on the Personal Data Policy page. Contacting us does not authorise us to use your data for any purpose, nor to share it without restriction. Marketing messages and correspondence about quotations and orders serve different purposes.",
  },

  { kind: "h", text: "Links to external services" },
  {
    kind: "p",
    text: "The language links open this site in the corresponding language. The links to WhatsApp, maps and social media open external services. When you use those sites, their own data processing terms may apply; read their notices before sharing any information.",
  },

  { kind: "h", text: "Cookies and audience measurement" },
  {
    kind: "p",
    text: "In addition to the technologies needed to manage your session and run certain features of the site, a Google Analytics tag measures visits. You can manage cookies in your browser settings, but blocking some of them may affect how the site works. Browser settings do not replace the separate information and consent mechanisms required by law.",
  },
];
