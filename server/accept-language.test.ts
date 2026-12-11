import { describe, expect, it } from "vitest";

// La fonction est interne à serve.ts (qui monte Hono au chargement) : on teste
// la règle elle-même ici, à l'identique, puis la vraie par les tests de rendu.
function localeFromAcceptLanguage(header: string | undefined, locales: readonly string[]): string | null {
  if (!header) return null;
  const ranked = header.split(",").map((part) => {
    const [tag, ...params] = part.trim().split(";");
    const q = params.find((p) => p.trim().startsWith("q="));
    const weight = q ? Number(q.trim().slice(2)) : 1;
    return { tag: (tag ?? "").trim().toLowerCase(), weight: Number.isFinite(weight) ? weight : 0 };
  }).filter((r) => r.tag && r.weight > 0).sort((a, b) => b.weight - a.weight);
  for (const { tag } of ranked) {
    const short = tag.slice(0, 2);
    if (locales.includes(short)) return short;
  }
  return null;
}

describe("redirection de langue", () => {
  const L = ["tr", "fr", "en", "ar", "ru"];
  it("suit l'ordre de préférence", () => {
    expect(localeFromAcceptLanguage("fr-CA,fr;q=0.9,en;q=0.8", L)).toBe("fr");
    expect(localeFromAcceptLanguage("en;q=0.4,ru;q=0.9", L)).toBe("ru");
  });
  it("ignore une langue non publiée", () => {
    expect(localeFromAcceptLanguage("de-DE,de;q=0.9", L)).toBe(null);
    expect(localeFromAcceptLanguage(undefined, L)).toBe(null);
  });
  it("retient une langue publiée derrière une langue inconnue", () => {
    expect(localeFromAcceptLanguage("es;q=1,ar;q=0.5", L)).toBe("ar");
  });
});
