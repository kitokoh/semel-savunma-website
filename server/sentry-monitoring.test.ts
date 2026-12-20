import { expect, test, vi } from "vitest";
import { buildSentryEnvelope, parseSentryDsn, providerPauseMs, sendSentryEnvelope, type SentrySignal } from "./sentry-monitoring-envelope";
import { createSentryReporter } from "./sentry-monitoring";

const publicKey = "a".repeat(32);
const placeholder = `https://${publicKey}@o8.ingest.de.sentry.io/42`;
const destination = parseSentryDsn(placeholder)!;
const version = "v2026.12.25-2";
const now = new Date("2026-12-25T13:45:47.123Z");
const reportFixture = () => {
  const services = {
    runtimeAllowed: vi.fn(() => true),
    release: vi.fn(() => version),
    readConfig: vi.fn(async () => ({ enabled: true, destination, revision: "fixture-only" })),
    takePermit: vi.fn(async (_revision: string) => true),
    send: vi.fn(async (_destination: typeof destination, _envelope: string) => ({ outcome: "accepted" as const, pauseMs: 0 })),
    pause: vi.fn(async (_ms: number) => {}),
    now: vi.fn(() => now),
  };
  return { services, report: createSentryReporter(services) };
};

test("strict DSN accepts precisely fixed Sentry ingest hosts and builds its own HTTPS endpoint", () => {
  expect(destination).toEqual({ endpoint: "https://o8.ingest.de.sentry.io/api/42/envelope/", publicKey });
  expect(parseSentryDsn(placeholder.replace(".de.", ".us."))).toBeDefined();
  expect(parseSentryDsn(placeholder.replace(".de.", "."))).toBeDefined();
  for (const value of [
    placeholder.replace("https:", "http:"), placeholder.replace("ingest.de.sentry.io", "proxy.example.test"),
    placeholder.replace("ingest.de.sentry.io", "ingest.de.sentry.io.example.test"),
    placeholder.replace(".io/", ".io:443/"), placeholder.replace(".io/", ".io//"), placeholder + "/",
    placeholder + "?private=fixture", placeholder + "#fixture", placeholder + "\n",
    placeholder.replace("@", ":password@"), placeholder.replace("o8.", "other."),
    "https://localhost:5000", "https://127.0.0.1/42",
  ]) expect(parseSentryDsn(value)).toBeUndefined();
});

test("serialized packet is exact closed schema, no raw input, timestamp rounded and invalid releases dropped", () => {
  const envelope = buildSentryEnvelope("apiInternal", version, now, "b".repeat(32))!;
  const [header, item, event] = envelope.split("\n").map(line => JSON.parse(line));
  expect(header).toEqual({ event_id: "b".repeat(32), sent_at: "2026-12-25T13:45:00.000Z" });
  expect(item).toEqual({ type: "event", length: Buffer.byteLength(JSON.stringify(event)) });
  expect(event).toEqual({
    event_id: "b".repeat(32), timestamp: 1798206300, platform: "node", level: "error", logger: "semel.health",
    environment: "production", release: version, message: "SEMEL_API_INTERNAL", tags: { component: "api" }, fingerprint: ["SEMEL_API_INTERNAL"],
  });
  expect(buildSentryEnvelope({ message: "secret fixture", request: "private fixture" } as unknown as SentrySignal, version, now)).toBeUndefined();
  expect(buildSentryEnvelope("apiInternal", "https://user.example.test/token", now)).toBeUndefined();
  expect(buildSentryEnvelope("apiInternal", version + "\n", now)).toBeUndefined();
  expect(envelope).not.toContain(publicKey);
});

test("transport uses strict fetch flags, bounded timeout, no retries and no raw response inspection", async () => {
  const fetchFixture = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, {
    status: 202, headers: { "x-sentry-rate-limits": "200:error:organization" },
  }));
  expect(await sendSentryEnvelope(destination, "synthetic envelope fixture", fetchFixture)).toEqual({ outcome: "accepted", pauseMs: 200_000 });
  const [url, options] = fetchFixture.mock.calls[0]!;
  expect(url).toBe(destination.endpoint);
  expect(options).toMatchObject({ method: "POST", redirect: "error", credentials: "omit", referrerPolicy: "no-referrer", headers: {
    "content-type": "application/x-sentry-envelope", "x-sentry-auth": `Sentry sentry_version=7, sentry_key=${publicKey}`,
  } });
  expect(options?.signal).toBeInstanceOf(AbortSignal);
  fetchFixture.mockRejectedValueOnce(new Error("private fixture"));
  expect(await sendSentryEnvelope(destination, "synthetic envelope fixture", fetchFixture)).toEqual({ outcome: "unconfirmed", pauseMs: 0 });
  expect(fetchFixture).toHaveBeenCalledTimes(2);
  expect(providerPauseMs(429, new Headers({ "retry-after": "90" }), now.getTime())).toBe(90_000);
  expect(providerPauseMs(429, new Headers({ "retry-after": "999999999" }), now.getTime())).toBe(86_400_000);
  expect(providerPauseMs(200, new Headers({ "x-sentry-rate-limits": "500:transaction:project" }), now.getTime())).toBe(0);
});

test("reporting is disabled by default and untrusted input cannot reach settings or network", async () => {
  const { services, report } = reportFixture();
  services.runtimeAllowed.mockReturnValueOnce(false);
  expect(await report("apiInternal")).toBe("off");
  expect(await report("bad-field" as SentrySignal)).toBe("off");
  expect(services.readConfig).not.toHaveBeenCalled();
  expect(services.send).not.toHaveBeenCalled();
});

test("registered and armed settings still require a durable permit before a transmission", async () => {
  const { services, report } = reportFixture();
  services.readConfig.mockResolvedValueOnce({ enabled: false, destination, revision: "fixture-only" });
  expect(await report("syntheticPreview")).toBe("off");
  expect(services.takePermit).not.toHaveBeenCalled();
  services.takePermit.mockResolvedValueOnce(false);
  expect(await report("syntheticPreview")).toBe("limited");
  expect(services.send).not.toHaveBeenCalled();
  services.takePermit.mockRejectedValueOnce(new Error("fixture database failure"));
  expect(await report("syntheticPreview")).toBe("unconfirmed");
  expect(services.send).not.toHaveBeenCalled();
  expect(await report("syntheticPreview")).toBe("accepted");
  expect(services.takePermit).toHaveBeenLastCalledWith("fixture-only");
  expect(services.send).toHaveBeenCalledOnce();
  expect(services.send.mock.calls[0]?.[1]).toContain("SEMEL_SYNTHETIC_CHECK");
});

test("in-memory budget is non-queued and protects first-party routes from bursts", async () => {
  const { services, report } = reportFixture();
  const first = report("runtimeRejection");
  expect(await report("syntheticPreview")).toBe("limited");
  expect(await first).toBe("accepted");
  expect(await report("apiInternal")).toBe("limited");
  expect(services.readConfig).toHaveBeenCalledOnce();
  expect(services.send).toHaveBeenCalledOnce();
});
