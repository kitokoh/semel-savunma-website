export const ADMIN_TERMINOLOGY_PATH = "/admin/terminoloji";

export function interfaceCoverage(
  reference: Readonly<Record<string, string>>,
  target: Readonly<Partial<Record<string, string>>>,
) {
  const expected = Object.keys(reference);
  const missing = expected.filter(key =>
    !Object.prototype.hasOwnProperty.call(target, key) || !target[key]?.trim(),
  );
  return { total: expected.length, present: expected.length - missing.length, missing };
}

// Only generic interface labels are eligible for literal text inspection.
// Coverage totals still include all bundled reference keys.
const inspectedKeys = [
  "adm.backToSite", "adm.cancel", "adm.close", "adm.closeMenu", "adm.communication", "adm.communicationCenter",
  "adm.dashboard", "adm.emailPreviews", "adm.emails", "adm.history", "adm.integrations", "adm.loading",
  "adm.mailbox", "adm.menu", "adm.navAdministration", "adm.navCommunication", "adm.navContent",
  "adm.none", "adm.pages", "adm.role", "adm.roleAdmin", "adm.roleUser", "adm.save", "adm.saved",
  "adm.saving", "adm.search", "adm.settings", "adm.users",
  "auth.email", "auth.forgotTitle", "auth.login", "auth.loginTitle", "auth.name", "auth.password", "auth.signup",
  "boot.loading", "lang.label", "legal.backHome", "legal.contactTitle", "legal.gizlilik", "legal.otherDocs",
  "profile.info", "profile.name", "profile.password", "profile.phone", "profile.save", "profile.title",
] as const;

type InterfaceDictionary = Readonly<Partial<Record<string, string>>>;
export type TerminologyFilter = "all" | "present" | "missing";
const ownText = (dictionary: InterfaceDictionary, key: string) =>
  Object.prototype.hasOwnProperty.call(dictionary, key) ? dictionary[key]?.trim() || null : null;

const normalizeSearch = (text: string) =>
  text.normalize("NFD").toLowerCase().replace(/\p{M}/gu, "").replaceAll("ı", "i");

export function searchInterfaceLabels(
  reference: InterfaceDictionary,
  target: InterfaceDictionary,
  search: string,
  filter: TerminologyFilter,
) {
  const words = normalizeSearch(search.trim()).split(/\s+/).filter(Boolean);
  return inspectedKeys.flatMap(key => {
    const source = ownText(reference, key);
    if (!source) return [];
    const translation = ownText(target, key);
    if ((filter === "missing" && translation) || (filter === "present" && !translation)) return [];
    const fields = [key, source, translation ?? ""].map(normalizeSearch);
    if (!words.every(word => fields.some(field => field.includes(word)))) return [];
    return [{ key, source, translation }];
  });
}
