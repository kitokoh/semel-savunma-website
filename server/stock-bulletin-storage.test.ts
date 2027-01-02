import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { db } from "./_core/db";
import { inventoryBalances, products, prospectCampaigns, prospectContacts, prospectSuppressions, users } from "../drizzle/schema";
import {
  buildBulletinSnapshot, bulletinDeliveryState, cancelBulletinRun, finishBulletinRun,
  listBulletinRecipients, listBulletinRuns, recordBulletinRun, saveBulletinOptIn, saveBulletinSchedule, unsubscribeBulletin,
} from "./stock-bulletin-storage";

it.skipIf(process.env.SEMEL_TRADE_TEST !== "1")("PostgreSQL: bulletin filters, live consent, duplicate worker and concurrent cancellation", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  expect(url.hostname).toBe("127.0.0.1");
  expect(url.pathname).toBe("/semel_docs_test");
  expect(process.env.VDS_MAIL_ENABLED).toBe("false");
  const code = randomUUID().slice(0, 8);
  const email = code + "@example.invalid";
  const category = "demo-" + code;
  const [item] = await db.insert(products).values({
    code, category, platform: "test", nameFr: "Filtre", nameEn: "Filter", nameUk: "Фільтр",
    nameTr: "Filtre", nameAr: "مرشح", stockCode: "stock-" + code, active: true,
  }).returning({ id: products.id });
  const scope = { categories: [category, "unused"], references: ["stock-" + code, "missing"], showQuantities: true };
  const read = () => buildBulletinSnapshot(scope, "https://example.invalid", "uk");
  expect((await read()).rows).toEqual([]);
  // No balance row represents zero. The inventory constraint only allows positive quantities.
  await db.insert(inventoryBalances).values([
    {stockKey: randomUUID(),productId:item.id,lotCode:"A",quantity:4},
    {stockKey: randomUUID(),productId:item.id,lotCode:"B",quantity:5},
  ]);
  const snapshot = await buildBulletinSnapshot(scope, "https://example.invalid", "uk");
  expect(snapshot.rows).toEqual([expect.objectContaining({ code, name: "Фільтр", quantity: 9 })]);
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
  const [group]=await db.insert(prospectCampaigns).values({name:"Stock QA"}).returning();
  const [admin]=await db.insert(users).values({email:code+"-operator@example.invalid",role:"admin"}).returning();
  await db.insert(prospectContacts).values([{campaignId:group.id,email},{campaignId:group.id,email:code+"-no-consent@example.invalid"}]);
  const scheduled=await saveBulletinSchedule({schedule:{frequency:"weekly",weekday:0,hourUtc:8},
    scope:{...scope,campaignId:group.id},actorId:admin.id,enabled:false});
  expect(scheduled.scope.campaignId).toBe(group.id);
  expect((await listBulletinRecipients(group.id)).map(r=>r.email)).toEqual([email]);
  const missing=randomUUID();
  expect(await listBulletinRecipients(missing)).toEqual([]);
  expect(await bulletinDeliveryState(id,email,missing)).toBe("withdrawn");
  expect(await bulletinDeliveryState(id,email,group.id)).toBe("allowed");
  const other = code + "-blocked@example.invalid";
  await saveBulletinOptIn({ ...subscriber, email: other });
  expect(await bulletinDeliveryState(id, other)).toBe("allowed");
  await db.insert(prospectSuppressions).values({email:other.toUpperCase(),reason:"unsubscribe"});
  expect(await bulletinDeliveryState(id, other)).toBe("withdrawn");
  expect((await listBulletinRecipients()).some(r=>r.email === other)).toBe(false);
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
