import { describe, expect, it } from "vitest";
import { quoteMessage, quoteReplyDelayBounds } from "./services/quote-mail";

type Job = {
  id: string; email: string; locale: string; year: number;
  items: Array<{ id: string; code: string; name: string; quantity: number }>;
  stage: "receipt" | "reply"; attempts: number; handled: boolean;
};
type Price = { id: string; amount: string; currency: string };

const clients = [
  { id: "client-a", email: "alpha.client@example.test", role: "user" as const },
  { id: "client-b", email: "bravo.client@example.test", role: "user" as const },
];
const internals = [
  { id: "admin-1", email: "admin@semelsavunma.com", role: "admin" as const },
  { id: "sales-1", email: "sales@semelsavunma.com", role: "admin" as const },
];

const threeLineCart: Job["items"] = [
  { id: "p-priced-eur", code: "NSN-100", name: "Pompe hydraulique", quantity: 2 },
  { id: "p-priced-try", code: "NSN-200", name: "Joint étanche", quantity: 5 },
  { id: "p-no-price", code: "NSN-300", name: "Capteur pression", quantity: 1 },
];

function jobFor(clientEmail: string, stage: Job["stage"], items = threeLineCart): Job {
  return { id: "11111111-1111-4111-8111-111111111111", email: clientEmail, locale: "fr", year: 2026, items, stage, attempts: 0, handled: false };
}

