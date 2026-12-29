import { beforeEach, expect, test, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { makeCaller } from "./_core/test-caller";
import { decodeSupportPdf, MAX_SUPPORT_PDF_BYTES, safeSupportFilename } from "./communication-supports";

const store = vi.hoisted(() => ({
  listCommunicationSupports: vi.fn(async (_input?: { query?: string; category?: string }) => [] as any[]),
  insertCommunicationSupport: vi.fn(async (input: Record<string, unknown>) => ({
    id: "33333333-3333-4333-8333-333333333333",
    title: input.title,
    category: input.category,
    filename: input.filename,
    size: input.size,
    uploadedBy: "admin-1",
    createdAt: new Date("2026-12-29T10:00:00.000Z"),
  })),
  getCommunicationSupportFile: vi.fn(async (_id: string): Promise<{ filename: string; pdfBase64: string } | null> => null),
  deleteCommunicationSupport: vi.fn(async (_id: string, _actor: { id: string; email: string | null }): Promise<any> => null),
}));

vi.mock("./communication-supports-store", () => store);

vi.mock("./_core/auth", () => ({}));
vi.mock("./_core/storage", () => ({}));
vi.mock("./_core/db", async () => ({ db: {}, schema: await import("../drizzle/schema") }));

const ADMIN = { id: "admin-1", email: "admin@semelsavunma.com", role: "admin" };
const caller = (user: typeof ADMIN | { id: string; role: "user" } | null) =>
  makeCaller({ user: user as never }).communicationSupports;

const sample = await PDFDocument.create();
sample.addPage();
const validPdf = Buffer.from(await sample.save());
const validBase64 = validPdf.toString("base64");

beforeEach(() => vi.clearAllMocks());

test("validates PDF signature, extension and size", () => {
  expect(safeSupportFilename("Procédure/2026.pdf")).toBe("Procédure_2026.pdf");
  expect(safeSupportFilename("notes.txt")).toBeNull();
  expect(safeSupportFilename("../../secret.pdf")).toBe("._._secret.pdf");
  expect(decodeSupportPdf(validBase64, "Procedure.pdf")).toEqual({ base64: validBase64, size: validPdf.length });
  expect(decodeSupportPdf(`data:application/pdf;base64,${validBase64}`, "Procedure.pdf"))
    .toEqual({ base64: validBase64, size: validPdf.length });
  expect(decodeSupportPdf(Buffer.from("not a pdf").toString("base64"), "Procedure.pdf")).toBeNull();
  expect(decodeSupportPdf(validBase64, "Procedure.docx")).toBeNull();
  expect(decodeSupportPdf("!!!!", "Procedure.pdf")).toBeNull();
  expect(decodeSupportPdf("A".repeat((MAX_SUPPORT_PDF_BYTES + 1) * 2), "Procedure.pdf")).toBeNull();
});

test("denies anonymous and regular users on every procedure", async () => {
  const id = "33333333-3333-4333-8333-333333333333";
  for (const [user, code] of [
    [null, "UNAUTHORIZED"],
    [{ id: "user-1", role: "user" as const }, "FORBIDDEN"],
  ] as const) {
    await expect(caller(user).list()).rejects.toMatchObject({ code });
    await expect(caller(user).upload({ title: "X", category: "Général", filename: "x.pdf", dataBase64: validBase64 }))
      .rejects.toMatchObject({ code });
    await expect(caller(user).download({ id })).rejects.toMatchObject({ code });
    await expect(caller(user).remove({ id })).rejects.toMatchObject({ code });
  }
});

test("uploads a validated PDF with audit data and rejects invalid files", async () => {
  const row = await caller(ADMIN).upload({
    title: "Procedure douane",
    category: "Procédures",
    filename: "../../Procedure 2026.pdf",
    dataBase64: validBase64,
  });
  expect(row).toMatchObject({ title: "Procedure douane", category: "Procédures", filename: "._._Procedure 2026.pdf" });
  expect(store.insertCommunicationSupport).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Procedure douane",
      filename: "._._Procedure 2026.pdf",
      size: validPdf.length,
      pdfBase64: validBase64,
      actor: { id: "admin-1", email: "admin@semelsavunma.com" },
    }),
  );

  await expect(caller(ADMIN).upload({
    title: "Faux", category: "Général", filename: "faux.pdf", dataBase64: Buffer.from("HTML").toString("base64"),
  })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(caller(ADMIN).upload({
    title: "Truncated", category: "Test", filename: "broken.pdf",
    dataBase64: Buffer.from("%PDF-1.4\n%%EOF").toString("base64"),
  })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(store.insertCommunicationSupport).toHaveBeenCalledTimes(1);
});

test("lists with search filters and downloads or removes an existing support", async () => {
  await caller(ADMIN).list({ query: "douane", category: "Procédures" });
  expect(store.listCommunicationSupports).toHaveBeenCalledWith({ query: "douane", category: "Procédures" });

  const id = "33333333-3333-4333-8333-333333333333";
  store.getCommunicationSupportFile.mockResolvedValueOnce({ filename: "Procedure.pdf", pdfBase64: validBase64 });
  await expect(caller(ADMIN).download({ id })).resolves.toEqual({ filename: "Procedure.pdf", pdfBase64: validBase64 });
  await expect(caller(ADMIN).download({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });

  store.deleteCommunicationSupport.mockResolvedValueOnce({ id, title: "Procedure" });
  await expect(caller(ADMIN).remove({ id })).resolves.toEqual({ ok: true });
  await expect(caller(ADMIN).remove({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
});
