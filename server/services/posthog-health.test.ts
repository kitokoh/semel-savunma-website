import { describe, expect, test, vi } from "vitest";
import {
  isPosthogProjectKey, makePosthogHeartbeat, posthogHealthMayRun, sendPosthogHeartbeat,
  type PosthogHeartbeatDependencies, type PulseSettings,
} from "./posthog-health";

const settings = { region: "eu", projectKey: "phc_fixture_write_token" } as const;

describe("technical PostHog egress", () => {
  test("gates by production and the exact opt-in; rejects arbitrary values and personal keys", () => {
    expect(posthogHealthMayRun({})).toBe(false);
    expect(posthogHealthMayRun({ NODE_ENV: "production" })).toBe(false);
    expect(posthogHealthMayRun({ NODE_ENV: "production", SEMEL_POSTHOG_HEALTH_ALLOWED: "1" })).toBe(false);
    expect(posthogHealthMayRun({ NODE_ENV: "development", SEMEL_POSTHOG_HEALTH_ALLOWED: "true" })).toBe(false);
    expect(posthogHealthMayRun({ NODE_ENV: "production", SEMEL_POSTHOG_HEALTH_ALLOWED: "true" })).toBe(true);
    expect(isPosthogProjectKey("phx_personal_api_key")).toBe(false);
    expect(isPosthogProjectKey("phc_a\r\nCookie: secret")).toBe(false);
    expect(isPosthogProjectKey("phc_"+"a".repeat(121))).toBe(false);
  });

  test.each(["eu", "us"] as const)("sends only a personless and GeoIP-disabled literal to the %s fixed URL", async region => {
    const providerBody = { cancel: vi.fn().mockResolvedValue(undefined) };
    const fetcher = vi.fn().mockResolvedValue({ ok: true, body: providerBody });
    const withExtraProperties = { ...settings, region, event: "unexpected", distinct_id: "person-123",
      ip: "192.0.2.15", page: "/private-path", url: "https://example.test/private",
      cookie: "not-sent", userAgent: "actual-device", email: "office@example.test", title: "private-fixture" };
    await expect(sendPosthogHeartbeat(withExtraProperties, fetcher)).resolves.toBe("http_accepted");
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(`https://${region}.i.posthog.com/i/v0/e/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "semel-technical-health" },
      credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", timeoutMs: 3_000,
      body: JSON.stringify({
        api_key: settings.projectKey,
        event: "semel_web_technical_heartbeat",
        distinct_id: "semel-web-technical-heartbeat",
        properties: { "$process_person_profile": false, "$geoip_disable": true },
      }),
    });
    expect(providerBody.cancel).toHaveBeenCalledOnce();
  });

  test("never forwards when host, input, or ingestion token does not pass validation", async () => {
    const fetcher = vi.fn();
    await expect(sendPosthogHeartbeat({ ...settings, region: "https://evil.example" } as unknown as PulseSettings, fetcher)).resolves.toBe("cancelled");
    await expect(sendPosthogHeartbeat({ ...settings, projectKey: "phx_a_personal_key" }, fetcher)).resolves.toBe("cancelled");
    expect(fetcher).not.toHaveBeenCalled();
  });

  test.each([401, 402, 429, 503])("provider HTTP %s never triggers a retry or exposes its body", async status => {
    const fetcher = vi.fn().mockResolvedValue(new Response("private provider error", { status }));
    await expect(sendPosthogHeartbeat(settings, fetcher)).resolves.toBe("not_confirmed");
    expect(fetcher).toHaveBeenCalledOnce();
  });

  test("timeout/redirect/error is unconfirmed and never retried", async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error("unsafe raw network details"));
    await expect(sendPosthogHeartbeat(settings, fetcher)).resolves.toBe("not_confirmed");
    expect(fetcher).toHaveBeenCalledOnce();
  });
});

function dependencies() {
  return {
    permitted: vi.fn(() => true),
    readEnabled: vi.fn(async (): Promise<PulseSettings | undefined> => settings),
    claim: vi.fn(async (): Promise<string | undefined> => "499200"),
    finish: vi.fn(async () => {}),
    send: vi.fn(async () => "http_accepted" as const),
  } satisfies PosthogHeartbeatDependencies;
}

describe("technical PostHog scheduler", () => {
  test("runtime disabled means no DB reads, claims or egress", async () => {
    const deps = dependencies();
    deps.permitted.mockReturnValue(false);
    await makePosthogHeartbeat(deps)();
    expect(deps.readEnabled).not.toHaveBeenCalled();
    expect(deps.claim).not.toHaveBeenCalled();
    expect(deps.send).not.toHaveBeenCalled();
  });

  test("disabled config does not consume quota; unavailable/depleted budget cannot send", async () => {
    const deps = dependencies();
    deps.readEnabled.mockResolvedValueOnce(undefined);
    const run = makePosthogHeartbeat(deps);
    await run();
    expect(deps.claim).not.toHaveBeenCalled();
    deps.claim.mockResolvedValueOnce(undefined);
    await run();
    expect(deps.send).not.toHaveBeenCalled();
    deps.claim.mockRejectedValueOnce(new Error("DB down"));
    await expect(run()).resolves.toBeUndefined();
    expect(deps.send).not.toHaveBeenCalled();
  });

  test.each(["config removed", "region rotated", "key rotated", "runtime gate off"])("after a claim, cancellation for %s", async change => {
    const deps = dependencies();
    deps.readEnabled.mockResolvedValueOnce(settings);
    if (change === "config removed") deps.readEnabled.mockResolvedValueOnce(undefined);
    if (change === "region rotated") deps.readEnabled.mockResolvedValueOnce({ ...settings, region: "us" });
    if (change === "key rotated") deps.readEnabled.mockResolvedValueOnce({ ...settings, projectKey: "phc_another_fixture_key" });
    if (change === "runtime gate off") deps.permitted.mockReturnValueOnce(true).mockReturnValueOnce(false);
    await makePosthogHeartbeat(deps)();
    expect(deps.send).not.toHaveBeenCalled();
    expect(deps.finish).toHaveBeenCalledExactlyOnceWith("499200", "cancelled");
  });

  test("replicas and config changes share one storage budget; overlapping ticks on one instance do not duplicate it", async () => {
    const deps = dependencies();
    let used = false;
    deps.claim.mockImplementation(async () => {
      if (used) return undefined;
      used = true;
      return "499200";
    });
    const a = makePosthogHeartbeat(deps);
    const b = makePosthogHeartbeat(deps);
    await Promise.all([a(), a(), b(), b()]);
    await a();
    expect(deps.send).toHaveBeenCalledExactlyOnceWith(settings);
    expect(deps.finish).toHaveBeenCalledExactlyOnceWith("499200", "http_accepted");
  });
});
