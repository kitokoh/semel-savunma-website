import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { adminInterfaceLabelsRouter } from "./admin-interface-labels-router";
import { readAdminInterfaceLabels, restoreAdminInterfaceLabel, saveAdminInterfaceLabel } from "./admin-interface-labels-store";
import { adminLabelLocales, cleanAdminLabel, editableAdminLabels, getAdminLabelOverride, parseAdminLabelSettings } from "@shared/admin-interface-labels";

vi.mock("./admin-interface-labels-store", () => ({
  readAdminInterfaceLabels: vi.fn(), restoreAdminInterfaceLabel: vi.fn(), saveAdminInterfaceLabel: vi.fn(),
}));
const ownerId = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const revision = "01941bd2-1fe1-48e8-a847-5866b7567359";
const caller = (id: string | null, role = "admin", header = vi.fn()) => adminInterfaceLabelsRouter.createCaller({
  user: id ? { id, role } : null, c: { header },
} as unknown as AppContext);
const saveInput = { locale: "fr", key: "adm.pages", value: "Page interne", revision: null } as const;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPER_ADMIN_ID", ownerId);
  vi.mocked(readAdminInterfaceLabels).mockResolvedValue({ overrides: {}, revision: null });
});
afterEach(() => vi.unstubAllEnvs());

test("only signed-in admins read the overrides, only super-admins write, and results are private uncached", async () => {
  await expect(caller(null).labels({ locale: "fr" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(caller(ownerId, "user").labels({ locale: "fr" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  const header = vi.fn();
  const ordinary = caller("another-admin", "admin", header);
  expect(await ordinary.labels({ locale: "fr" })).toEqual({ canEdit: false, overrides: {}, revision: null });
  expect(header).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  await expect(ordinary.save(saveInput)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(ordinary.restore({ locale: "fr", key: "adm.pages", revision })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(saveAdminInterfaceLabel).not.toHaveBeenCalled();
  expect(restoreAdminInterfaceLabel).not.toHaveBeenCalled();
});

test("scope, locale and text validation fail closed before any database write", async () => {
  const owner = caller(ownerId);
  for (const key of ["adm.roleAdmin", "adm.products", "auth.login", "legal.kvkk", "footer.cookies", "__proto__"]) {
    await expect(owner.save({ ...saveInput, key } as typeof saveInput)).rejects.toMatchObject({ code: "BAD_REQUEST" });
  }
  await expect(owner.save({ ...saveInput, locale: "es" as "fr" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  for (const value of ["<i>Label</i>", "javascript:alert(1)", "A\nB", "A\u202EB", "A".repeat(65), "  "]) {
    await expect(owner.save({ ...saveInput, value })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  }
  expect(saveAdminInterfaceLabel).not.toHaveBeenCalled();
});

test("actual save returns the persisted safe snapshot, conflict and reset stay scoped and no raw error escapes", async () => {
  const owner = caller(ownerId);
  vi.mocked(saveAdminInterfaceLabel).mockResolvedValueOnce({ overrides: { "adm.pages": "Équipe web" }, revision });
  expect(await owner.save({ ...saveInput, value: "  E\u0301quipe   web " })).toEqual({
    canEdit: true, overrides: { "adm.pages": "Équipe web" }, revision,
  });
  expect(saveAdminInterfaceLabel).toHaveBeenLastCalledWith({ ...saveInput, value: "Équipe web" }, ownerId);
  vi.mocked(saveAdminInterfaceLabel).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("untrusted database detail"));
  await expect(owner.save(saveInput)).rejects.toMatchObject({ code: "CONFLICT", message: "ADMIN_LABELS_CHANGED" });
  await expect(owner.save(saveInput)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE", message: "ADMIN_LABELS_UNAVAILABLE" });
  vi.mocked(restoreAdminInterfaceLabel).mockResolvedValueOnce({ overrides: { "adm.blog": "Notes" }, revision });
  expect(await owner.restore({ locale: "fr", key: "adm.pages", revision })).toEqual({ canEdit: true, overrides: { "adm.blog": "Notes" }, revision });
});

test("all six locale namespaces are accepted; stored invalid or unexpected properties cannot become menu labels", async () => {
  for (const locale of adminLabelLocales) {
    expect((await caller(ownerId).labels({ locale })).canEdit).toBe(true);
    expect(readAdminInterfaceLabels).toHaveBeenLastCalledWith(locale);
  }
  expect(editableAdminLabels).toHaveLength(5);
  expect(cleanAdminLabel("إدارة المحتوى")).toBe("إدارة المحتوى");
  expect(cleanAdminLabel("A\u200DB")).toBeUndefined();
  expect(cleanAdminLabel("A\u2029B")).toBeUndefined();
  expect(parseAdminLabelSettings({
    revision, "adm.pages": "Contenu   interne", "adm.blog": "<img>", "adm.settings": "Never leak",
  })).toEqual({ revision, overrides: { "adm.pages": "Contenu interne" } });
  expect(getAdminLabelOverride({ "adm.roleAdmin": "Never" } as never, "adm.roleAdmin")).toBeUndefined();
});
