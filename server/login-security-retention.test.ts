import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("./_core/db", () => ({db:{execute:vi.fn()}}));
import { createLoginRetentionWorker, LOGIN_EXPIRY_CADENCE_MS } from "./login-security-retention";
afterEach(()=>vi.useRealTimers());
describe("login retention worker",()=>{
  it("is disabled when not in production; runs at startup and hourly when enabled",async()=>{
    vi.useFakeTimers();
    const expire=vi.fn(async()=>undefined);
    const worker=createLoginRetentionWorker(expire);
    worker.start(false);
    await vi.advanceTimersByTimeAsync(LOGIN_EXPIRY_CADENCE_MS);
    expect(expire).not.toHaveBeenCalled();
    worker.start(true);
    worker.start(true);
    await vi.advanceTimersByTimeAsync(LOGIN_EXPIRY_CADENCE_MS);
    expect(expire).toHaveBeenCalledTimes(2);
    worker.stop();
    await vi.advanceTimersByTimeAsync(LOGIN_EXPIRY_CADENCE_MS);
    expect(expire).toHaveBeenCalledTimes(2);
  });
  it("retries after storage error and refuses overlapping purge",async()=>{
    let resolve!: ()=>void;
    const expire=vi.fn<()=>Promise<unknown>>()
      .mockRejectedValueOnce(new Error("fixture secret"))
      .mockImplementationOnce(()=>new Promise<void>(r=>{resolve=r;}));
    const warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
    try{
      const worker=createLoginRetentionWorker(expire);
      expect(await worker.run()).toBe("error");
      expect(warn).toHaveBeenCalledWith("login.security.retention unavailable");
      const pending=worker.run();
      expect(await worker.run()).toBe("busy");
      resolve();
      expect(await pending).toBe("ok");
      expect(expire).toHaveBeenCalledTimes(2);
    }finally{warn.mockRestore();}
  });
});