describe("Lot O / #81 — confidentialité prix et devis incomplets", () => {
  it("keeps two client requests isolated (no cross-recipient leakage)", () => {
    const a = quoteMessage(jobFor(clients[0].email, "receipt"), []);
    const b = quoteMessage(jobFor(clients[1].email, "receipt"), []);
    expect(a.message.to).toEqual([clients[0].email]);
    expect(b.message.to).toEqual([clients[1].email]);
    expect(a.message.html).not.toContain(clients[1].email);
    expect(b.message.html).not.toContain(clients[0].email);
    // internal profiles are not recipients of client quote mails
    for (const internal of internals) {
      expect(a.message.to).not.toContain(internal.email);
      expect(b.message.to).not.toContain(internal.email);
      expect(a.message.html).not.toContain(internal.email);
      expect(b.message.html).not.toContain(internal.email);
    }
  });

  it("sends only an acknowledgement at receipt stage (no prices, no internal notes)", () => {
    const prices: Price[] = [
      { id: "p-priced-eur", amount: "100.00", currency: "EUR" },
      { id: "p-priced-try", amount: "200.00", currency: "TRY" },
    ];
    const msg = quoteMessage(jobFor(clients[0].email, "receipt", threeLineCart), prices);
    expect(msg.result).toBe("receipt");
    expect(msg.message.subject).toContain("DEV-2026-111111");
    expect(msg.message.html).not.toContain("100.00");
    expect(msg.message.html).not.toContain("200.00");
    expect(msg.message.html).not.toContain("EUR 100");
    expect(msg.message.html).not.toContain("Prix unitaire");
    expect(msg.message.html.toLowerCase()).not.toContain("note interne");
    expect(msg.message.html.toLowerCase()).not.toContain("internal note");
  });

  it("blocks incomplete priced send when one of 3 requested lines has no valid price (stays waiting)", () => {
    const partialPrices: Price[] = [
      { id: "p-priced-eur", amount: "100.00", currency: "EUR" },
      { id: "p-priced-try", amount: "200.00", currency: "TRY" },
      // p-no-price missing
    ];
    const msg = quoteMessage(jobFor(clients[0].email, "reply", threeLineCart), partialPrices);
    expect(msg.result).toBe("waiting");
    // No unit prices/amounts are rendered while waiting (incomplete quote must not leak partial pricing).
    expect(msg.message.html).not.toContain("100.00");
    expect(msg.message.html).not.toContain("200.00");
    expect(msg.message.html).not.toContain(">Total<");
    expect(msg.message.html.toLowerCase()).not.toContain("note interne");
  });

  it("sends a complete priced offer only when every requested line has a valid dated-applicable price", () => {
    const completePrices: Price[] = [
      { id: "p-priced-eur", amount: "100.00", currency: "EUR" },
      { id: "p-priced-try", amount: "200.00", currency: "TRY" },
      { id: "p-no-price", amount: "50.00", currency: "EUR" },
    ];
    const msg = quoteMessage(jobFor(clients[0].email, "reply", threeLineCart), completePrices);
    expect(msg.result).toBe("priced");
    expect(msg.message.to).toEqual([clients[0].email]);
    // totals are per currency, no mixing into one number
    expect(msg.message.html).toContain("EUR");
    expect(msg.message.html).toContain("TRY");
    expect(msg.message.html).toContain("100"); // 100.00 EUR
    expect(msg.message.html).toContain("200"); // 200.00 TRY
    expect(msg.message.html).toContain("50");  // 50.00 EUR
    // no internal/admin fields
    expect(msg.message.html.toLowerCase()).not.toContain("note interne");
    expect(msg.message.html).not.toContain("admin@");
    expect(msg.message.html).not.toContain(clients[1].email);
  });

  it("keeps currency totals separated (no mixed-currency total)", () => {
    const prices: Price[] = [
      { id: "p-priced-eur", code: "X", name: "X", quantity: 1 } as any, // guard: invalid shape ignored
      { id: "p-priced-eur", amount: "10.00", currency: "EUR" },
      { id: "p-priced-try", amount: "20.00", currency: "TRY" },
      { id: "p-no-price", amount: "5.00", currency: "USD" },
    ];
    const msg = quoteMessage(jobFor(clients[0].email, "reply", threeLineCart), prices);
    expect(msg.result).toBe("priced");
    // three currency totals present separately
    expect((msg.message.html.match(/Total/g) ?? []).length).toBe(3);
    expect(msg.message.html).toContain("EUR");
    expect(msg.message.html).toContain("TRY");
    expect(msg.message.html).toContain("USD");
  });

  it("revised quote generates a new message body but never exposes other client data", () => {
    const revisedItems: Job["items"] = [
      { id: "p-priced-eur", code: "NSN-100", name: "Pompe hydraulique", quantity: 3 }, // revised qty
      { id: "p-priced-try", code: "NSN-200", name: "Joint étanche", quantity: 5 },
      { id: "p-no-price", code: "NSN-300", name: "Capteur pression", quantity: 1 },
    ];
    const prices: Price[] = [
      { id: "p-priced-eur", amount: "110.00", currency: "EUR" }, // revised price
      { id: "p-priced-try", amount: "200.00", currency: "TRY" },
      { id: "p-no-price", amount: "50.00", currency: "EUR" },
    ];
    const msg = quoteMessage({ ...jobFor(clients[1].email, "reply", revisedItems), id: "22222222-2222-4222-8222-222222222222" }, prices);
    expect(msg.result).toBe("priced");
    expect(msg.message.to).toEqual([clients[1].email]);
    expect(msg.message.html).not.toContain(clients[0].email);
    expect(msg.message.html).toContain("110");
    expect(msg.message.subject).toContain("DEV-2026-222222");
  });

  it("rejects invalid/zero prices so an incomplete-priced cart cannot be sent as priced", () => {
    const badPrices: Price[] = [
      { id: "p-priced-eur", amount: "0.00", currency: "EUR" },
      { id: "p-priced-try", amount: "-1.00", currency: "TRY" },
      { id: "p-no-price", amount: "abc", currency: "EUR" },
    ];
    const msg = quoteMessage(jobFor(clients[0].email, "reply", threeLineCart), badPrices);
    expect(msg.result).toBe("waiting");
    expect(msg.message.html).not.toContain("abc");
  });

  it("bounds quote reply delay to configured safe min/max", () => {
    expect(quoteReplyDelayBounds({ "commercial.quoteDelayMinMinutes": "5", "commercial.quoteDelayMaxMinutes": "10" }))
      .toEqual({ minSeconds: 300, maxSeconds: 600 });
    expect(quoteReplyDelayBounds({ "commercial.quoteDelayMinMinutes": "1", "commercial.quoteDelayMaxMinutes": "30" }))
      .toEqual({ minSeconds: 60, maxSeconds: 1800 });
    // invalid values fall back to defaults
    expect(quoteReplyDelayBounds({ "commercial.quoteDelayMinMinutes": "0", "commercial.quoteDelayMaxMinutes": "999" }))
      .toEqual({ minSeconds: 300, maxSeconds: 600 });
  });
});
