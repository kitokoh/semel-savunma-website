import type { LegalBlock } from "./legal";

/**
 * Version anglaise du contrat de vente à distance (issue #10).
 *
 * Traduction du texte turc publié par la société, article par article : mêmes
 * sections, mêmes numéros, mêmes renvois. Les données d'entreprise (raison
 * sociale, MERSİS, numéro fiscal) sont laissées telles quelles — ce sont des
 * identifiants, pas des mots à traduire.
 */
export const bodyEn: LegalBlock[] = [
  { kind: "h", text: "1. Parties and scope" },
  {
    kind: "p",
    text: "Seller: MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ. MERSIS: 0619118706600001. Tax office: Meram. Tax number: 6191187066. The address and contact details are set out below.",
  },
  {
    kind: "p",
    text: "Buyer: the person whose name, contact, invoicing and delivery details are stated in the prior information notice and the order record. This page sets out the general contract terms; order-specific information is assessed together with the order documents presented to and accepted by the buyer before payment.",
  },
  {
    kind: "p",
    text: "Consumer transactions made without a commercial or professional purpose are subject to the mandatory provisions of Law No. 6502 and the Regulation on Distance Contracts. For commercial purchases, the written agreement of the parties and the applicable legislation prevail; the rights granted to consumers cannot be narrowed by commercial order terms.",
  },

  { kind: "h", text: "2. Offer and formation of the order" },
  {
    kind: "p",
    text: "Reviewing a product or sending a request for quotation does not by itself create an order, an acceptance of the contract or an obligation to pay. For purchases based on a quotation, the product scope and price are confirmed in writing. The buyer approves the order after reviewing the product and the commercial terms presented to them.",
  },

  { kind: "h", text: "3. Product and price information" },
  {
    kind: "p",
    text: "The order documents state the product name, NSN/P/N, quantity, unit price, currency, tax, total amount and, where applicable, carriage and other costs. For production based on a drawing, revision or sample, the accepted scope is determined separately in writing. Additional costs not disclosed to the buyer cannot be charged to them.",
  },

  { kind: "h", text: "4. Payment and delivery" },
  {
    kind: "p",
    text: "The payment method and, where applicable, the payment stages are stated before the order. Bank account details must be verified against the quotation or proforma invoice of the order. The place of delivery, shipping method, lead time and allocation of carriage costs are stated in writing. The site catalogue is not a guarantee of stock available for immediate delivery.",
  },
  {
    kind: "p",
    text: "In consumer sales, the mandatory delivery periods and the statutory remedies in case of delay are reserved. A lead time agreed for custom production does not set aside the mandatory delivery rules applicable to standard product sales. The seller is obliged to deliver the product complete and in accordance with the agreed characteristics.",
  },

  { kind: "h", text: "5. Inspection on delivery and non-conformity" },
  {
    kind: "p",
    text: "When reporting a missing, wrong or damaged product, sharing the order number, the part concerned and photographs facilitates the review. Taking delivery does not mean accepting a defective product or waiving statutory rights. Non-conformity claims may be sent to info@semelsavunma.com.",
  },

  { kind: "h", text: "6. Withdrawal, cancellation and return" },
  {
    kind: "p",
    text: "The consumer's right of withdrawal, the periods, notification, return shipment, refund and the exception for custom production are explained on the Cancellation, Return and Right of Withdrawal page. This information must be presented to the buyer before the order and kept together with the prior information notice. Later updates to the page do not unilaterally change the terms of contracts already concluded.",
  },

  { kind: "h", text: "7. Personal data and communication" },
  {
    kind: "p",
    text: "Communication required to perform the order and marketing messages serve different purposes. Accepting the contract does not amount to consent to unlimited data processing or to unlimited marketing permission. Details are set out in the Personal Data Policy and on the Privacy and Security page.",
  },

  { kind: "h", text: "8. Disputes and remedies" },
  {
    kind: "p",
    text: "In consumer disputes, consumer arbitration committees and consumer courts may be addressed within the competence and monetary limits in force. The mandatory mediation requirement is observed to the extent it applies. For commercial orders, the relevant agreement and legislation apply.",
  },

  { kind: "h", text: "9. Order-specific record" },
  {
    kind: "p",
    text: "The buyer's identity, invoicing and delivery address, order date, products and amounts, and payment and delivery terms are shown for each order in addition to the general text. Reading this page does not mean that missing order information has been completed or that the mandatory prior information notice has been given.",
  },
];
