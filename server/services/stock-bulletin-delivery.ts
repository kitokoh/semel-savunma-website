import { bulletinDraft, type BulletinLocale, type BulletinOptIn, type BulletinScope, type BulletinSnapshot } from "@shared/stock-bulletin";
import { buildBulletinSnapshot, bulletinDeliveryState, finishBulletinRun } from "../stock-bulletin-storage";
import { bulletinOrigin, sendBulletinTo } from "./stock-bulletin-send";

/** An operator can stop outstanding messages. A message already submitted cannot be recalled. */
export async function deliverBulletin(input: {
  runId: string;
  recipients: BulletinOptIn[];
  snapshot: BulletinSnapshot;
  scope: BulletinScope;
  locale: BulletinLocale;
  subject?: string;
  intro?: string;
}) {
  const snapshots = new Map([[input.locale, input.snapshot]]);
  let sent = 0;
  let failed = 0;
  let cancelled = false;
  try {
    for (const recipient of input.recipients) {
      const locale = recipient.locale;
      let snapshot = snapshots.get(locale);
      if (!snapshot) {
        const translated = await buildBulletinSnapshot(input.scope, bulletinOrigin(), locale, new Date(input.snapshot.generatedAt));
        const byCode = new Map(translated.rows.map(row => [row.code, row]));
        // Never replace frozen quantities with values read after the run started.
        snapshot = { ...input.snapshot, rows: input.snapshot.rows.map(row => {
          const local = byCode.get(row.code);
          return local ? { ...row, name: local.name, url: local.url } : row;
        }) };
        snapshots.set(locale, snapshot);
      }
      const state = await bulletinDeliveryState(input.runId, recipient.email, input.scope.campaignId);
      if (state === "stopped") {
        cancelled = true;
        break;
      }
      if (state !== "allowed") continue;
      const draft = bulletinDraft(locale, snapshot, input.scope);
      try {
        const outcome = await sendBulletinTo({
          to: recipient.email, locale, snapshot, scope: input.scope,
          subject: input.subject ?? draft.subject,
          body: input.intro ? input.intro + "\n\n" + draft.body : draft.body,
        });
        if (outcome.sent) sent++;
        else failed++;
      } catch {
        failed++;
      }
    }
    await finishBulletinRun(input.runId, sent, failed, cancelled ? "cancelled" : null);
    return { sent, failed };
  } catch (error) {
    await finishBulletinRun(input.runId, sent, failed, "interrupted").catch(() => {});
    throw error;
  }
}
