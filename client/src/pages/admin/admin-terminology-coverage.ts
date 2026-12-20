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
