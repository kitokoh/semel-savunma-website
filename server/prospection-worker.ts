import { draftDueFollowUps, sendDueApproved } from "./prospection";

/**
 * Worker planifié du module de prospection.
 *
 * Toutes les 5 minutes :
 *  1. prépare les relances dues (contacts déjà joints, sans réponse, délai
 *     écoulé) en brouillons à valider par l'opérateur — jamais envoyées
 *     directement ;
 *  2. envoie les contacts validés dont la date planifiée est échue, en
 *     respectant les garde-fous de qualification (client, en cours de
 *     conversion, désinscrit, déjà contacté récemment).
 *
 * Désactivé par défaut hors production ; activable avec
 * PROSPECTION_WORKER=1. Un envoi réel nécessite le pont de messagerie ou
 * Resend configuré.
 */
const CADENCE_MS = 5 * 60_000;
let started = false;
let running = false;

export function prospectionWorkerEnabled(): boolean {
  if (process.env.PROSPECTION_WORKER === "0") return false;
  if (process.env.PROSPECTION_WORKER === "1") return true;
  return process.env.NODE_ENV === "production";
}

export async function runProspectionWorker(now = new Date()) {
  if (running) return { skipped: true as const };
  running = true;
  try {
    const followUps = await draftDueFollowUps({ limit: 20 });
    const sends = await sendDueApproved({ limit: 20 });
    return { skipped: false as const, at: now.toISOString(), followUps, sends };
  } catch {
    // Une erreur de base ou de réseau ne doit pas tuer le worker : on réessaie
    // au prochain tick.
    return { skipped: false as const, at: now.toISOString(), error: true as const };
  } finally {
    running = false;
  }
}

export function startProspectionWorker() {
  if (started || !prospectionWorkerEnabled()) return;
  started = true;
  const timer = setInterval(() => void runProspectionWorker(), CADENCE_MS);
  timer.unref();
  void runProspectionWorker();
}
