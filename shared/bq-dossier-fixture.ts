/**
 * Jeu de données fictif du parcours dossier client (lot BQ, #82 · #161 · #179 · #189).
 *
 * Un seul dossier, des valeurs inventées (`example.test`, `DOS-FICTIF-*`,
 * `OFF-FICTIF-*`, `CMD-FICTIF-*`), utilisé à l'identique par :
 *   - la recette web (`client/src/pages/client/ClientDossierDetail.test.tsx`)
 *   - la recette Flutter (`mobile/test/client_dossiers_test.dart`, même forme JSON)
 *   - le scénario navigateur (`e2e/bq-179.spec.ts`)
 * Aucune valeur réelle, aucun prix privé : seuls des montants publics d'offre.
 *
 * Forme = ce que renvoie `commercialFlow.mine` (`listDossiersForEmail`) : une
 * liste de dossiers, chacun avec ses offres et, après acceptation, sa commande
 * (lignes, expéditions, événements, changements de date, proformas).
 */

export type BqFixtureShipment = {
  id: string;
  carrier: string | null;
  trackingNumber: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  status: string;
  proofReference: string | null;
  hasPackingList: boolean;
  createdAt: string;
  lines: { orderLineId: string; productCode: string; productName: string; quantity: number }[];
};

export type BqFixtureDossier = {
  id: string;
  reference: string;
  status: string;
  currency: string;
  locale: string;
  customerMessage: string | null;
  createdAt: string;
  updatedAt: string;
  lines: {
    id: string;
    productCode: string;
    productName: string;
    quantity: number;
    fulfillmentPath: string;
    promisedQuantity?: number | null;
    targetDate: string | null;
  }[];
  offers: {
    id: string;
    revision: number;
    number: string;
    status: string;
    currency: string;
    subtotal: string;
    shippingAmount: string | null;
    taxAmount: string | null;
    total: string;
    validUntil: string | null;
    customerMessage: string | null;
    sentAt: string | null;
    acceptedAt: string | null;
    declinedAt: string | null;
    hasPdf: boolean;
    requestCustomerMark: boolean;
    hasAcceptedPdf: boolean;
    lines: {
      id: string;
      productCode: string;
      productName: string;
      quantity: number;
      unitPrice: string;
      lineTotal: string;
      fulfillmentPath: string;
      promisedQuantity: number | null;
      targetDate: string | null;
      decision: string | null;
      decidedAt: string | null;
      decisionReason: string | null;
    }[];
  }[];
  order: {
    id: string;
    reference: string;
    currency: string;
    status: string;
    total: string;
    createdAt: string;
    lines: {
      id: string;
      productCode: string;
      productName: string;
      quantity: number;
      unitPrice: string;
      fulfillmentPath: string;
      status: string;
      shippedQuantity: number;
      deliveredQuantity: number;
      targetDate: string | null;
      actualDate: string | null;
    }[];
    shipments: BqFixtureShipment[];
    events: { id: string; lineId: string | null; type: string; status: string | null; createdAt: string }[];
    dateChanges: {
      id: string;
      lineId: string | null;
      previousDate: string | null;
      newDate: string;
      customerMessage: string | null;
      createdAt: string;
    }[];
    proformas: {
      id: string;
      number: string;
      currency: string;
      subtotal: string;
      total: string;
      validUntil: string | null;
      issuedAt: string;
      hasPdf: boolean;
    }[];
  } | null;
};

/** Référence longue (48 caractères) pour éprouver le débordement à 360 px. */
export const BQ_LONG_REFERENCE = "DOS-FICTIF-2026-LIVRAISON-PARTIELLE-000000000001";

/**
 * Dossier partiellement livré, fictif :
 *  - ligne 1 : 10 demandées, 6 expédiées en deux colis (4 + 2), 4 livrées, 2 reliquats ;
 *  - ligne 2 : 1 demandée, en fabrication, aucune expédition ;
 *  - ligne 3 : annulée par le client avant expédition (reliquat nul) ;
 *  - deux expéditions : la première livrée (transporteur sans lien, preuve
 *    relative sûre), la seconde en transit (preuve en `javascript:` qui ne doit
 *    jamais devenir un lien) ;
 *  - une ligne sans date cible (`targetDate: null`) et une échéance dépassée
 *    (`2020-01-31`, volontairement dans le passé) ;
 *  - un changement de date avec message client, un motif interne qui ne doit pas
 *    sortir (`reasonInternal` absent du payload client : le serveur ne l'envoie pas).
 */
