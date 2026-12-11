import type { LegalBlock } from "./legal";

/**
 * Version anglaise du contrat de vente à distance (issue #10).
 *
 * Traduction du texte turc publié par la société, article par article : mêmes
 * sections, mêmes numéros, mêmes renvois. Les données d'entreprise (raison
 * sociale, MERSİS, numéro fiscal) sont laissées telles quelles — ce sont des
 * identifiants, pas des mots à traduire.
 *
 * Relecture du 2026-12-10 : phrases calquées sur le turc réécrites en anglais
 * juridique courant (« order-specific information is assessed together with
 * the order documents » → « … is governed by the order documents »,
 * « cannot be charged to them » → « may not be passed on to the buyer »),
 * terminologie alignée sur les autres documents anglais.
 */
export const bodyEn: LegalBlock[] = [
  { kind: "h", text: "1. Parties and scope" },
  {
    kind: "p",
    text: "Seller: SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ. Tax office: Selçuk (Konya). Tax number: 6191302258. The address and contact details are set out below.",
  },
  {
    kind: "p",
    text: "Buyer: the person whose name, contact details, invoicing details and delivery address are stated in the prior information notice and in the order record. This page sets out the general contract terms; the details of each order are governed by the order documents provided to and accepted by the buyer before payment.",
  },
  {
    kind: "p",
    text: "Consumer transactions carried out for purposes outside a trade or profession are subject to the mandatory provisions of Law No. 6502 and the Regulation on Distance Contracts. For commercial purchases, the written agreement between the parties and the applicable legislation prevail; commercial order terms may not narrow the rights granted to consumers.",
  },

  { kind: "h", text: "2. Offer and formation of the order" },
  {
    kind: "p",
    text: "Browsing a product or sending a request for quotation does not by itself create an order, constitute acceptance of the contract or give rise to an obligation to pay. For purchases made on the basis of a quotation, the scope of the product and the price are confirmed in writing. The buyer confirms the order after reviewing the product and the commercial terms presented to them.",
  },

  { kind: "h", text: "3. Product and price information" },
  {
    kind: "p",
    text: "The order documents state the product name, NSN/P/N, quantity, unit price, currency, tax and total amount and, where applicable, carriage and other costs. For production based on a drawing, revision or sample, the agreed scope is set out separately in writing. Additional costs of which the buyer was not informed may not be passed on to the buyer.",
  },

  { kind: "h", text: "4. Payment and delivery" },
  {
    kind: "p",
    text: "The payment method and, where applicable, the payment stages are stated before the order is placed. Bank account details must be checked against the quotation or proforma invoice for that order. The place of delivery, the shipping method, the lead time and the allocation of carriage costs are set out in writing. The catalogue on this site is not a guarantee that goods are in stock for immediate delivery.",
  },
  {
    kind: "p",
    text: "In consumer sales, the mandatory delivery periods and the statutory remedies available in the event of delay continue to apply. A lead time agreed for custom production does not displace the mandatory delivery rules that apply to the sale of standard products. The seller must deliver the product in full and in accordance with the agreed characteristics.",
  },

  { kind: "h", text: "5. Inspection on delivery and non-conformity" },
  {
    kind: "p",
    text: "If you report a missing, incorrect or damaged product, quoting the order number and the item concerned and attaching photographs will speed up the review. Taking delivery does not mean accepting a defective product and does not waive your statutory rights. Claims of non-conformity may be sent to info@semelsavunma.com.",
  },

  { kind: "h", text: "6. Withdrawal, cancellation and return" },
  {
    kind: "p",
    text: "The consumer's right of withdrawal, the time limits, the notification procedure, return shipment, refund and the exception for custom production are explained on the Cancellation, Return and Right of Withdrawal page. This information is provided before the order is placed and kept together with the prior information notice. Later updates to the page do not unilaterally change the terms of contracts already concluded.",
  },

  { kind: "h", text: "7. Personal data and communication" },
  {
    kind: "p",
    text: "Correspondence required to perform the order and marketing messages serve different purposes. Entering into the contract does not amount to consent to unlimited processing of your data or to unlimited permission to send marketing messages. Details are set out in the Personal Data Policy and on the Privacy and Security page.",
  },

  { kind: "h", text: "8. Disputes and remedies" },
  {
    kind: "p",
    text: "In consumer disputes, you may apply to the consumer arbitration committees and consumer courts within their jurisdiction and the monetary thresholds in force. The mandatory prior mediation requirement applies to the extent provided by law. Commercial orders are governed by the relevant agreement and legislation.",
  },

  { kind: "h", text: "9. Order-specific record" },
  {
    kind: "p",
    text: "For each order, in addition to this general text, the buyer's identity, invoicing and delivery address, the order date, the products and amounts, and the payment and delivery terms are recorded. Reading this page does not complete missing order information and does not discharge the obligation to provide the prior information notice.",
  },
];
