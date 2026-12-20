import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { AppContext } from "./_core/context";
import { posthogMonitoringRouter, startPosthogHealthWorker } from "./admin-posthog-health";
import { POSTHOG_HEALTH_CONSENT } from "./services/posthog-health";

const mocks = vi.hoisted(() => ({
  config: vi.fn(), save: vi.fn(), limit: vi.fn(), updateSet: vi.fn(), updateWhere: vi.fn(), updateReturning: vi.fn(),
  insertConflict: vi.fn(), insertReturning: vi.fn(), send: vi.fn(),
}));

vi.mock("./services/integration-settings", () => ({ readIntegration: mocks.config, saveIntegration: mocks.save }));
vi.mock("./_core/fetch", () => ({ outboundFetch: mocks.send }));
vi.mock("./_core/db", () => ({ db: {
  select: () => ({ from: () => ({ where: () => ({ limit: mocks.limit }) }) }),
  update: () => ({ set: mocks.updateSet }),
  insert: () => ({ values: () => ({ onConflictDoUpdate: mocks.insertConflict }) }),
} }));

const adminId = "1d087e2c-d68d-42cf-8aef-4966814d1b56";
const superAdmin = (header = vi.fn()) => posthogMonitoringRouter.createCaller({ user:{ role:"admin", id:adminId }, c:{header} } as unknown as AppContext);
const enabledAt = new Date("2026-12-20T00:00:00Z");
const revision="b26eaed2-3a08-488a-8b43-298241de8430";
const validConfig = { provider:"monitoring.posthog", settings:{ region:"eu",revision }, secret:"phc_fixture_key_for_tests", updatedAt:enabledAt };
const consent = { enabled:true, revision, confirmFreeWithoutBilling:true, confirmDiscardIp:true } as const;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SUPER_ADMIN_ID", adminId);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SEMEL_POSTHOG_HEALTH_ALLOWED", "");
  mocks.config.mockResolvedValue(validConfig);
  mocks.limit.mockResolvedValue([]);
  mocks.updateSet.mockReturnValue({ where: mocks.updateWhere });
  mocks.updateWhere.mockReturnValue(Object.assign(Promise.resolve(undefined), {returning:mocks.updateReturning}));
  mocks.updateReturning.mockResolvedValue([{provider:"monitoring.posthog"}]);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("PostHog admin permissions and privacy", () => {
  test("customers cannot access status, ordinary admins cannot change the setting", async () => {
    const customer = posthogMonitoringRouter.createCaller({ user:{role:"user",id:adminId} } as unknown as AppContext);
    const admin = posthogMonitoringRouter.createCaller({ user:{role:"admin",id:"other"} } as unknown as AppContext);
    await expect(customer.status()).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(admin.configure({region:"eu"})).rejects.toMatchObject({code:"FORBIDDEN"});
    await expect(admin.setEnabled(consent)).rejects.toMatchObject({code:"FORBIDDEN"});
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  test("status is not cached and never echoes the key, metadata or errors", async () => {
    const header=vi.fn();
    const now="2026-12-20T09:00:00Z";
    mocks.limit.mockResolvedValueOnce([{settings:{at:now,result:"http_accepted",secret:"unexpected"}}]);
    await expect(superAdmin(header).status()).resolves.toEqual({
      permitted:false, configured:true, canManage:true, enabled:false, region:"eu", revision,
      last:{at:now,result:"http_accepted"},
    });
    expect(header).toHaveBeenCalledWith("Cache-Control","private, no-store");
    mocks.config.mockRejectedValueOnce(new Error("secret-like details should never be echoed"));
    await expect(superAdmin().status()).rejects.toMatchObject({
      code:"SERVICE_UNAVAILABLE", message:"POSTHOG_HEALTH_SERVICE_UNAVAILABLE",
    });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  test("saving is write-only, disables existing opt-in, and never contacts PostHog", async () => {
    await expect(superAdmin().configure({region:"us",projectKey:validConfig.secret})).resolves.toEqual({saved:true,enabled:false});
    expect(mocks.save).toHaveBeenCalledExactlyOnceWith({
      provider:"monitoring.posthog", settings:{region:"us",enabled:"false",revision:expect.any(String)}, updatedBy:adminId,
      secret:validConfig.secret, clearSecret:undefined,
    });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  test("rejects arbitrary destinations, non-ingestion keys, and unconfirmed enablement", async () => {
    await expect(superAdmin().configure({region:"https://arbitrary.example" as "eu"})).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(superAdmin().configure({region:"eu",projectKey:"phx_private_test_key"})).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(superAdmin().configure({region:"eu",projectKey:validConfig.secret,clearKey:true})).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(superAdmin().setEnabled({enabled:true} as typeof consent)).rejects.toMatchObject({code:"BAD_REQUEST"});
    await expect(superAdmin().setEnabled(consent)).rejects.toMatchObject({code:"PRECONDITION_FAILED"});
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.updateWhere).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  test("requires valid current settings, refuses a stale update, and can always disable", async () => {
    vi.stubEnv("SEMEL_POSTHOG_HEALTH_ALLOWED","true");
    mocks.config.mockResolvedValueOnce({...validConfig,secret:null});
    await expect(superAdmin().setEnabled(consent)).rejects.toMatchObject({code:"PRECONDITION_FAILED"});
    await expect(superAdmin().setEnabled({...consent,revision:"5df09291-ab89-490c-b9a9-49e1d9ead027"})).rejects.toMatchObject({code:"CONFLICT"});
    mocks.updateReturning.mockResolvedValueOnce([]);
    await expect(superAdmin().setEnabled(consent)).rejects.toMatchObject({code:"CONFLICT"});
    mocks.config.mockResolvedValueOnce({ ...validConfig, updatedAt: null });
    await expect(superAdmin().setEnabled(consent)).resolves.toEqual({enabled:true});
    const enable = mocks.updateSet.mock.lastCall![0];
    expect(enable.settings).toMatchObject({ enabled:"true", consent:POSTHOG_HEALTH_CONSENT });
    expect(enable.settings.revision).not.toBe(revision);
    const condition = new PgDialect().sqlToQuery(mocks.updateWhere.mock.lastCall![0]);
    expect(condition.sql).not.toContain("updated_at");
    expect(condition.sql).toContain("->>'revision'");
    expect(condition.params).toContain(revision);
    vi.stubEnv("SEMEL_POSTHOG_HEALTH_ALLOWED","");
    await expect(superAdmin().setEnabled({enabled:false})).resolves.toEqual({enabled:false});
    const disable = new PgDialect().sqlToQuery(mocks.updateSet.mock.lastCall![0].settings);
    expect(disable.sql).toContain("jsonb_build_object('enabled','false','revision',");
    expect(disable.params[0]).not.toBe(enable.settings.revision);
    expect(mocks.send).not.toHaveBeenCalled();
  });
});

test("worker uses one strictly newer database UTC slot and schedules no provider call on a failed claim", async () => {
  vi.useFakeTimers();
  try {
    startPosthogHealthWorker(); // disabled by default, creates no timer
    expect(vi.getTimerCount()).toBe(0);
    vi.stubEnv("SEMEL_POSTHOG_HEALTH_ALLOWED", "true");
    mocks.config.mockResolvedValue({...validConfig,settings:{region:"eu",enabled:"true",revision,consent:POSTHOG_HEALTH_CONSENT}});
    mocks.insertConflict.mockReturnValue({returning:mocks.insertReturning});
    mocks.insertReturning.mockResolvedValue([]);
    startPosthogHealthWorker();
    startPosthogHealthWorker();
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(mocks.insertConflict).toHaveBeenCalledOnce();
    const options=mocks.insertConflict.mock.calls[0][0];
    const constraint=new PgDialect().sqlToQuery(options.setWhere).sql;
    expect(constraint).toContain("extract(epoch from statement_timestamp()) / 3600");
    expect(constraint).toContain("::bigint <");
    expect(constraint).toContain("else false end");
    expect(mocks.send).not.toHaveBeenCalled();
  } finally {
    vi.clearAllTimers();
    vi.useRealTimers();
  }
});
