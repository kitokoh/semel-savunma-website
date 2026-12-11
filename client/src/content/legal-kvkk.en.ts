import type { LegalBlock } from "./legal";

/**
 * Version anglaise de la politique de données personnelles (issue #10).
 *
 * Traduction du texte publié par la société au titre de la KVKK (loi n° 6698).
 * Les références légales turques (numéros de loi, de Journal officiel) sont
 * laissées telles quelles : ce sont des identifiants cités en tant que tels.
 *
 * Relecture du 2026-12-10 : tournures calquées réécrites (« In accordance with
 * the KVKK No. 6698 and in its capacity as data controller, your personal data
 * will be … » → phrase à sujet clair), « state of the art » → « current
 * technology », « Information on the third parties » → « Who the data may be
 * shared with », « as soon as possible according to their nature » → « as soon
 * as possible, depending on their nature ».
 */
export const bodyEn: LegalBlock[] = [
  { kind: "h", text: "General information on the Personal Data Protection Law" },
  {
    kind: "p",
    text: "Law No. 6698 on the Protection of Personal Data (hereinafter “KVKK”) was adopted on 24 March 2016 and published in the Official Gazette No. 29677 of 7 April 2016. Part of the KVKK entered into force on the date of publication, the rest on 7 October 2016.",
  },

  { kind: "h", text: "Information as data controller" },
  {
    kind: "p",
    text: "In accordance with the KVKK No. 6698, and acting as data controller, we record, store and update your personal data within the scope described on this page, disclose it or transfer it to third parties where the legislation permits, and classify and process it in the manner provided for by the KVKK.",
  },

  { kind: "h", text: "How your personal data may be processed" },
  {
    kind: "p",
    text: "In accordance with the KVKK No. 6698, the personal data you share with our company may be processed, in whole or in part, by automated or non-automated means, provided that it forms part of a data recording system: it may be collected, recorded, stored, modified and re-organised — in short, subjected to any operation carried out on data. Any such operation within the meaning of the KVKK is regarded as “processing of personal data”.",
  },

  { kind: "h", text: "Purposes and legal grounds of processing" },
  { kind: "p", text: "The personal data you share is processed:" },
  {
    kind: "list",
    items: [
      "to perform the services owed to our customers in accordance with the contract and current technology, and to improve our products and services;",
      "to record identity, address and other details needed to identify the party to the transaction, under Law No. 6563 on the Regulation of Electronic Commerce, Law No. 6502 on Consumer Protection, the Regulation on Service Providers and Intermediary Service Providers in Electronic Commerce published in Official Gazette No. 29457 of 26.08.2015, the Regulation on Distance Contracts published in Official Gazette No. 29188 of 27.11.2014 and other applicable legislation;",
      "to keep all records and documents required for mandatory payment systems, electronic contracts or paper transactions in the fields of banking and electronic payment, and to comply with the retention, reporting and disclosure obligations laid down by legislation and by other authorities;",
      "to provide information to public prosecutors, courts and competent public authorities, at their request and in accordance with the legislation, in matters of public security and legal disputes.",
    ],
  },
  {
    kind: "p",
    text: "Processing complies with the KVKK No. 6698 and its secondary legislation. Who the data may be shared with: for the purposes set out above, the personal data shared with our company may be transferred in particular to IdeaSoft Yazılım San. ve Tic. A.Ş., which provides our e-commerce infrastructure, to suppliers, carriers and the persons and organisations involved in the services provided, to partner organisations with which we work or from which we receive services as data processor, to Turkish and foreign organisations and to other third parties.",
  },

  { kind: "h", text: "How your personal data is collected" },
  { kind: "p", text: "Your personal data is collected:" },
  {
    kind: "list",
    items: [
      "through the forms on our website and mobile applications: name, surname, identity number, address, telephone number, business or personal e-mail address; and also settings on the pages accessed with a username and password, IP logs of the transactions carried out, cookie data collected by the browser together with browsing times and details, and location data;",
      "through our oral, written or electronic channels: sales and marketing staff, agencies, suppliers, other sales channels, paper forms, business cards, digital marketing and the call centre;",
      "from people who share their data in order to enter into a commercial relationship with our company, to apply for a job or to submit a proposal — by business card, curriculum vitae (CV), proposal or other means, in a physical or electronic environment, in person or remotely, orally, in writing or electronically;",
      "as well as data obtained indirectly from various sources: the (micro)sites used for our website, blog, competitions, surveys, games, campaigns and similar activities, social networks, newsletter open and click events, public databases, and public profiles and data on social platforms.",
    ],
  },

  { kind: "h", text: "Personal data obtained before the KVKK entered into force" },
  {
    kind: "p",
    text: "Personal data lawfully obtained before 7 April 2016, the date on which the KVKK entered into force, through membership, consent to electronic communications, the purchase of a product or service or in any other way, is also processed and stored in accordance with the terms of this document.",
  },

  { kind: "h", text: "Transfer of personal data abroad" },
  {
    kind: "p",
    text: "The transfer of personal data abroad is subject to the conditions of Article 9 of Law No. 6698 as currently in force. This page is neither an authorisation for unlimited transfer nor explicit consent to it. For each transfer, the legal basis and the transfer mechanism are assessed separately.",
  },

  { kind: "h", text: "Retention and protection of personal data" },
  {
    kind: "p",
    text: "Your personal data is kept confidential in our company's databases and systems in accordance with Article 12 of the KVKK and is not shared with third parties in any circumstances other than those required by law or set out in this document. Under Article 12 of the KVKK, our company must prevent unlawful processing of personal data, prevent access by unauthorised persons and take software measures such as access control as well as physical security measures. If it learns that third parties have obtained data unlawfully, the matter is immediately notified in writing to the Personal Data Protection Board in accordance with the legislation.",
  },

  { kind: "h", text: "Accuracy and updating of data" },
  {
    kind: "p",
    text: "Under Article 4 of the KVKK, our company must keep your personal data accurate and up to date. To that end, our customers must provide accurate and current data or update it through the website or the mobile application, so that the company can meet its legal obligations.",
  },

  { kind: "h", text: "Rights of the data subject under KVKK No. 6698" },
  {
    kind: "p",
    text: "Article 11 of the KVKK No. 6698 entered into force on 7 October 2016. Since that date the data subject has the following rights. By applying to our company as data controller, they may:",
  },
  {
    kind: "list",
    items: [
      "find out whether their personal data is processed;",
      "request information about it if it has been processed;",
      "learn the purpose of the processing and check whether the data is used for that purpose;",
      "know the third parties to whom data has been transferred, in Türkiye or abroad;",
      "request rectification of incomplete or inaccurate data;",
      "request erasure or destruction of their data under the conditions laid down in Article 7 of the KVKK;",
      "request that third parties to whom the data has been transferred be notified of any rectification, erasure or destruction;",
      "object to an outcome unfavourable to them arising from analysis carried out solely by automated systems;",
      "claim compensation for damage suffered as a result of unlawful processing of their data.",
    ],
  },

  { kind: "h", text: "Data controller and requests" },
  {
    kind: "p",
    text: "The data controller is SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ.",
  },
  {
    kind: "p",
    text: "You may send your requests in writing to Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye, or by any other method provided for in the Communiqué on the Procedures and Principles of Application to the Data Controller. You may also write to info@semelsavunma.com from the e-mail address registered in our system. We may ask for the information needed to verify that the request comes from the data subject.",
  },
  {
    kind: "p",
    text: "Requests are answered as soon as possible, depending on their nature, and in any event within thirty days. Telephone: +90 532 345 18 74. E-mail: info@semelsavunma.com.",
  },
];