export function bqPartialDossier(): BqFixtureDossier {
  return {
    id: "bq-dossier-1",
    reference: BQ_LONG_REFERENCE,
    status: "ordered",
    currency: "EUR",
    locale: "fr",
    customerMessage: "Deux références fictives pour la recette du suivi.",
    createdAt: "2026-01-05T09:00:00Z",
    updatedAt: "2026-02-20T10:00:00Z",
    lines: [
      { id: "bq-line-1", productCode: "BQ-5945-0001", productName: "Filtre à huile fictif", quantity: 10, fulfillmentPath: "stock", promisedQuantity: 10, targetDate: "2020-01-31" },
      { id: "bq-line-2", productCode: "BQ-2530-0002", productName: "Vanne hydraulique fictive", quantity: 1, fulfillmentPath: "production", promisedQuantity: 1, targetDate: null },
      { id: "bq-line-3", productCode: "BQ-3020-0003", productName: "Joint torique fictif", quantity: 5, fulfillmentPath: "stock", promisedQuantity: 5, targetDate: "2026-03-15" },
    ],
    offers: [
      {
        id: "bq-offer-2",
        revision: 2,
        number: "OFF-FICTIF-BQ-0001-R2",
        status: "accepted",
        currency: "EUR",
        subtotal: "410.00",
        shippingAmount: "25.00",
        taxAmount: "0.00",
        total: "435.00",
        validUntil: "2026-02-01",
        customerMessage: "Offre révisée après précision des quantités.",
        sentAt: "2026-01-08T10:00:00Z",
        acceptedAt: "2026-01-09T08:30:00Z",
        declinedAt: null,
        hasPdf: true,
        requestCustomerMark: false,
        hasAcceptedPdf: true,
        lines: [
          { id: "bq-ol-1", productCode: "BQ-5945-0001", productName: "Filtre à huile fictif", quantity: 10, unitPrice: "30.00", lineTotal: "300.00", fulfillmentPath: "stock", promisedQuantity: 10, targetDate: "2020-01-31", decision: "accepted", decidedAt: "2026-01-09T08:30:00Z", decisionReason: null },
          { id: "bq-ol-2", productCode: "BQ-2530-0002", productName: "Vanne hydraulique fictive", quantity: 1, unitPrice: "95.00", lineTotal: "95.00", fulfillmentPath: "production", promisedQuantity: 1, targetDate: null, decision: "accepted", decidedAt: "2026-01-09T08:30:00Z", decisionReason: null },
          { id: "bq-ol-3", productCode: "BQ-3020-0003", productName: "Joint torique fictif", quantity: 5, unitPrice: "3.00", lineTotal: "15.00", fulfillmentPath: "stock", promisedQuantity: 5, targetDate: "2026-03-15", decision: "declined", decidedAt: "2026-01-09T08:31:00Z", decisionReason: "Quantité revue" },
        ],
      },
      {
        id: "bq-offer-1",
        revision: 1,
        number: "OFF-FICTIF-BQ-0001-R1",
        status: "superseded",
        currency: "EUR",
        subtotal: "480.00",
        shippingAmount: "25.00",
        taxAmount: "0.00",
        total: "505.00",
        validUntil: "2026-01-20",
        customerMessage: null,
        sentAt: "2026-01-06T10:00:00Z",
        acceptedAt: null,
        declinedAt: null,
        hasPdf: true,
        requestCustomerMark: false,
        hasAcceptedPdf: false,
        lines: [
          { id: "bq-ol-0", productCode: "BQ-5945-0001", productName: "Filtre à huile fictif", quantity: 12, unitPrice: "30.00", lineTotal: "360.00", fulfillmentPath: "stock", promisedQuantity: 12, targetDate: "2026-02-15", decision: null, decidedAt: null, decisionReason: null },
        ],
      },
    ],
    order: {
      id: "bq-order-1",
      reference: "CMD-FICTIF-BQ-0001",
      currency: "EUR",
      status: "partially_delivered",
      total: "435.00",
      createdAt: "2026-01-09T08:30:00Z",
      lines: [
        { id: "bq-line-1", productCode: "BQ-5945-0001", productName: "Filtre à huile fictif", quantity: 10, unitPrice: "30.00", fulfillmentPath: "stock", status: "backorder", shippedQuantity: 6, deliveredQuantity: 4, targetDate: "2020-01-31", actualDate: "2026-02-14" },
        { id: "bq-line-2", productCode: "BQ-2530-0002", productName: "Vanne hydraulique fictive", quantity: 1, unitPrice: "95.00", fulfillmentPath: "production", status: "in_production", shippedQuantity: 0, deliveredQuantity: 0, targetDate: null, actualDate: null },
        { id: "bq-line-3", productCode: "BQ-3020-0003", productName: "Joint torique fictif", quantity: 5, unitPrice: "3.00", fulfillmentPath: "stock", status: "pending", shippedQuantity: 0, deliveredQuantity: 0, targetDate: "2026-03-15", actualDate: null },
      ],
      shipments: [
        {
          id: "bq-ship-1",
          carrier: "Transporteur fictif A",
          trackingNumber: "TRK-FICTIF-0001",
          shippedAt: "2026-02-10T08:00:00Z",
          deliveredAt: "2026-02-14T15:00:00Z",
          status: "delivered",
          proofReference: "/app-storage/orders/bq-order-1/preuve.jpg",
          hasPackingList: true,
          createdAt: "2026-02-10T07:30:00Z",
          lines: [{ orderLineId: "bq-line-1", productCode: "BQ-5945-0001", productName: "Filtre à huile fictif", quantity: 4 }],
        },
        {
          id: "bq-ship-2",
          carrier: "Transporteur fictif B",
          trackingNumber: null,
          shippedAt: "2026-02-18T09:00:00Z",
          deliveredAt: null,
          status: "in_transit",
          // Preuve hostile : ne doit jamais être rendue comme un lien cliquable.
          proofReference: "javascript:alert(1)",
          hasPackingList: false,
          createdAt: "2026-02-18T08:45:00Z",
          lines: [{ orderLineId: "bq-line-1", productCode: "BQ-5945-0001", productName: "Filtre à huile fictif", quantity: 2 }],
        },
      ],
      events: [
        { id: "bq-ev-1", lineId: "bq-line-1", type: "line_status", status: "backorder", createdAt: "2026-02-18T09:10:00Z" },
        { id: "bq-ev-2", lineId: "bq-line-2", type: "line_status", status: "in_production", createdAt: "2026-02-01T09:00:00Z" },
        { id: "bq-ev-3", lineId: null, type: "shipment", status: "in_transit", createdAt: "2026-02-18T09:00:00Z" },
        { id: "bq-ev-4", lineId: "bq-line-1", type: "date_change", status: null, createdAt: "2026-01-20T12:00:00Z" },
        { id: "bq-ev-5", lineId: null, type: "order_status", status: "partially_delivered", createdAt: "2026-02-14T15:05:00Z" },
      ],
      dateChanges: [
        {
          id: "bq-dc-1",
          lineId: "bq-line-1",
          previousDate: "2026-01-31",
          newDate: "2020-01-31",
          customerMessage: "Échéance fictive déjà dépassée pour la recette.",
          createdAt: "2026-01-20T12:00:00Z",
        },
      ],
      proformas: [
        { id: "bq-pf-1", number: "PF-FICTIF-BQ-0001", currency: "EUR", subtotal: "410.00", total: "435.00", validUntil: "2026-02-01", issuedAt: "2026-01-09T09:00:00Z", hasPdf: true },
      ],
    },
  };
}

