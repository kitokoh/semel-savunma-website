import { env } from "./_core/env";
import {
  buildSentryEnvelope, describeSentrySignal, sendSentryEnvelope, validSentryRelease,
  type SentryAutomaticSignal, type SentrySignal,
} from "./sentry-monitoring-envelope";
import { pauseSentryFor, sentryConfig, takeSentryPermit } from "./sentry-monitoring-store";

export function sentryRelease() {
  return env.config("APP_VERSION", "");
}

export function sentryRuntimeAllowed() {
  return env.isProd && validSentryRelease(sentryRelease()) &&
    env.config("SENTRY_MONITORING_EGRESS", "off") === "on";
}

export type SentryOutcome = "off" | "limited" | "accepted" | "providerLimited" | "unconfirmed";

export function createSentryReporter({
  runtimeAllowed, release, readConfig, takePermit, send, pause, now,
}: {
  runtimeAllowed: () => boolean;
  release: () => string;
  readConfig: typeof sentryConfig;
  takePermit: typeof takeSentryPermit;
  send: typeof sendSentryEnvelope;
  pause: typeof pauseSentryFor;
  now: () => Date;
}) {
  let busy = false;
  let nextAutomatic = 0;
  return async (signal: SentrySignal): Promise<SentryOutcome> => {
    // Non-queued, at most one in flight per instance. No retries or waits in
    // request handlers, including when the database holding the permit is down.
    if (!runtimeAllowed()) return "off";
    const time = now();
    const automatic = signal !== "syntheticPreview";
    if (busy || (automatic && time.getTime() < nextAutomatic)) return "limited";
    if (automatic) nextAutomatic = time.getTime() + 60_000;
    busy = true;
    try {
      const envelope = buildSentryEnvelope(signal, release(), time);
      if (!envelope) return "off";
      const config = await readConfig();
      if (!config.enabled || !config.destination || !config.revision) return "off";
      if (!await takePermit(config.revision)) return "limited";
      const result = await send(config.destination, envelope);
      if (result.pauseMs > 0) await pause(result.pauseMs);
      return result.outcome;
    } catch {
      return "unconfirmed";
    } finally {
      busy = false;
    }
  };
}

const report = createSentryReporter({
  runtimeAllowed: sentryRuntimeAllowed, release: sentryRelease, readConfig: sentryConfig,
  takePermit: takeSentryPermit, send: sendSentryEnvelope, pause: pauseSentryFor, now: () => new Date(),
});

// Use at deliberately chosen first-party error boundaries. No raw error or
// request can be passed. Reporting can never delay or replace the response.
export function enqueueSentrySignal(signal: SentryAutomaticSignal): void {
  void report(signal).catch(() => {});
}

export function previewSentrySignal() {
  return { signal: describeSentrySignal("syntheticPreview", sentryRelease()), transmitted: false as const };
}

export function sendSentrySynthetic() {
  return report("syntheticPreview");
}
