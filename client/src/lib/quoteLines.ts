// Les demandes récentes enregistrent une sélection structurée. Seules les
// anciennes demandes issues du catalogue nécessitent de relire le message.
export type QuoteLine = { productCode: string; quantity: number; name?: string };
type Part = { code: string; quantity: number; name: string };
type Tariff = { code: string; validFrom: string; validUntil: string | null; currency: string; amount: string;
  createdAt: string | Date; id: string };

const LINE = /^([A-Za-z0-9][A-Za-z0-9._\-/]{0,79})\s+x\s+(\d{1,4})$/;

export function quoteSummary({ message, productCode, followUp }: {
  message: string; productCode?: string | null; followUp?: {items: Part[]} | null;
}): {body: string; lines: QuoteLine[]} {
  const text = message.replace(/\r\n/g, "\n").trim();
  if (followUp?.items.length) {
    const lines = followUp.items.map(({code, quantity, name}) => ({productCode: code, quantity, name}));
    const suffix = followUp.items.map(p => `${p.code} x ${p.quantity} — ${p.name}`).join("\n").trim();
    // Match the exact block written by quotes.submit, never the customer's own notes.
    const body = text === suffix ? "" : text.endsWith("\n" + suffix)
      ? text.slice(0, -suffix.length).trim() : text;
    return { body, lines };
  }
  if (productCode) return { body: text, lines: [] };
  const rows = text.split("\n");
  const lines: QuoteLine[] = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    const match = LINE.exec(rows[i].trim());
    if (!match || Number(match[2]) === 0) break;
    lines.unshift({productCode: match[1], quantity: Number(match[2])});
  }
  return {body: rows.slice(0, rows.length - lines.length).join("\n").trim(), lines};
}

export const quoteLines = (message: string) => quoteSummary({message}).lines;
export const quoteMessageBody = (message: string) => quoteSummary({message}).body;

// Use the same precedence as the automatic quote, before comparing currencies.
export function currentTariff(prices: Tariff[], code: string | null, today: string) {
  return prices.filter(p => p.code === code && p.validFrom <= today && (!p.validUntil || p.validUntil >= today))
    .sort((a,b) => b.validFrom.localeCompare(a.validFrom)
      || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      || a.id.localeCompare(b.id))[0];
}

export function missingQuotePrices(lines: QuoteLine[], prices: Tariff[], today: string) {
  return [...new Set(lines.filter(line => !currentTariff(prices, line.productCode, today))
    .map(line => line.productCode))];
}

export function quoteAmount(drafts: Record<string,string>, id: string, currency: string, price?: Tariff) {
  return drafts[id + ":" + currency] ?? (price?.currency === currency ? price.amount : "");
}
