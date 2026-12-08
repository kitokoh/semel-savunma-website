import type { LegalBlock } from "./legal";

/**
 * Version anglaise de la page Confidentialité et sécurité (issue #10).
 * Traduction du texte publié par la société, section par section.
 */
export const bodyEn: LegalBlock[] = [
  { kind: "h", text: "Contact and quotation requests" },
  {
    kind: "p",
    text: "When you send a quotation, product, order or support request, provide the contact and product information needed for the operation. Do not add to the contact form any copy of an identity document, bank password, card security code or personal data unrelated to the request.",
  },

  { kind: "h", text: "Sharing technical files" },
  {
    kind: "p",
    text: "In files shared for the evaluation of a production, state the product, the part number and the revision information. Contact us before sending documents you are not authorised to share or that are subject to special access conditions. Project-specific confidentiality conditions may be agreed separately in writing.",
  },

  { kind: "h", text: "Account and payment security" },
  {
    kind: "p",
    text: "Do not share your password with third parties. Verify payment details against the quotation or proforma invoice of the order. If you receive a change of bank account or a suspicious payment request, verify it by telephone at the number published on the site. Never send a card number, CVV, online banking password or one-time validation code by e-mail or WhatsApp.",
  },
  {
    kind: "p",
    text: "No internet service can guarantee absolute security. If you have doubts or notice an unusual transaction on your account, contact us.",
  },

  { kind: "h", text: "Personal data" },
  {
    kind: "p",
    text: "The explanations and request procedures concerning personal data are set out on the Personal Data Policy page. Contacting us does not authorise the use of your data for any purpose or its unlimited sharing. Marketing communications and quotation and order exchanges serve distinct purposes.",
  },

  { kind: "h", text: "Links to external services" },
  {
    kind: "p",
    text: "The links to WhatsApp, map and social media services open the corresponding services. When you carry out operations there, those services' data processing terms may apply; read their explanations before sharing information.",
  },

  { kind: "h", text: "Cookies and audience measurement" },
  {
    kind: "p",
    text: "In addition to the technologies used for the session and the functionality of the site, Google Analytics code provides visit measurement. You can manage cookies from your browser settings; blocking certain cookies may affect how the site works. The browser preference does not replace the separate information and consent mechanisms required by the legislation.",
  },
];
