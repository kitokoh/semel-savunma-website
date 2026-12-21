import type { Locale, TranslationKey } from "@/i18n/dictionary";

const REPO = "https://github.com/kitokoh/semel-savunma-website";
const text = {
  tr: { same: "Aynı kod", different: "Kod farklı", newer: "Daha yeni bir sürüm yayımlandı", older: "Yayımlanan sürüm daha eski", unknown: "Karşılaştırılamıyor" },
  fr: { same: "Code identique", different: "Code différent", newer: "Version plus récente publiée", older: "Version publiée plus ancienne", unknown: "Comparaison indisponible" },
  en: { same: "Same code", different: "Different code", newer: "Newer release published", older: "Published release is older", unknown: "Comparison unavailable" },
  ar: { same: "الكود مطابق", different: "الكود مختلف", newer: "نُشر إصدار أحدث", older: "الإصدار المنشور أقدم", unknown: "المقارنة غير متاحة" },
  ru: { same: "Код совпадает", different: "Код отличается", newer: "Опубликована новая версия", older: "Опубликованная версия старее", unknown: "Сравнение недоступно" },
  uk: { same: "Код збігається", different: "Код відрізняється", newer: "Опубліковано новішу версію", older: "Опублікована версія старіша", unknown: "Порівняння недоступне" },
} satisfies Record<Locale, Record<string, string>>;

const releaseLabels = {
  tr: { differs: "Bu sürüm main ile aynı kodu içermiyor.", mismatch: "Aynı sürüm numarası, farklı kod", changes: "Sürümdeki değişiklikler", remaining: "main ile karşılaştır" },
  fr: { differs: "Cette version diffère du code de main.", mismatch: "Même numéro de version, code différent", changes: "Changements de la version", remaining: "Comparer à main" },
  en: { differs: "This release differs from main.", mismatch: "Same version number, different code", changes: "Release changes", remaining: "Compare with main" },
  ar: { differs: "يختلف هذا الإصدار عن الفرع main.", mismatch: "رقم الإصدار نفسه مع اختلاف الكود", changes: "تغييرات الإصدار", remaining: "مقارنة مع main" },
  ru: { differs: "Код выпуска отличается от main.", mismatch: "Номер версии совпадает, код отличается", changes: "Изменения в выпуске", remaining: "Сравнить с main" },
  uk: { differs: "Код випуску відрізняється від main.", mismatch: "Номер версії збігається, код відрізняється", changes: "Зміни у випуску", remaining: "Порівняти з main" },
} satisfies Record<Locale, Record<string, string>>;

function isRevision(value?: string | null): value is string {
  return typeof value === "string" && /^[0-9a-f]{40}$/.test(value);
}

function versionParts(tag: string) {
  const match = /^v(\d{4})\.(\d{2})\.(\d{2})-([1-9]\d*)$/.exec(tag);
  if (!match) return null;
  const [, year, month, day, build] = match;
  const date = Date.UTC(+year, +month - 1, +day);
  if (new Date(date).toISOString().slice(0, 10) !== [year, month, day].join("-") ||
      !Number.isSafeInteger(+build)) return null;
  return { date, build: +build };
}

// A different tag or branch revision alone does not establish upgrade eligibility.
export function compareRelease(installed: string, published: string) {
  const current = versionParts(installed);
  const latest = versionParts(published);
  if (!current || !latest) return "unknown";
  const order = latest.date - current.date || latest.build - current.build;
  return order === 0 ? "same" : order > 0 ? "newer" : "older";
}

type Props = {
  locale: Locale;
  t: (key: TranslationKey) => string;
  deployedVersion: string;
  deployedCommit: string;
  release: { tag: string; url: string; commit: string | null } | null | undefined;
  main: string | null | undefined;
};

export function AdminVersionStatus({ locale, t, deployedVersion, deployedCommit, release, main }: Props) {
  const copy = text[locale];
  const labels = releaseLabels[locale];
  const comparison = release ? compareRelease(deployedVersion, release.tag) : "unknown";
  const revision = !isRevision(deployedCommit) || !isRevision(main) ? "unknown" :
    main === deployedCommit ? "same" : "different";
  const published = isRevision(release?.commit) ? release.commit : null;
  const differentMain = published && isRevision(main) && published !== main;
  const changed = published && isRevision(deployedCommit) && published !== deployedCommit;
  const status = !published || !isRevision(deployedCommit) ? copy.unknown :
    comparison === "same" ? (changed ? labels.mismatch : t("adm.upToDate")) :
    comparison === "newer" && !changed ? copy.same : copy[comparison];
  const link = "underline decoration-paper/35 underline-offset-4 hover:text-paper focus-visible:text-paper";
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-1 text-xs leading-5 text-paper/70">
      <span>
        {t("adm.deployedVersion")} <bdi dir="ltr" className="font-mono text-paper">{deployedVersion}</bdi>
        {" · "}<bdi dir="ltr" className="font-mono" title={deployedCommit}>{deployedCommit.slice(0, 12)}</bdi>
      </span>
      <span>
        <bdi dir="ltr" className="font-mono">main</bdi>{" "}
        {isRevision(main) ? <>
          <a href={`${REPO}/commit/${main}`} className={link} target="_blank" rel="noreferrer">
            <bdi dir="ltr" className="font-mono">{main.slice(0, 12)}</bdi>
          </a> · {copy[revision]}
        </> : main === undefined ? t("adm.loading") : copy.unknown}
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {release ? <>
          {t("adm.latestRelease")} <bdi dir="ltr" className="font-mono">{release.tag}</bdi>
          {published && <>{" · "}<bdi dir="ltr" className="font-mono" title={published}>{published.slice(0, 12)}</bdi></>}
          {" · "}<span className={changed && (comparison === "newer" || comparison === "same") ? "text-amber-200" : undefined}>{status}</span>
          {differentMain && <span className="block">{labels.differs}</span>}
        </> : t(release === undefined ? "adm.loading" : "adm.releaseCheckUnavailable")}
      </span>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {changed && <a className={link} href={`${REPO}/compare/${deployedCommit}...${published}`} target="_blank" rel="noreferrer">
          {labels.changes}
        </a>}
        {differentMain && <a className={link} href={`${REPO}/compare/${published}...${main}`} target="_blank" rel="noreferrer">
          {labels.remaining}
        </a>}
        <a className={link} href={release?.url ?? REPO + "/releases"} target="_blank" rel="noreferrer">
          {t("adm.viewReleases")}
        </a>
        <a className={link} href={REPO + "/actions/workflows/ci.yml"} target="_blank" rel="noreferrer">
          GitHub Actions
        </a>
      </div>
    </div>
  );
}
