/**
 * FI · #158 — logique du récapitulatif mobile de la demande de devis.
 *
 * Module dédié au lot : aucune API, aucun serveur, aucune dépendance partagée.
 * Le composant `NewOrder` y lit les règles pures (bornes de lignes et de
 * quantités, état du récapitulatif, garde anti-double-clic, décision
 * « Demande de devis ») pour que les mêmes règles soient vérifiées par les
 * tests sans DOM.
 */

export const MIN_ORDER_LINES = 2;
export const MAX_ORDER_LINES = 50;
export const MIN_LINE_QUANTITY = 1;
export const MAX_LINE_QUANTITY = 9999;

/** Une ligne telle que le panier local la stocke. */
export type BasketEntry = { productId: string; quantity: number };

/** Une ligne du récapitulatif, nommée dans la langue du visiteur. */
export type SummaryLine = {
  productId: string;
  code: string;
  name: string;
  quantity: number;
};

export type SummaryState =
  | "empty"
  | "tooFew"
  | "tooMany"
  | "missing"
  | "loading"
  | "ready";

export type SummaryProblem = {
  state: SummaryState;
  /** Vrai quand le récapitulatif peut être envoyé (la décision reste possible). */
  canDecide: boolean;
  /** Clé de traduction du motif, null quand `ready`. */
  messageKey: string | null;
  /** Nombre de lignes utiles (celles dont la fiche est chargée). */
  lineCount: number;
  /** Quantité cumulée des lignes utiles, bornée par ligne. */
  totalQuantity: number;
  /** Nombre de lignes dont la fiche n'est pas encore connue. */
  missingCount: number;
};

/** Quantité d'une ligne, bornée à [1, 9999] comme le panier. */
export function clampQuantity(value: number): number {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n) || n < MIN_LINE_QUANTITY) return MIN_LINE_QUANTITY;
  return Math.min(MAX_LINE_QUANTITY, n);
}

/**
 * État du récapitulatif. L'ordre des motifs est celui de l'écran : un panier
 * vide, puis une seule ligne (le devis porte sur 2 à 50 lignes), puis le
 * plafond, puis les fiches manquantes, puis le chargement.
 */
export function summarizeBasket(input: {
  lines: BasketEntry[];
  knownIds: Iterable<string>;
  loading?: boolean;
}): SummaryProblem {
  const known = new Set(input.knownIds);
  const usable = input.lines.filter((line) => known.has(line.productId));
  const missingCount = input.lines.length - usable.length;
  const lineCount = usable.length;
  const totalQuantity = usable.reduce((sum, line) => sum + clampQuantity(line.quantity), 0);

  const state: SummaryState = input.lines.length === 0
    ? "empty"
    : lineCount < MIN_ORDER_LINES
      ? "tooFew"
      : input.lines.length > MAX_ORDER_LINES
        ? "tooMany"
        : missingCount > 0
          ? "missing"
          : input.loading
            ? "loading"
            : "ready";

  // Les clés du dictionnaire sont préfixées `t()` à l'écran : ce module ne
  // contient aucune clé du dictionnaire global (lot dédié, traduction globale
  // non modifiée). Les motifs viennent de `QUOTE_DECISION_COPY` ou de
  // `acc.orderLimit` / `acc.missingPart`, déjà présents dans les six langues.
  const messageKey = state === "ready"
    ? null
    : state === "empty"
      ? "acc.basketEmpty"
      : state === "tooFew"
        ? "quote.summaryMinLines"
        : state === "tooMany"
          ? "acc.orderLimit"
          : state === "missing"
            ? "acc.missingPart"
            : "acc.loading";

  return { state, canDecide: state === "ready", messageKey, lineCount, totalQuantity, missingCount };
}

/**
 * Garde anti-double-clic : un seul envoi peut être en vol. Le second clic est
 * ignoré tant que le premier n'a ni réussi (le panier est vidé) ni échoué
 * (le panier reste, l'utilisateur peut réessayer).
 */
export function createSubmitGuard() {
  let inFlight = false;
  return {
    get busy() {
      return inFlight;
    },
    /** Réserve l'envoi ; false si un envoi est déjà en cours. */
    acquire(): boolean {
      if (inFlight) return false;
      inFlight = true;
      return true;
    },
    /** Libère la garde (succès comme échec). */
    release() {
      inFlight = false;
    },
  };
}

/** Les six langues publiées par le site. */
export const SUMMARY_LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;

/**
 * Décision « Demande de devis » — libellés dédiés au lot, dans les six langues
 * du site, arabe compris. Aucun prix, aucun montant, aucune remise : la
 * demande de devis n'est pas une commande et ne porte pas de prix privé.
 */
