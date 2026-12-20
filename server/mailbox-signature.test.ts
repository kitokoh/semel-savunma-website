import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { mailboxRouter } from "./mailbox";
import { MAILBOX_SIGNATURE_LIMIT } from "@shared/mailboxSignatures";

const fake = vi.hoisted(() => ({ select: vi.fn(), insert: vi.fn(), update: vi.fn(), transport: vi.fn() }));
vi.mock("./_core/db", () => ({ db: { select: fake.select, insert: fake.insert, update: fake.update } }));
vi.mock("./_core/env", () => ({ env: { jwtSecret: "fixture-vault-secret-no-real-key" } }));
vi.mock("./_core/fetch", () => ({ outboundFetch: fake.transport }));
vi.mock("node:http", () => ({ request: fake.transport }));

const ada = "2606fed9-c6aa-4ac8-b7c3-4060892182e0";
const bruno = "964ddcb0-013e-4f27-a185-c1c724894cc5";
const sign = (owner: string, role = "admin", header = vi.fn()) =>
  mailboxRouter.createCaller({ user: { role, id: owner }, c: { header } } as unknown as AppContext);
const admin = sign(ada);
const colleague = sign(bruno);
const info = { owner: ada, account: "info" as const };
const contact = { owner: ada, account: "contact" as const };
const one = "Ada\nBureau administratif";
const two = "Bureau général";
const brute = PgDialect.prototype.sqlToQuery;
const dialect = new PgDialect();

type Row = {
  provider: string; updatedBy: string;
  settings: { revision: string; hasText: string };
  secretCiphertext: string | null; secretIv: string | null; secretTag: string | null;
};
const rows = new Map<string, Row>();
const params = (sql: Parameters<PgDialect["sqlToQuery"]>[0]) => brute.call(dialect, sql).params;

beforeEach(() => {
  vi.clearAllMocks();
  rows.clear();
  fake.select.mockImplementation(() => ({from: () => ({where: (sql: Parameters<PgDialect["sqlToQuery"]>[0]) => ({
    limit: () => {
      const [provider, owner] = params(sql);
      const row = rows.get(String(provider));
      return row?.updatedBy === owner ? [row] : [];
    },
  })})}));
  fake.insert.mockImplementation(() => ({values: (row: Row) => ({onConflictDoNothing: () => ({
    returning: () => {
      if (rows.has(row.provider)) return [];
      rows.set(row.provider, row);
      return [{ provider: row.provider }];
    },
  })})}));
  fake.update.mockImplementation(() => ({set: (set: Partial<Row>) => ({
    where: (sql: Parameters<PgDialect["sqlToQuery"]>[0]) => ({returning: () => {
      const [provider, owner, revision] = params(sql);
      const row = rows.get(String(provider));
      if (!row || row.updatedBy !== owner || row.settings.revision !== revision) return [];
      rows.set(row.provider, { ...row, ...set });
      return [{ provider: row.provider }];
    }}),
  })}));
});

test("a first read is empty, admin only, blind to other IDs and not cacheable", async () => {
  const headers = vi.fn();
  await expect(sign(ada,"admin",headers).signatureGet(info)).resolves.toEqual({ text: "", revision: null });
  await expect(sign(ada,"user").signatureGet(info)).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(colleague.signatureGet(info)).rejects.toMatchObject({code:"FORBIDDEN"});
  await expect(colleague.signatureSave({...info,text:one,expectedRevision:null})).rejects.toMatchObject({code:"FORBIDDEN"});
  expect(fake.select).toHaveBeenCalledOnce();
  expect(fake.insert).not.toHaveBeenCalled();
  expect(headers).toHaveBeenCalledWith("Cache-Control","private, no-store");
  expect(fake.transport).not.toHaveBeenCalled();
});

test("private save is private across admins and Info/Contact, encrypted and normalized", async () => {
  const headers = vi.fn();
  const saved = await sign(ada,"admin",headers).signatureSave({...info,text:"  Ada\r\nBureau administratif  ",expectedRevision:null});
  expect(saved).toEqual({text:one,revision:expect.any(String)});
  expect(headers).toHaveBeenCalledWith("Cache-Control","private, no-store");
  expect(rows.get("mailbox.signature."+ada+".info")).toMatchObject({ updatedBy:ada, settings:{revision:saved.revision,hasText:"true"} });
  const row = rows.get("mailbox.signature."+ada+".info")!;
  expect(row.secretCiphertext).not.toContain("Ada");
  expect(row.secretCiphertext).not.toBe(Buffer.from(one).toString("base64"));
  expect(row.secretIv).toBeTruthy();
  expect(row.secretTag).toBeTruthy();

  await colleague.signatureSave({...info,owner:bruno,text:two,expectedRevision:null});
  await admin.signatureSave({...contact,text:"قسم الاستقبال",expectedRevision:null});
  await expect(admin.signatureGet(info)).resolves.toEqual(saved);
  await expect(colleague.signatureGet({...info,owner:bruno})).resolves.toMatchObject({text:two});
  await expect(admin.signatureGet(contact)).resolves.toMatchObject({text:"قسم الاستقبال"});
  await expect(colleague.signatureGet({...contact,owner:bruno})).resolves.toEqual({text:"",revision:null});
  expect(fake.transport).not.toHaveBeenCalled();
});

test("stale revision never overwrites newer remote copy; empty clears but does not re-import old browser data", async () => {
  const a=await admin.signatureSave({...info,text:one,expectedRevision:null});
  const b=await admin.signatureSave({...info,text:two,expectedRevision:a.revision});
  expect(b.revision).not.toBe(a.revision);
  await expect(admin.signatureSave({...info,text:"obsolete",expectedRevision:a.revision})).rejects.toMatchObject({code:"CONFLICT"});
  const empty=await admin.signatureSave({...info,text:"",expectedRevision:b.revision});
  expect(empty.text).toBe("");
  expect(empty.revision).toBeTruthy();
  expect(rows.get("mailbox.signature."+ada+".info")?.secretCiphertext).toBeNull();
  await expect(admin.signatureSave({...info,text:"old local copy",expectedRevision:null})).rejects.toMatchObject({code:"CONFLICT"});
  await expect(admin.signatureGet(info)).resolves.toEqual(empty);
  expect(fake.transport).not.toHaveBeenCalled();
});

test("validates length, account and plain-text controls before any side effect", async () => {
  await expect(admin.signatureSave({...info,text:"a".repeat(MAILBOX_SIGNATURE_LIMIT + 1),expectedRevision:null})).rejects.toMatchObject({code:"BAD_REQUEST"});
  await expect(admin.signatureSave({...info,text:"before\u0000after",expectedRevision:null})).rejects.toMatchObject({code:"BAD_REQUEST"});
  await expect(admin.signatureGet({...info,account:"resend" as "info"})).rejects.toMatchObject({code:"BAD_REQUEST"});
  await expect(admin.signatureGet({...info,owner:"invalid"})).rejects.toMatchObject({code:"BAD_REQUEST"});
  expect(fake.select).not.toHaveBeenCalled();
  expect(fake.insert).not.toHaveBeenCalled();
  expect(fake.transport).not.toHaveBeenCalled();
});
