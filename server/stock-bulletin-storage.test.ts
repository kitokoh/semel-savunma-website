import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { db } from "./_core/db";
import { products } from "../drizzle/schema";
import {
  buildBulletinSnapshot, bulletinDeliveryState, cancelBulletinRun, finishBulletinRun,
  listBulletinRecipients, listBulletinRuns, recordBulletinRun, saveBulletinOptIn, unsubscribeBulletin,
} from "./stock-bulletin-storage";

it.skipIf(process.env.SEMEL_TRADE_TEST !== "1")("PostgreSQL: bulletin filters, live consent, duplicate worker and concurrent cancellation", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  expect(url.hostname).toBe("127.0.0.1");
  expect(url.pathname).toBe("/semel_docs_test");
  expect(process.env.VDS_MAIL_ENABLED).toBe("false");
  const code = randomUUID().slice(0, 8);
  const email = code + "@example.invalid";
  const category = "demo-" + code;
  await db.insert(products).values({
    code, category, platform: "test", nameFr: "Filtre", nameEn: "Filter", nameUk: "Фільтр",
    nameTr: "Filtre", nameAr: "مرشح", stockCode: "stock-" + code, active: true,
  });
  const scope = { categories: [category, "unused"], references: ["stock-" + code, "missing"], showQuantities: true };
  const snapshot = await buildBulletinSnapshot(scope, "https://example.invalid", "uk");
  expect(snapshot.rows).toEqual([expect.objectContaining({ code, name: "Фільтр", quantity: 0 })]);
  const subscriber = { email, locale: "uk" as const, consentSource: "form", excluded: false };
  await saveBulletinOptIn(subscriber);
  await saveBulletinOptIn({ ...subscriber, email: email.toUpperCase() });
  expect((await listBulletinRecipients()).filter(row => row.email === email)).toHaveLength(1);
  const run = { slotKey: code, generatedAt: new Date(), subject: "Test", body: "Test", audience: 2,
    sent: 0, failed: 0, trigger: "scheduled" as const, status: "sending" as const };
  const attempts = await Promise.all([recordBulletinRun(run), recordBulletinRun(run)]);
  expect(attempts.filter(Boolean)).toHaveLength(1);
  const id = attempts.find(Boolean)!.id;
  expect(await bulletinDeliveryState(id, email)).toBe("allowed");
  await unsubscribeBulletin(email);
  expect(await bulletinDeliveryState(id, email)).toBe("withdrawn");
  expect(await cancelBulletinRun(id)).toBe(true);
  expect(await bulletinDeliveryState(id, email)).toBe("stopped");
  await finishBulletinRun(id, 1, 0, null);
  const partial = await recordBulletinRun({ ...run, slotKey: code + "-partial" });
  await finishBulletinRun(partial!.id, 1, 1, null);
  expect(await cancelBulletinRun(partial!.id)).toBe(false);
  const history = await listBulletinRuns();
  expect(history.find(row => row.id === id)).toMatchObject({ status: "cancelled", sent: 1 });
  expect(history.find(row => row.id === partial!.id)).toMatchObject({ status: "partial", sent: 1, failed: 1 });
});
