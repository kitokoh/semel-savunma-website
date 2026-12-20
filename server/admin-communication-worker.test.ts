import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { runCommunicationWorker, canRunCommunicationScheduler } from "./admin-communication-worker";
import { claimCommunicationProbe, communicationSchedulerEnabled, finishCommunicationProbe } from "./admin-communication-storage";
import { probeCommunicationTransports } from "./admin-communication-probes";

vi.mock("./admin-communication-storage",()=>({
  claimCommunicationProbe:vi.fn(), communicationSchedulerEnabled:vi.fn(), finishCommunicationProbe:vi.fn(),
}));
vi.mock("./admin-communication-probes",()=>({probeCommunicationTransports:vi.fn()}));

const id="d25d3d29-b4fe-4ed9-b20b-2614ce18f593";
const results={mailBridge:"ready",smtp:"unavailable",notification:"ready",imaps:"unavailable"} as const;
beforeEach(()=>{ vi.resetAllMocks(); vi.mocked(finishCommunicationProbe).mockResolvedValue(undefined); });
afterEach(()=>vi.unstubAllEnvs());

test("automated worker availability requires a production VDS bridge",()=>{
  vi.stubEnv("NODE_ENV","test");
  vi.stubEnv("SEMEL_MAIL_BRIDGE","/fixture");
  expect(canRunCommunicationScheduler()).toBe(false);
  vi.stubEnv("NODE_ENV","production");
  expect(canRunCommunicationScheduler()).toBe(true);
  vi.stubEnv("SEMEL_MAIL_BRIDGE",undefined);
  expect(canRunCommunicationScheduler()).toBe(false);
});

test("nothing runs without a claimed plan, including when the scheduler is off",async()=>{
  vi.mocked(claimCommunicationProbe).mockResolvedValue(undefined);
  await runCommunicationWorker();
  expect(probeCommunicationTransports).not.toHaveBeenCalled();
  expect(finishCommunicationProbe).not.toHaveBeenCalled();
});

test("an in-flight claim blocks duplicate ticks and only one result is audited",async()=>{
  let resume!: (value:string)=>void;
  vi.mocked(claimCommunicationProbe).mockReturnValueOnce(new Promise(resolve=>{resume=resolve;}));
  vi.mocked(communicationSchedulerEnabled).mockResolvedValue(true);
  vi.mocked(probeCommunicationTransports).mockResolvedValue(results);
  const one = runCommunicationWorker();
  await runCommunicationWorker();
  resume(id);
  await one;
  expect(claimCommunicationProbe).toHaveBeenCalledOnce();
  expect(probeCommunicationTransports).toHaveBeenCalledOnce();
  expect(finishCommunicationProbe).toHaveBeenCalledExactlyOnceWith(id,{kind:"probeFinished",results});
});

test("turning off after claim prevents I/O, and a failed check is not retried",async()=>{
  vi.mocked(claimCommunicationProbe).mockResolvedValueOnce(id);
  vi.mocked(communicationSchedulerEnabled).mockResolvedValueOnce(false);
  await runCommunicationWorker();
  expect(probeCommunicationTransports).not.toHaveBeenCalled();
  expect(finishCommunicationProbe).toHaveBeenCalledExactlyOnceWith(id,{kind:"probeFinished"});
  vi.mocked(claimCommunicationProbe).mockResolvedValueOnce(id);
  vi.mocked(communicationSchedulerEnabled).mockResolvedValueOnce(true);
  vi.mocked(probeCommunicationTransports).mockRejectedValueOnce(new Error("synthetic failure"));
  await runCommunicationWorker();
  expect(probeCommunicationTransports).toHaveBeenCalledOnce();
  expect(finishCommunicationProbe).toHaveBeenLastCalledWith(id,{kind:"probeFinished"});
});
