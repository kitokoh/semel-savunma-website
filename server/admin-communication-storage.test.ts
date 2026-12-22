import { expect, test, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { db } from "./_core/db";
import { claimCommunicationProbe, changeCommunicationProcessDraft, readCommunicationProcessDraft } from "./admin-communication-storage";
vi.mock("./_core/db",()=>({atomic:vi.fn(),db:{execute:vi.fn()}}));

test("a durable claim is one statement with a shared lock, a global rate permit and an audit",async()=>{
  const id="d25d3d29-b4fe-4ed9-b20b-2614ce18f593";
  vi.mocked(db.execute).mockResolvedValueOnce({rows:[{provider:"comm-plan:"+id}],fields:[],command:"SELECT",rowCount:1,rowAsArray:false});
  expect(await claimCommunicationProbe(new Date("2026-12-20T08:00:00.000Z"))).toBe(id);
  expect(db.execute).toHaveBeenCalledOnce();
  const query=vi.mocked(db.execute).mock.calls[0][0] as SQL;
  const compiled=new PgDialect().sqlToQuery(query);
  expect(compiled.sql).toContain("for share");
  expect(compiled.sql).toContain("for update skip locked");
  expect(compiled.sql).toContain("from candidate, permit");
  expect(compiled.sql).toContain("on conflict (provider)");
  expect(compiled.sql).toContain("settings->>'mode' = 'transport'");
  expect(compiled.sql).toContain("'communication.probeClaimed'");
  expect(compiled.params).toEqual(expect.arrayContaining([
    "comm-scheduler:state","comm-scheduler:rate",900_000,"2026-12-19T08:00:00.000Z","2026-12-20T08:00:00.000Z",
  ]));
});

test("process storage is owner-locked, outside the scheduler namespace, and reset leaves a revision tombstone", async () => {
  vi.clearAllMocks();
  const owner = "1b50af90-e459-4f7f-a503-51e07ff77a36";
  const oldRevision = "bb9156f6-8b3d-4d39-bfbe-24897651598e";
  const draft = { status: "draft", model: "serviceStatus", channel: "adminNotice", timing: "eventExample" } as const;
  const returns = (rows: Record<string, unknown>[]) => ({rows,fields:[],command:"SELECT",rowCount:rows.length,rowAsArray:false as const});
  vi.mocked(db.execute).mockResolvedValueOnce(returns([{ provider: "fixture" }])).mockResolvedValueOnce(returns([{ provider:"fixture" }]))
    .mockResolvedValueOnce(returns([])).mockResolvedValueOnce(returns([{ settings: { revision: oldRevision, draft } }]));
  const added = await changeCommunicationProcessDraft(owner, null, draft);
  const reset = await changeCommunicationProcessDraft(owner, oldRevision, null);
  expect(added?.draft).toEqual(draft);
  expect(reset?.draft).toBeNull();
  expect(reset?.revision).not.toBe(oldRevision);
  expect(await changeCommunicationProcessDraft(owner, oldRevision, draft)).toBeNull();
  expect(await readCommunicationProcessDraft(owner)).toEqual({ revision: oldRevision, draft });
  const [insert, update, stale, read] = vi.mocked(db.execute).mock.calls.map(([query]) => new PgDialect().sqlToQuery(query as SQL));
  for (const statement of [insert, update, stale, read]) {
    expect(statement.params).toContain("comm-process-draft:" + owner);
    expect(statement.params).toContain(owner);
    expect(statement.params).not.toContain("comm-plan:%");
  }
  expect(insert.sql).toContain("on conflict (provider) do nothing");
  expect(update.sql).toContain("and updated_by = ");
  expect(update.sql).toContain("settings->>'revision' = ");
  expect(update.params).toContain(oldRevision);
  expect(update.params).toContain(JSON.stringify(reset));
  expect(read.sql).toContain("and updated_by = ");
});
