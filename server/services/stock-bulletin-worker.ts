import { bulletinDraft, bulletinSlotKey, type BulletinLocale } from "@shared/stock-bulletin";
import {
  buildBulletinSnapshot,
  listBulletinRecipients,
  markBulletinScheduleRun,
  readBulletinSchedule,
  recordBulletinRun,
} from "../stock-bulletin-storage";
import { bulletinOrigin, sendBulletinTo } from "./stock-bulletin-send";

let working = false;

/**
 * Exécute le bulletin planifié s'il est dû. Ne s'exécute qu'en production avec
 * la passerelle VDS (même garde que le worker de communication). Un créneau
 * déjà enregistré n'est jamais renvoyé (clé unique `slotKey`).
 */
export async function runStockBulletinWorker(now = new Date()): Promise<{ ran: boolean; sent?: number; failed?: number }> {
  if (working) return { ran: false };
  working = true;
  try {
    const current = await readBulletinSchedule();
    if (!current || !current.enabled || !current.nextRunAt) return { ran: false };
    if (new Date(current.nextRunAt).getTime() > now.getTime()) return { ran: false };

    const slotKey = bulletinSlotKey(current.schedule, new Date(current.nextRunAt));
    if (current.lastSlotKey === slotKey) {
      await markBulletinScheduleRun({ id: current.id, slotKey, now });
      return { ran: false };
    }

    const recipients = await listBulletinRecipients();
    if (recipients.length === 0) {
      await markBulletinScheduleRun({ id: current.id, slotKey, now, error: "BULLETIN_NO_RECIPIENTS" });
      return { ran: false };
    }

    const snapshot = await buildBulletinSnapshot(current.scope, bulletinOrigin(), "fr", now);
    const draft = bulletinDraft("fr", snapshot, current.scope);
    const run = await recordBulletinRun({
      slotKey,
      generatedAt: new Date(snapshot.generatedAt),
      subject: draft.subject,
      body: draft.body,
      audience: recipients.length,
      sent: 0,
      failed: 0,
      trigger: "scheduled",
      status: "sent",
    });
    if (!run) {
      // Un autre processus a déjà pris ce créneau : ne pas renvoyer.
      await markBulletinScheduleRun({ id: current.id, slotKey, now });
      return { ran: false };
    }

    let sent = 0;
    let failed = 0;
    for (const recipient of recipients) {
      const outcome = await sendBulletinTo({
        to: recipient.email,
        locale: recipient.locale as BulletinLocale,
        snapshot,
        scope: current.scope,
        subject: draft.subject,
        body: draft.body,
      });
      if (outcome.sent) sent++;
      else failed++;
    }
    await markBulletinScheduleRun({
      id: current.id,
      slotKey,
      now,
      error: failed > 0 ? `BULLETIN_PARTIAL:${failed}` : null,
    });
    return { ran: true, sent, failed };
  } catch {
    return { ran: false };
  } finally {
    working = false;
  }
}
