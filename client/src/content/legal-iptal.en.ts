import type { LegalBlock } from "./legal";

/**
 * Version anglaise de la page Annulation, retour et droit de rétractation
 * (issue #10). Le délai légal de 14 jours et les conditions de remboursement
 * sont ceux du texte publié par la société.
 *
 * Relecture du 2026-12-10 : formulations calquées corrigées (« The solution
 * applied at the end of the review is determined » → « … is decided »,
 * « free of charge, in a single payment » → « in a single payment, at no extra
 * cost »), terminologie alignée sur les autres documents anglais.
 */
export const bodyEn: LegalBlock[] = [
  { kind: "h", text: "01 — Commercial orders" },
  {
    kind: "p",
    text: "For purchases made for commercial or professional purposes, the product characteristics, quantity, price and the payment and delivery terms are set out in the written quotation and order documents accepted by both parties. Sending a request for quotation through the site does not by itself create an order.",
  },

  { kind: "h", text: "02 — Order modification and cancellation" },
  {
    kind: "p",
    text: "Send your request to amend or cancel in writing, quoting the order number. The request is assessed against the accepted order terms, the stage reached in production or sourcing and the applicable legislation. The outcome, and any financial consequences, are notified in writing.",
  },
  {
    kind: "p",
    text: "For work carried out to a drawing, a sample or a customer-specific specification, the stage production has reached is also taken into account. Automatic cancellation fees and unconditional return commitments do not apply to every order.",
  },

  { kind: "h", text: "03 — Missing, damaged or non-conforming product" },
  {
    kind: "p",
    text: "If the product does not match your order, is missing or is damaged, contact us. Quoting the order or invoice number, the part number / NSN and the quantity and attaching photographs of the problem will speed up the review. The outcome is decided after the review, in line with the order terms and your legal rights.",
  },

  { kind: "h", text: "04 — Return shipment and refund" },
  {
    kind: "p",
    text: "Contact us before shipping so that we can confirm the return address and the transport arrangements. Pack the product so that it cannot be damaged in transit and include the relevant accessories and documents, if any. For commercial orders, return costs and refund conditions are governed by the accepted order terms and the applicable legislation.",
  },

  { kind: "h", text: "05 — Return and cancellation notification form" },
  {
    kind: "p",
    text: "You can send return, cancellation or fault notifications through the cancellation and return form on the site. The form asks for the order number, a contact e-mail address, the type of request and, if needed, a description. The notification is recorded and passed to the commercial team, and the reply is given in writing.",
  },
  {
    kind: "p",
    text: "Using the form does not replace the statutory notification of withdrawal described below; either method may be used. Quoting the order number, the part number / NSN, the quantity and the delivery date will speed up the review.",
  },

  { kind: "h", text: "Consumer transactions — 14-day right of withdrawal" },
  {
    kind: "p",
    text: "For distance purchases made outside a trade or profession and covered by consumer legislation, and subject to the statutory exceptions, you have the right to withdraw from the contract without giving a reason within 14 days of delivery. The notification may also be sent before delivery. The product must be returned within 14 days of the notification of withdrawal.",
  },
  {
    kind: "p",
    text: "The refund is made within 14 days of the product being handed to the designated carrier or, if another carrier is used, of our receipt of the product. Where withdrawal takes place before delivery, the period runs from the notification. Where the return is made through the designated carrier, or where no carrier was designated, the consumer does not bear the return costs. The refund is made in a single payment, at no extra cost, using the same means of payment as the original transaction.",
  },
  {
    kind: "p",
    text: "Products made to the customer's specific request or to meet their personal needs may fall within the statutory exception to the right of withdrawal. Supplying a standard product to order does not by itself create that exception. Your rights in respect of defective goods are unaffected. Arranging the return is not a precondition for sending the notification of withdrawal.",
  },
];
