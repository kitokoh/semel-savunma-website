import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { sentryMonitoringRouter } from "./sentry-monitoring-router";
import { previewSentrySignal, sendSentrySynthetic, sentryRuntimeAllowed } from "./sentry-monitoring";
import { saveSentryDsn, sentryConfig, setSentryEnabled } from "./sentry-monitoring-store";

vi.mock("./sentry-monitoring", () => ({
  sentryRuntimeAllowed: vi.fn(), previewSentrySignal: vi.fn(), sendSentrySynthetic: vi.fn(),
}));
vi.mock("./sentry-monitoring-store", () => ({
  saveSentryDsn: vi.fn(), sentryConfig: vi.fn(), sentryDailyCap: 30, setSentryEnabled: vi.fn(),
}));

const ownerId = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const caller = (user: null | { id: string; role: string }) => sentryMonitoringRouter.createCaller({ user } as AppContext);
const owner = () => caller({ id: ownerId, role: "admin" });
const dsnFixture = `https://${"d".repeat(32)}@o416.ingest.us.sentry.io/100`;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPER_ADMIN_ID", ownerId);
  vi.mocked(sentryRuntimeAllowed).mockReturnValue(false);
});
afterEach(() => vi.unstubAllEnvs());

test("entry point enforces admin and super-admin roles without reading or exposing stored data", async () => {
  await expect(caller(null).status()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(caller({ id: ownerId, role: "user" }).status()).rejects.toMatchObject({ code: "FORBIDDEN" });
  const ordinary = caller({ id: "ordinary-admin", role: "admin" });
  expect(await ordinary.status()).toEqual({ configured: false, enabled: false, armed: false, canManage: false, runtimeAllowed: false, dailyCap: 30 });
  await expect(ordinary.preview()).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(ordinary.configure({ dsn: dsnFixture })).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(ordinary.clear({ confirmed: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(ordinary.test({ confirmed: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(sentryConfig).not.toHaveBeenCalled();
  expect(saveSentryDsn).not.toHaveBeenCalled();
  expect(sendSentrySynthetic).not.toHaveBeenCalled();
});

test("configure is write-only and durable opt-in needs distinct permission and server approval", async () => {
  await expect(owner().configure({ dsn: "https://elsewhere.example.test" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(saveSentryDsn).not.toHaveBeenCalled();
  expect(await owner().configure({ dsn: dsnFixture })).toEqual({ configured: true, enabled: false });
  expect(saveSentryDsn).toHaveBeenCalledWith(ownerId, dsnFixture);
  await expect(owner().setEnabled({ enabled: true, confirmed: true })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  vi.mocked(sentryRuntimeAllowed).mockReturnValue(true);
  await expect(owner().setEnabled({ enabled: true, confirmed: false })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  vi.mocked(setSentryEnabled).mockResolvedValueOnce(true);
  expect(await owner().setEnabled({ enabled: true, confirmed: true })).toEqual({ enabled: true });
  expect(await owner().clear({ confirmed: true })).toEqual({ configured: false, enabled: false });
  expect(saveSentryDsn).toHaveBeenLastCalledWith(ownerId, null);
});

test("preview is local and status is only Boolean metadata; real synthetic route requires an explicit true", async () => {
  vi.mocked(sentryConfig).mockResolvedValue({ enabled: true, revision: "fixture", destination: { endpoint: "https://private.example.test", publicKey: "never-return" } });
  expect(await owner().status()).toEqual({ configured: true, enabled: false, armed: true, canManage: true, runtimeAllowed: false, dailyCap: 30 });
  vi.mocked(previewSentrySignal).mockReturnValue({ signal: { code: "SEMEL_SYNTHETIC_CHECK", component: "monitoring", level: "info", environment: "production", release: null }, transmitted: false });
  expect(await owner().preview()).toMatchObject({ transmitted: false, signal: { code: "SEMEL_SYNTHETIC_CHECK" } });
  await expect(owner().test({ confirmed: false as true })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(sendSentrySynthetic).not.toHaveBeenCalled();
  vi.mocked(sendSentrySynthetic).mockResolvedValue("off");
  expect(await owner().test({ confirmed: true })).toEqual({ outcome: "off" });
});
