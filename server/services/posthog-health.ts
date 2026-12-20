// This telemetry has no HTTP-request, session, error, catalogue or customer
// input. Keep the transport server-only and its properties a literal allowlist.
import { outboundFetch } from "../_core/fetch";

export const POSTHOG_HEALTH_EVENT = "semel_web_technical_heartbeat";
export const POSTHOG_HEALTH_CONSENT = "free-no-billing-discard-ip-v1";
const SERVICE_DISTINCT_ID = "semel-web-technical-heartbeat";
const ENDPOINTS = {
  eu: "https://eu.i.posthog.com/i/v0/e/",
  us: "https://us.i.posthog.com/i/v0/e/",
} as const;

export type PostHogHealthRegion = keyof typeof ENDPOINTS;
export type PulseResult = "http_accepted" | "not_confirmed" | "cancelled";
export type PulseSettings = {
  region: PostHogHealthRegion;
  projectKey: string;
};

export type PostHogHealthStatus = {
  permitted: boolean;
  configured: boolean;
  enabled: boolean;
  region: PostHogHealthRegion;
  revision: string | null;
  last: { at: string; result: PulseResult | "attempted" } | null;
};

export function posthogHealthMayRun(env: Record<string, string | undefined> = process.env) {
  return env.NODE_ENV === "production" && env.SEMEL_POSTHOG_HEALTH_ALLOWED === "true";
}

export function isPosthogHealthRegion(region: unknown): region is PostHogHealthRegion {
  return region === "eu" || region === "us";
}

// Only the ingestion token, never a personal API key or service-account key.
export function isPosthogProjectKey(key: unknown): key is string {
  return typeof key === "string" && /^phc_[A-Za-z0-9_-]{10,120}$/.test(key);
}

export async function sendPosthogHeartbeat(settings: PulseSettings, fetcher = outboundFetch): Promise<PulseResult> {
  if (!isPosthogHealthRegion(settings.region) || !isPosthogProjectKey(settings.projectKey)) return "cancelled";
  try {
    const response = await fetcher(ENDPOINTS[settings.region], {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "semel-technical-health" },
      body: JSON.stringify({
        api_key: settings.projectKey,
        event: POSTHOG_HEALTH_EVENT,
        distinct_id: SERVICE_DISTINCT_ID,
        properties: { "$process_person_profile": false, "$geoip_disable": true },
      }),
      timeoutMs: 3_000,
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
    // Never log or parse provider response bodies; an HTTP success means the
    // endpoint accepted the request, not that it is stored or visible.
    void response.body?.cancel().catch(() => {});
    return response.ok ? "http_accepted" : "not_confirmed";
  } catch {
    return "not_confirmed";
  }
}

export type PosthogHeartbeatDependencies = {
  permitted(): boolean;
  readEnabled(): Promise<PulseSettings | undefined>;
  claim(): Promise<string | undefined>;
  finish(slot: string, result: PulseResult): Promise<void>;
  send(settings: PulseSettings): Promise<PulseResult>;
};

export function makePosthogHeartbeat(deps: PosthogHeartbeatDependencies) {
  let running = false;
  return async () => {
    if (running || !deps.permitted()) return;
    running = true;
    let claimed: string | undefined;
    let result: PulseResult = "cancelled";
    try {
      const initial = await deps.readEnabled();
      if (!initial) return;
      claimed = await deps.claim();
      if (!claimed) return;
      const current = await deps.readEnabled();
      if (!deps.permitted() || !current || current.region !== initial.region || current.projectKey !== initial.projectKey) return;
      result = await deps.send(current);
    } catch {
      // Fail closed for export and fail open for the rest of the application.
      // Never retry (including after an ambiguous HTTP response) or log details.
    } finally {
      if (claimed) await deps.finish(claimed, result).catch(() => {});
      running = false;
    }
  };
}
