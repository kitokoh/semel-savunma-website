import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { db, schema } from "../_core/db";
import {
  createProductPrice, getActivePriceForCode, getPublicPricesByProductIds,
  listProductPriceHistory, priceCandidates, ProductPriceOverlapError, ProductPriceReferenceError,
} from "../db";

it.skipIf(process.env.SEMEL_AU_TEST !== "1")(
  "PostgreSQL #186: explicit choice for a shared NSN, inclusive dates, concurrent operators and privacy",
  async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect([url.hostname, url.pathname, process.env.VDS_MAIL_ENABLED, process.env.NODE_ENV]).toEqual([
      "127.0.0.1", "/semel_docs_test", "false", "test",
    ]);
    const key = randomUUID().slice(0, 8);
    const [admin, second] = await db.insert(schema.users).values(
      ["a", "b"].map(prefix => ({ email: prefix + key + "@example.invalid", role: "admin" as const })),
    ).returning();
    const nsn = "9999-99-999-9087";
    const compact = nsn.replaceAll("-", "");
    const [first, other, foreign] = await db.insert(schema.products).values(
      ["A", "B", "C"].map(suffix => ({
        code: "PR-" + key + "-" + suffix, nsn: suffix === "C" ? null : nsn,
        category: "test", platform: "fixture", nameFr: "Essai", nameTr: "Deneme", nameAr: "اختبار",
      })),
    ).returning();
    const input = { productCode: compact, currency: "EUR", amount: "43.20", createdBy: admin.id,
      validFrom: "2030-03-01", validUntil: "2030-03-31", minQty: 7, sampleAmount: "5.10" };
    expect((await priceCandidates(nsn.replaceAll("-", " "))).map(p => p.id)).toEqual([first.id, other.id]);
    await expect(createProductPrice(input)).rejects.toBeInstanceOf(ProductPriceReferenceError);
    await expect(getActivePriceForCode(nsn, input.validFrom)).rejects.toBeInstanceOf(ProductPriceReferenceError);
    expect(await createProductPrice({ ...input, productId: foreign.id })).toBeNull();
    expect(await listProductPriceHistory(compact)).toHaveLength(0);
    const chosen = { ...input, productId: other.id };
    const writes = await Promise.allSettled([
      createProductPrice(chosen),
      createProductPrice({ ...chosen, createdBy: second.id, productCode: other.code }),
    ]);
    expect(writes.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(writes.find(r => r.status === "rejected")?.reason).toBeInstanceOf(ProductPriceOverlapError);
    expect(await listProductPriceHistory(compact)).toMatchObject([{
      productId: other.id, code: other.code, minQty: 7, sampleAmount: "5.10", publicVisible: false,
    }]);
    expect(await getActivePriceForCode(first.code, input.validFrom)).toBeNull();
    expect(await getActivePriceForCode(other.code, input.validFrom)).toMatchObject({ amount: "43.20" });
    expect((await getPublicPricesByProductIds([first.id, other.id], input.validFrom)).size).toBe(0);
    await expect(createProductPrice({ ...chosen, validFrom: "2030-03-31", validUntil: null }))
      .rejects.toBeInstanceOf(ProductPriceOverlapError);
    await expect(createProductPrice({ ...chosen, validFrom: "2030-04-01", validUntil: null }))
      .resolves.toMatchObject({ productCode: other.code });
    await expect(createProductPrice({ ...chosen, currency: "USD", publicVisible: true }))
      .resolves.toMatchObject({ currency: "USD" });
    expect((await getPublicPricesByProductIds([other.id], input.validFrom)).get(other.id)?.currency).toBe("USD");
  },
);