/** Dossier fictif resté à l'état de demande : aucune offre, aucune commande. */
export function bqRequestOnlyDossier(): BqFixtureDossier {
  return {
    id: "bq-dossier-2",
    reference: "DOS-FICTIF-BQ-0002",
    status: "requested",
    currency: "EUR",
    locale: "fr",
    customerMessage: "Demande fictive sans offre.",
    createdAt: "2026-02-01T09:00:00Z",
    updatedAt: "2026-02-01T09:00:00Z",
    lines: [
      { id: "bq-line-9", productCode: "BQ-5945-0001", productName: "Filtre à huile fictif", quantity: 2, fulfillmentPath: "stock", promisedQuantity: null, targetDate: null },
    ],
    offers: [],
    order: null,
  };
}

/** Dossier fictif dont la dernière offre est encore en attente de décision. */
export function bqOfferPendingDossier(): BqFixtureDossier {
  const base = bqRequestOnlyDossier();
  return {
    ...base,
    id: "bq-dossier-3",
    reference: "DOS-FICTIF-BQ-0003",
    status: "offer_published",
    offers: [
      {
        id: "bq-offer-3",
        revision: 1,
        number: "OFF-FICTIF-BQ-0003-R1",
        status: "published",
        currency: "EUR",
        subtotal: "60.00",
        shippingAmount: "10.00",
        taxAmount: "0.00",
        total: "70.00",
        validUntil: "2099-12-31",
        customerMessage: "Offre fictive en attente de décision.",
        sentAt: "2026-02-02T09:00:00Z",
        acceptedAt: null,
        declinedAt: null,
        hasPdf: true,
        requestCustomerMark: false,
        hasAcceptedPdf: false,
        lines: [
          { id: "bq-ol-9", productCode: "BQ-5945-0001", productName: "Filtre à huile fictif", quantity: 2, unitPrice: "30.00", lineTotal: "60.00", fulfillmentPath: "stock", promisedQuantity: 2, targetDate: null, decision: "pending", decidedAt: null, decisionReason: null },
        ],
      },
    ],
    order: null,
  };
}

