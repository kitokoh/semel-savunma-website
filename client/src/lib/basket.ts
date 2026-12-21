// Panier de commande — persisted in localStorage so a customer can browse the
// catalogue, log in, and still find their selection.
const KEY = "semel.basket";

export type BasketLine = { productId: string; quantity: number };

function read(): BasketLine[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((l): l is BasketLine => Boolean(l) && typeof (l as BasketLine).productId === "string")
      .map((l) => ({ productId: l.productId, quantity: Math.max(1, Math.trunc(Number(l.quantity) || 1)) }));
  } catch {
    return [];
  }
}

function write(lines: BasketLine[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event("semel:basket"));
}

export function getBasket(): BasketLine[] {
  return read();
}

export function addToBasket(productId: string, quantity = 1) {
  const lines = read();
  const existing = lines.find((l) => l.productId === productId);
  if (existing) existing.quantity = Math.min(9999, existing.quantity + quantity);
  else lines.push({ productId, quantity });
  write(lines);
}

export function setQuantity(productId: string, quantity: number) {
  const lines = read();
  const line = lines.find((l) => l.productId === productId);
  if (!line) return;
  line.quantity = Math.max(1, Math.min(9999, Math.trunc(quantity) || 1));
  write(lines);
}

export function isInBasket(productId: string): boolean {
  return read().some((l) => l.productId === productId);
}

export function removeFromBasket(productId: string) {
  write(read().filter((l) => l.productId !== productId));
}

export function clearBasket() {
  write([]);
}

export function basketCount(): number {
  return read().reduce((n, l) => n + l.quantity, 0);
}
