import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";

// La recherche et le classeur doivent tous deux garder la référence littérale.
const captured: unknown[] = [];

vi.mock("../_core/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        innerJoin: () => ({
          where: (condition: unknown) => ({
            orderBy: () => ({
              limit: () => {
                captured.push(condition);
                return Promise.resolve([]);
              },
            }),
          }),
        }),
      }),
    }),
  },
  atomic: vi.fn(),
  isUniqueViolation: () => false,
}));

describe("internal price history search", () => {
  it.each([["50%", "%50\\%%"], ["P_1", "%P\\_1%"], ["A\\B", "%A\\\\B%"]])(
    "filters the price list and workbook literally for %s", async (input, expected) => {
      const { listProductPriceHistory } = await import("../db");
      await listProductPriceHistory(input);
      const params = new PgDialect().sqlToQuery(captured.at(-1) as never).params;
      expect(params).toEqual(Array(5).fill(expected));
    });
});