export const QUOTE_DECISION_COPY = {
  tr: {
    summaryTitle: "Talep özeti",
    summaryMinLines: "Teklif talebi için en az 2 farklı referans gerekir.",
    decisionTitle: "Talep türü",
    decisionLabel: "Talep türü",
    decisionQuote: "Teklif talebi",
    decisionHint: "Teklif talebi sipariş değildir; onaylanan teklif ayrı bir siparişe dönüşür.",
    decisionConfirm: "Teklif talebi olarak gönder",
    privatePriceNotice: "Bu özet yalnızca talebinize konu referansları ve miktarları gösterir; fiyat bilgisi içermez.",
    refused: "Talep kabul edilmedi. Sepetiniz korundu; düzelttikten sonra yeniden gönderebilirsiniz.",
  },
  fr: {
    summaryTitle: "Récapitulatif de la demande",
    summaryMinLines: "Une demande de devis porte sur au moins 2 références différentes.",
    decisionTitle: "Type de demande",
    decisionLabel: "Type de demande",
    decisionQuote: "Demande de devis",
    decisionHint: "Une demande de devis n’est pas une commande ; le devis accepté devient une commande séparée.",
    decisionConfirm: "Envoyer la demande de devis",
    privatePriceNotice: "Ce récapitulatif ne montre que les références et quantités demandées ; il ne contient aucun prix.",
    refused: "La demande a été refusée. Votre panier est conservé ; vous pouvez réessayer après correction.",
  },
  en: {
    summaryTitle: "Request summary",
    summaryMinLines: "A quote request covers at least 2 different references.",
    decisionTitle: "Request type",
    decisionLabel: "Request type",
    decisionQuote: "Quote request",
    decisionHint: "A quote request is not an order; an accepted quote becomes a separate order.",
    decisionConfirm: "Send the quote request",
    privatePriceNotice: "This summary shows only the requested references and quantities; it contains no price.",
    refused: "The request was refused. Your basket is kept; you can try again after fixing it.",
  },
  ar: {
    summaryTitle: "ملخص الطلب",
    summaryMinLines: "طلب عرض السعر يشمل مرجعين مختلفين على الأقل.",
    decisionTitle: "نوع الطلب",
    decisionLabel: "نوع الطلب",
    decisionQuote: "طلب عرض سعر",
    decisionHint: "طلب عرض السعر ليس أمر شراء؛ العرض المقبول يصبح طلبًا مستقلًا.",
    decisionConfirm: "إرسال طلب عرض السعر",
    privatePriceNotice: "يعرض هذا الملخص المراجع والكميات المطلوبة فقط، ولا يتضمن أي سعر.",
    refused: "تم رفض الطلب. سلة الطلب محفوظة؛ يمكنكم إعادة الإرسال بعد التصحيح.",
  },
  ru: {
    summaryTitle: "Сводка запроса",
    summaryMinLines: "Запрос предложения включает не менее 2 разных позиций.",
    decisionTitle: "Тип запроса",
    decisionLabel: "Тип запроса",
    decisionQuote: "Запрос предложения",
    decisionHint: "Запрос предложения не является заказом; принятое предложение становится отдельным заказом.",
    decisionConfirm: "Отправить запрос предложения",
    privatePriceNotice: "В сводке указаны только запрошенные позиции и количества; цены в ней нет.",
    refused: "Запрос отклонён. Корзина сохранена; повторите отправку после исправления.",
  },
  uk: {
    summaryTitle: "Підсумок запиту",
    summaryMinLines: "Запит пропозиції охоплює щонайменше 2 різні позиції.",
    decisionTitle: "Тип запиту",
    decisionLabel: "Тип запиту",
    decisionQuote: "Запит пропозиції",
    decisionHint: "Запит пропозиції не є замовленням; прийнята пропозиція стає окремим замовленням.",
    decisionConfirm: "Надіслати запит пропозиції",
    privatePriceNotice: "У підсумку вказано лише запитані позиції та кількості; ціни в ньому немає.",
    refused: "Запит відхилено. Кошик збережено; надішліть повторно після виправлення.",
  },
} as const satisfies Record<(typeof SUMMARY_LOCALES)[number], Record<string, string>>;

export type QuoteDecisionCopy = Record<keyof typeof QUOTE_DECISION_COPY.fr, string>;

/** Copie de la décision dans la langue courante, repli français. */
export function quoteDecisionCopy(locale: string): QuoteDecisionCopy {
  const key = (SUMMARY_LOCALES as readonly string[]).includes(locale)
    ? (locale as (typeof SUMMARY_LOCALES)[number])
    : "fr";
  return QUOTE_DECISION_COPY[key] as unknown as QuoteDecisionCopy;
}

/**
 * Champs autorisés dans une preuve de récapitulatif : références, noms et
 * quantités. Toute autre propriété (prix, coût, identifiant de compte) est
 * écartée avant affichage et avant journalisation.
 */
export function publicSummaryFields(row: Record<string, unknown>): {
  productId: string;
  code: string;
  name: string;
  quantity: number;
} {
  return {
    productId: String(row.productId ?? ""),
    code: String(row.code ?? ""),
    name: String(row.name ?? ""),
    quantity: clampQuantity(Number(row.quantity)),
  };
}

/** Lignes du récapitulatif, dans l'ordre du panier, sans aucun champ de prix. */
export function summaryLines(
  lines: BasketEntry[],
  byId: Map<string, Record<string, unknown>>,
  nameOf: (product: Record<string, unknown>) => string,
): SummaryLine[] {
  return lines.flatMap((line) => {
    const product = byId.get(line.productId);
    if (!product) return [];
    return [publicSummaryFields({
      productId: line.productId,
      code: product.code,
      name: nameOf(product),
      quantity: line.quantity,
    })];
  });
}

/** Quantité totale d'un panier, pour le bandeau du récapitulatif. */
export function basketTotal(lines: BasketEntry[]): number {
  return lines.reduce((sum, line) => sum + clampQuantity(line.quantity), 0);
}
