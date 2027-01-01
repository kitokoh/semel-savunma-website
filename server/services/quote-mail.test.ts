import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "../_core/db";
import { deliverNextQuote, quoteMessage, quoteReplyDelayBounds } from "./quote-mail";
import type { RequestedPart } from "../../drizzle/schema";
import { submitLocal } from "./vds-mail";

vi.mock("./trade-profile", () => ({ readTradeCompany: async () => undefined }));
const items: RequestedPart[] = [
  { id: "11111111-1111-4111-8111-111111111111", code: "NSN-1", name: "First part", quantity: 2 },
  { id: "22222222-2222-4222-8222-222222222222", code: "NSN-2", name: "Second part", quantity: 1 },
];
const job = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", email: "buyer@example.test", locale: "en", year: 2026,
  items, stage: "reply" as const, attempts: 1, handled: false,
};

afterEach(() => vi.restoreAllMocks());

describe("quote follow-up pricing gate", () => {
  it("holds every line below the threshold unless a sample amount is configured", () => {
    const first = { id: items[0]!.id, amount: "12.50", currency: "EUR", minimum: 3 };
    const second = { id: items[1]!.id, amount: "8.00", currency: "EUR" };
    for (const sample of [null, "", "0.00", "-2.00"]) {
      const pending = quoteMessage(job, [{ ...first, sample }, second]);
      expect(pending.result).toBe("waiting");
      expect(pending.message.html).not.toContain("EUR");
    }
    const priced = quoteMessage(job, [{ ...first, sample: "21.50" }, second]);
    expect(priced.message.html).toContain("51.00 EUR");
    expect(priced.message.html).not.toContain("12.50 EUR");
    const threshold = quoteMessage(job, [{ ...first, minimum: 2, sample: "21.50" }, second]);
    expect(threshold.message.html).toContain("33.00 EUR");
  });

  it("uses the configured bounded delay with a five-to-ten minute default", () => {
    expect(quoteReplyDelayBounds({})).toEqual({ minSeconds: 300, maxSeconds: 600 });
    expect(quoteReplyDelayBounds({
      "commercial.quoteDelayMinMinutes": "3",
      "commercial.quoteDelayMaxMinutes": "8",
    })).toEqual({ minSeconds: 180, maxSeconds: 480 });
    expect(quoteReplyDelayBounds({
      "commercial.quoteDelayMinMinutes": "29",
      "commercial.quoteDelayMaxMinutes": "2",
    })).toEqual({ minSeconds: 1740, maxSeconds: 1740 });
  });

  it("keeps the follow-up queued and does not email the customer if any line lacks a valid price", async () => {
    const execute = vi.spyOn(db, "execute");
    execute
      .mockResolvedValueOnce({ rows: [job] } as never)
      .mockResolvedValueOnce({ rows: [{ id: items[0]!.id, amount: "12.50", currency: "EUR" }] } as never)
      .mockResolvedValueOnce({ rows: [] } as never);
    const deliver = vi.fn().mockResolvedValue(undefined) as unknown as typeof submitLocal;

    await expect(deliverNextQuote(job.id, deliver)).resolves.toBe(true);

    expect(deliver).not.toHaveBeenCalled();
    expect(execute).toHaveBeenCalledTimes(3);
  });

  it("sends the line-by-line follow-up once every requested line has a valid price", async () => {
    const execute = vi.spyOn(db, "execute");
    execute
      .mockResolvedValueOnce({ rows: [job] } as never)
      .mockResolvedValueOnce({ rows: [
        { id: items[0]!.id, amount: "12.50", currency: "EUR" },
        { id: items[1]!.id, amount: "8.00", currency: "EUR" },
      ] } as never)
      .mockResolvedValueOnce({ rows: [{quote_id:job.id}] } as never)
      .mockResolvedValueOnce({ rows: [] } as never);
    const deliver = vi.fn().mockResolvedValue(undefined) as unknown as typeof submitLocal;

    await expect(deliverNextQuote(job.id, deliver)).resolves.toBe(true);

    expect(deliver).toHaveBeenCalledOnce();
    const message = (deliver as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(message.html).toContain("25.00 EUR");
    expect(message.html).toContain("8.00 EUR");
    expect(message.pdfFilename).toMatch(/^PF-DEV-.*-R1\.pdf$/);
    expect(Buffer.from(message.pdf, "base64").subarray(0,5).toString()).toBe("%PDF-");
  });
});