/** Les trois dossiers fictifs, tels que `commercialFlow.mine` les renvoie. */
export function bqDossiers(): BqFixtureDossier[] {
  return [bqPartialDossier(), bqOfferPendingDossier(), bqRequestOnlyDossier()];
}

/** Fiches produit fictives correspondant aux codes du dossier (aucun prix privé). */
export function bqProducts() {
  return [
    { id: "bq-prod-1", code: "BQ-5945-0001", stockCode: "STK-BQ-0001", nsn: "5945-00-768-7083", partNumber: "PN-BQ-0001", imageKey: "/images/products/bq-1.jpg", category: "mecanique", nameFr: "Filtre à huile fictif", nameEn: "Fictional oil filter", nameTr: "Kurgu yağ filtresi", nameAr: "فلتر زيت وهمي", nameRu: "Вымышленный масляный фильтр", nameUk: "Вигаданий масляний фільтр", platform: "M113" },
    { id: "bq-prod-2", code: "BQ-2530-0002", stockCode: "STK-BQ-0002", nsn: "2530-01-412-7788", partNumber: "PN-BQ-0002", imageKey: null, category: "hydraulique", nameFr: "Vanne hydraulique fictive", nameEn: "Fictional hydraulic valve", nameTr: "Kurgu hidrolik valf", nameAr: "صمام هيدروليكي وهمي", nameRu: "Вымышленный гидроклапан", nameUk: "Вигаданий гідроклапан", platform: "M113" },
    { id: "bq-prod-3", code: "BQ-3020-0003", stockCode: "STK-BQ-0003", nsn: "3020-01-022-8276", partNumber: "PN-BQ-0003", imageKey: null, category: "mecanique", nameFr: "Joint torique fictif", nameEn: "Fictional O-ring", nameTr: "Kurgu O-ring", nameAr: "حلقة مانعة وهمية", nameRu: "Вымышленное кольцо", nameUk: "Вигадане кільце", platform: "M113" },
  ];
}

/** Lignes de la boîte de réception fictive, dérivées du dossier partiel. */
export function bqInboxRows() {
  return [
    { id: "dossier-shipment:bq-ship-2", kind: "shipment", title: "Expédition mise à jour", body: "Colis TRK-FICTIF-0001 : en transit.", createdAt: "2026-02-18T09:00:00Z", openedAt: null, productCode: null, dossierId: "bq-dossier-1", dossierReference: BQ_LONG_REFERENCE, offerId: null, offerNumber: null, offerRevision: null, proformaId: null, itemCode: null, newDate: null, status: "in_transit" },
    { id: "dossier-date:bq-dc-1", kind: "date_change", title: "Nouvelle date prévue", body: "BQ-5945-0001 : nouvelle date 2020-01-31. Échéance fictive déjà dépassée pour la recette.", createdAt: "2026-01-20T12:00:00Z", openedAt: "2026-01-21T08:00:00Z", productCode: "BQ-5945-0001", dossierId: "bq-dossier-1", dossierReference: BQ_LONG_REFERENCE, offerId: null, offerNumber: null, offerRevision: null, proformaId: null, itemCode: "BQ-5945-0001", newDate: "2020-01-31", status: "date_change" },
    { id: "dossier-offer:bq-offer-3", kind: "offer", title: "Nouvelle offre R1", body: "L’offre OFF-FICTIF-BQ-0003-R1 du dossier DOS-FICTIF-BQ-0003 est disponible. Valable jusqu’au 2099-12-31.", createdAt: "2026-02-02T09:00:00Z", openedAt: null, productCode: null, dossierId: "bq-dossier-3", dossierReference: "DOS-FICTIF-BQ-0003", offerId: "bq-offer-3", offerNumber: "OFF-FICTIF-BQ-0003-R1", offerRevision: 1, proformaId: null, itemCode: null, newDate: null, status: "published" },
  ];
}
