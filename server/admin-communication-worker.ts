import { probeCommunicationTransports } from "./admin-communication-probes";
import { claimCommunicationProbe, communicationSchedulerEnabled, finishCommunicationProbe } from "./admin-communication-storage";
import { runStockBulletinWorker } from "./services/stock-bulletin-worker";
import { runScheduledGreetings } from "./services/greetings-dispatch";

const cadence = 60_000;
let started = false;
let working = false;

export function canRunCommunicationScheduler() {
  return process.env.NODE_ENV === "production" && Boolean(process.env.SEMEL_MAIL_BRIDGE);
}

export async function runCommunicationWorker(now = new Date()) {
  if (working) return;
  working = true;
  let id: string | undefined;
  try {
    id = await claimCommunicationProbe(now);
    if (id && await communicationSchedulerEnabled()) {
      // Only connects to no-read, no-send, bounded first-party probes.
      const results = await probeCommunicationTransports();
      await finishCommunicationProbe(id, { kind:"probeFinished", results });
      id = undefined;
    }
  } catch {
    // No retries after a claim; never record exceptions or data from mail.
  } finally {
    if (id) await finishCommunicationProbe(id,{kind:"probeFinished"}).catch(()=>{});
    working = false;
  }
  // Bulletin de stock planifié : même garde production + passerelle VDS.
  if (canRunCommunicationScheduler()) await runStockBulletinWorker(now).catch(() => {});
  if (canRunCommunicationScheduler()) await runScheduledGreetings(now).catch(() => {});
}

export function startCommunicationWorker() {
  if (!canRunCommunicationScheduler() || started) return;
  started = true;
  setInterval(() => void runCommunicationWorker(), cadence).unref();
}
