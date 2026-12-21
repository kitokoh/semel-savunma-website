import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { DICTIONARIES, LOCALES } from "@/i18n/dictionary";
import { AdminVersionStatus, compareRelease } from "./AdminVersionStatus";

const tag = "v2026.12.21-10";
const deployedCommit = "a".repeat(40);
const release = { tag, url: "https://github.com/kitokoh/semel-savunma-website/releases/tag/" + tag };

it.each([
  [tag, tag, "same"],
  ["v2026.12.21-9", tag, "newer"],
  [tag, "v2026.12.21-9", "older"],
  [tag, "v2026.12.20-100", "older"],
  [tag, "v2027.01.01-1", "newer"],
  ["dev", tag, "unknown"],
  [tag, "v2026.02.29-3", "unknown"],
  [tag, "v2026.12.22-1-rc1", "unknown"],
  [tag, "v2026.12.22-99999999999999999999", "unknown"],
])("compares %s with %s as %s", (current, published, status) => {
  expect(compareRelease(current, published)).toBe(status);
});

it.each(LOCALES)("shows the deployed release independently from main in %s", (locale) => {
  const dict = DICTIONARIES[locale];
  const main = "a".repeat(12) + "b".repeat(28);
  const html = renderToStaticMarkup(<AdminVersionStatus locale={locale} t={key => dict[key]}
    deployedVersion={tag} deployedCommit={deployedCommit} main={main} release={release} />);
  expect(html).toContain(dict["adm.upToDate"]);
  expect(html).toContain("/commit/" + main);
  expect(html).not.toContain("text-amber-200");
  expect(html).not.toContain("undefined");
  if (locale === "fr") expect(html).toContain("Code différent");
});

it("does not present an older release or a missing comparison as an update", () => {
  const props = { locale: "fr" as const, t: (key: keyof typeof DICTIONARIES.fr) => DICTIONARIES.fr[key],
    deployedVersion: tag, deployedCommit };
  const html = renderToStaticMarkup(<AdminVersionStatus {...props} main={null}
    release={{ ...release, tag: "v2026.12.21-8" }} />);
  expect(html).toContain("Version publiée plus ancienne");
  expect(html).toContain("Comparaison indisponible");
  expect(html).not.toContain("text-amber-200");
  const failure = renderToStaticMarkup(<AdminVersionStatus {...props} main={deployedCommit} release={null} />);
  expect(failure).toContain("Code identique");
  expect(failure).toContain(DICTIONARIES.fr["adm.releaseCheckUnavailable"]);
  expect(failure).not.toContain(DICTIONARIES.fr["adm.upToDate"]);
});
