import { z } from "zod";

// The consumer is AdminShell only. Do not add action names, authorization
// language, product/help text or public/site-wide dictionary keys here.
export const editableAdminLabels = ["adm.navContent", "adm.pages", "adm.content", "adm.blog", "adm.media"] as const;
export const adminLabelLocales = ["tr", "fr", "en", "ar", "ru", "uk"] as const;
export const adminLabelLimit = 64;
export type EditableAdminLabel = (typeof editableAdminLabels)[number];
export type AdminLabelLocale = (typeof adminLabelLocales)[number];
export type AdminLabelOverrides = Partial<Record<EditableAdminLabel, string>>;

export function cleanAdminLabel(text: unknown): string | undefined {
  if (typeof text !== "string" || text.length > adminLabelLimit * 3 || /[\p{C}\p{Zl}\p{Zp}<>]/u.test(text)) return;
  const value = text.normalize("NFC").replace(/\p{Zs}+/gu, " ").trim();
  if (!/[\p{L}\p{N}]/u.test(value) || Array.from(value).length > adminLabelLimit) return;
  return /^[\p{L}\p{M}\p{N} .,'’&()–—·-]+$/u.test(value) ? value : undefined;
}

export function getAdminLabelOverride(overrides: AdminLabelOverrides | undefined, key: string): string | undefined {
  const allowed = editableAdminLabels.find(item => item === key);
  if (!allowed || !overrides || !Object.prototype.hasOwnProperty.call(overrides, allowed)) return;
  return cleanAdminLabel(overrides[allowed]);
}

const locale = z.enum(adminLabelLocales);
const key = z.enum(editableAdminLabels);
const revision = z.uuid();
const label = z.string().max(adminLabelLimit * 3)
  .refine(text => cleanAdminLabel(text) !== undefined, "ADMIN_LABEL_INVALID")
  .transform(text => cleanAdminLabel(text)!);

export const adminLabelQuery = z.object({ locale }).strict();
export const adminLabelSave = z.object({ locale, key, value: label, revision: revision.nullable() }).strict();
export const adminLabelReset = z.object({ locale, key, revision }).strict();
export type AdminLabelChange = z.output<typeof adminLabelSave>;
export type AdminLabelRestore = z.output<typeof adminLabelReset>;

export function parseAdminLabelSettings(value: unknown): { revision: string | null; overrides: AdminLabelOverrides } {
  const overrides: AdminLabelOverrides = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return { overrides, revision: null };
  const settings = value as Record<string, unknown>;
  for (const item of editableAdminLabels) {
    if (!Object.prototype.hasOwnProperty.call(settings, item)) continue;
    const text = cleanAdminLabel(settings[item]);
    if (text) overrides[item] = text;
  }
  const storedRevision = Object.prototype.hasOwnProperty.call(settings, "revision") && revision.safeParse(settings.revision);
  return { overrides, revision: storedRevision && storedRevision.success ? storedRevision.data : null };
}
