import { randomUUID } from "node:crypto";

const destinationPattern = /^https:\/\/([0-9a-f]{32})@(o(?:0|[1-9][0-9]{0,21})\.ingest(?:\.(?:de|us))?\.sentry\.io)\/([1-9][0-9]{0,21})$/;
const releasePattern = /^v[0-9]{4}\.[0-9]{1,2}\.[0-9]{1,2}-[0-9]{1,6}$/;
const codes = {
  apiInternal: ["SEMEL_API_INTERNAL", "api", "error"],
  runtimeRejection: ["SEMEL_RUNTIME_REJECTION", "runtime", "error"],
  syntheticPreview: ["SEMEL_SYNTHETIC_CHECK", "monitoring", "info"],
} as const;

export type SentrySignal = keyof typeof codes;
export type SentryAutomaticSignal = Exclude<SentrySignal, "syntheticPreview">;
export type SentryDestination = Readonly<{ endpoint: string; publicKey: string }>;

export function parseSentryDsn(dsn: string): SentryDestination | undefined {
  // Do not trust URL parser normalizations, credentials, ports, redirects or a
  // suffix match. The only host/path bytes sent are reconstructed from matches.
  if (dsn.length > 200 || /[^\x21-\x7e]/.test(dsn)) return;
  const match = destinationPattern.exec(dsn);
  if (!match) return;
  return { endpoint: `https://${match[2]}/api/${match[3]}/envelope/`, publicKey: match[1] };
}

export function validSentryRelease(release: string): boolean {
  return !/\s/.test(release) && releasePattern.test(release);
}

export function describeSentrySignal(signal: SentrySignal, release: string) {
  if (!Object.prototype.hasOwnProperty.call(codes, signal)) return;
  const [code, component, level] = codes[signal];
  // Never accept an Error, context, request, logs, or arbitrary tags.
  return { code, component, level, environment: "production" as const, release: validSentryRelease(release) ? release : null };
}

export function buildSentryEnvelope(signal: SentrySignal, release: string, now: Date, eventId = randomUUID().replaceAll("-", "")) {
  const description = describeSentrySignal(signal, release);
  if (!description?.release || !/^[a-f0-9]{32}$/.test(eventId)) return;
  const { code, component, level, environment } = description;
  const timestamp = Math.floor(now.getTime() / 60_000) * 60;
  if (!Number.isFinite(timestamp)) return;
  const event = JSON.stringify({
    event_id: eventId,
    timestamp,
    platform: "node",
    level,
    logger: "semel.health",
    environment,
    release: description.release,
    message: code,
    tags: { component },
    fingerprint: [code],
  });
  return [
    JSON.stringify({ event_id: eventId, sent_at: new Date(timestamp * 1000).toISOString() }),
    JSON.stringify({ type: "event", length: Buffer.byteLength(event, "utf8") }),
    event,
  ].join("\n");
}

const timeoutMs = 2_500;
const maxPauseMs = 24 * 60 * 60_000;

export function providerPauseMs(status: number, headers: Headers, now: number): number {
  const raw = headers.get("x-sentry-rate-limits") ?? "";
  let duration = 0;
  for (const item of raw.slice(0, 512).split(",")) {
    const [seconds, categories = ""] = item.trim().split(":");
    if ((!categories || categories.split(";").includes("error")) && /^\d+(?:\.\d+)?$/.test(seconds)) {
      duration = Math.max(duration, Math.ceil(Number(seconds) * 1000));
    }
  }
  if (status === 429 && !duration) {
    const retry = (headers.get("retry-after") ?? "").slice(0, 100).trim();
    duration = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - now;
    if (!Number.isFinite(duration) || duration <= 0) duration = 60_000;
  }
  return Math.min(duration, maxPauseMs);
}

export async function sendSentryEnvelope(
  destination: SentryDestination, envelope: string, fetcher: typeof fetch = fetch,
) {
  // The opaque ingest key is for this provider only and never in the event.
  try {
    const response = await fetcher(destination.endpoint, {
      method: "POST",
      body: envelope,
      headers: {
        "content-type": "application/x-sentry-envelope",
        "x-sentry-auth": `Sentry sentry_version=7, sentry_key=${destination.publicKey}`,
      },
      credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.body) void response.body.cancel().catch(() => {});
    return {
      outcome: response.ok ? "accepted" as const : response.status === 429 ? "providerLimited" as const : "unconfirmed" as const,
      pauseMs: providerPauseMs(response.status, response.headers, Date.now()),
    };
  } catch {
    // A network failure or timeout is ambiguous. No automatic retry.
    return { outcome: "unconfirmed" as const, pauseMs: 0 };
  }
}
