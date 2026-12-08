import type { LegalBlock } from "./legal";

/**
 * Version anglaise de la page Annulation, retour et droit de rétractation
 * (issue #10). Le délai légal de 14 jours et les conditions de remboursement
 * sont ceux du texte publié par la société.
 */
export const bodyEn: LegalBlock[] = [
  { kind: "h", text: "01 — Commercial orders" },
  {
    kind: "p",
    text: "For purchases made for commercial or professional purposes, the product characteristics, quantity, price, payment and delivery terms are set out in the written quotation and order documents accepted by the parties. Sending a request for quotation from the site does not by itself create an order.",
  },

  { kind: "h", text: "02 — Order modification and cancellation" },
  {
    kind: "p",
    text: "Send your modification or cancellation request in writing together with your order number. The request is assessed against the accepted order terms, the stage of production or sourcing and the applicable legislation. The outcome and, where relevant, the financial consequences are notified in writing.",
  },
  {
    kind: "p",
    text: "For work carried out to a drawing, sample or customer-specific specification, the stage reached by production is also taken into account. No automatic cancellation fee or unconditional return commitment applies to all orders.",
  },

  { kind: "h", text: "03 — Missing, damaged or non-conforming product" },
  {
    kind: "p",
    text: "If you have received a product that does not match your order, is missing or is damaged, contact us. The order or invoice number, the part number / NSN, the quantity and photographs showing the problem facilitate the review. The solution applied at the end of the review is determined in line with the order terms and your legal rights.",
  },

  { kind: "h", text: "04 — Return shipment and refund" },
  {
    kind: "p",
    text: "Contact us before shipping to confirm the return address and the transport arrangements. Pack the product so that it cannot be damaged in transit and include the relevant accessories and documents. For commercial orders, return costs and refund conditions are determined by the accepted order terms and the applicable legislation.",
  },

  { kind: "h", text: "05 — Return and cancellation notification form" },
  {
    kind: "p",
    text: "Return, cancellation or fault notifications can be sent through the cancellation and return form on the site. The form takes the order number, the contact e-mail, the type of request and, if needed, a description. The notification is recorded and forwarded to the commercial team; the answer to the request is communicated in writing.",
  },
  {
    kind: "p",
    text: "Using the form does not replace the statutory withdrawal notification described below; both means remain available. Stating the order number, the part number / NSN, the quantity and the delivery date speeds up the review.",
  },

  { kind: "h", text: "Consumer transactions — 14-day right of withdrawal" },
  {
    kind: "p",
    text: "For distance purchases made without a commercial or professional purpose and falling within consumer legislation, save for the statutory exceptions, there is a right of withdrawal without giving a reason within 14 days of delivery. The notification may be made before delivery. The product is returned within 14 days of the withdrawal notification.",
  },
  {
    kind: "p",
    text: "The refund is made within 14 days of the handover to the designated carrier or, if another carrier is used, of our receipt of the product. Where withdrawal occurs before delivery, the period runs from the notification. For a return made with the designated carrier, or where no carrier was designated, the return costs are not borne by the consumer. The refund is made free of charge, in a single payment, using a method suited to the means of payment used.",
  },
  {
    kind: "p",
    text: "Products prepared according to the customer's specific request or personal needs may fall under the statutory exception to the right of withdrawal. Sourcing a standard product to order does not by itself create that exception. Rights relating to defective goods are reserved. Coordinating the return is not a condition of prior approval for the withdrawal notification.",
  },
];
