export function priceCents(value: string): bigint {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return 0n;
  return BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
}

// Drafts may contain unpriced references. Fees and tax may legitimately be zero.
export function pricingError(lines: ReadonlyArray<{ productCode: string; unitPrice: string }>, locale = "fr") {
  const language = locale.toLowerCase().split("-")[0] ?? "fr";
  const copy: Record<string, { empty: string; missing: string }> = {
    fr: { empty: "Ajoutez au moins une ligne au devis.", missing: "Prix unitaire manquant ou invalide pour" },
    en: { empty: "Add at least one quotation line.", missing: "Missing or invalid unit price for" },
    tr: { empty: "Teklife en az bir kalem ekleyin.", missing: "Birim fiyatı eksik veya geçersiz ürünler" },
    ar: { empty: "أضف بندًا واحدًا على الأقل إلى عرض السعر.", missing: "سعر الوحدة مفقود أو غير صالح للمنتجات" },
    ru: { empty: "Добавьте хотя бы одну позицию в предложение.", missing: "Не указана или неверна цена за единицу для" },
    uk: { empty: "Додайте щонайменше один рядок до пропозиції.", missing: "Відсутня або неправильна ціна за одиницю для" },
  };
  const labels = copy[language] ?? copy.fr!;
  if (!lines.length) return labels.empty;
  const missing = lines.filter(line => priceCents(line.unitPrice) <= 0n);
  if (!missing.length) return null;
  return `${labels.missing} ${missing.map(line => line.productCode).join(", ")}.`;
}
