import { expect, test, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { db } from "./_core/db";
import { claimCommunicationProbe } from "./admin-communication-storage";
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
