import { Link, useRoute } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { PageHero } from "@/components/ui-kit";
import { COMPANY, type LegalBlock, type LegalDoc } from "@/content/legal";
import { mesafeliSatis } from "@/content/legal-mesafeli";
import { kisiselVeriler } from "@/content/legal-kvkk";
import { gizlilik } from "@/content/legal-gizlilik";
import { iptalIade } from "@/content/legal-iptal";

/** Les 4 pages légales publiées par le site d'origine. */
export const LEGAL_DOCS: LegalDoc[] = [mesafeliSatis, kisiselVeriler, gizlilik, iptalIade];

/**
 * Titre ou chapeau dans la langue demandée. Les quatre documents sont rédigés
 * en TR / FR / AR / EN (issue #10) ; le russe, non traduit, retombe sur le
 * français — comme le rendu serveur, pour que les deux textes concordent.
 */
function pick(doc: LegalDoc, field: "title" | "intro", locale: string) {
  if (locale === "tr") return field === "title" ? doc.titleTr : doc.introTr;
  if (locale === "ar") return field === "title" ? doc.titleAr : doc.introAr;
  if (locale === "en") return field === "title" ? doc.titleEn : doc.introEn;
  return field === "title" ? doc.titleFr : doc.introFr;
}

function body(doc: LegalDoc, locale: string): LegalBlock[] {
  if (locale === "tr") return doc.bodyTr;
  if (locale === "ar") return doc.bodyAr;
  if (locale === "en") return doc.bodyEn;
  return doc.bodyFr;
}

function Block({ block }: { block: LegalBlock }) {
  if (block.kind === "h") {
    return (
      <h2 className="mt-10 mb-3 border-t border-hairline pt-6 font-display text-xl font-semibold text-ink first:mt-0 first:border-0 first:pt-0">
        {block.text}
      </h2>
    );
  }
  if (block.kind === "list") {
    return (
      <ul className="my-4 space-y-2 ps-5">
        {block.items.map((it, i) => (
          <li key={i} className="list-disc text-sm leading-relaxed text-muted-foreground marker:text-brand">
            {it}
          </li>
        ))}
      </ul>
    );
  }
  return <p className="my-3 text-sm leading-relaxed text-muted-foreground">{block.text}</p>;
}

export default function Legal() {
  const { t, locale } = useI18n();
  const [, params] = useRoute("/yasal/:slug");
  const doc = LEGAL_DOCS.find((d) => d.slug === params?.slug);

  if (!doc) {
    return (
      <main>
        <PageHero crumb={t("legal.crumb")} title={t("legal.notFound")} sub="" image="/images/components.jpg" />
        <div className="wrap py-16">
          <Link href="/" className="btn btn--dark">
            {t("legal.backHome")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main>
      <PageHero crumb={t("legal.crumb")} title={pick(doc, "title", locale)} sub={pick(doc, "intro", locale)} image="/images/components.jpg" />

      <section className="py-12 md:py-16">
        <div className="wrap grid gap-10 lg:grid-cols-[1fr_18rem] lg:items-start">
          <article className="max-w-3xl">
            <p className="eyebrow mb-6">{doc.eyebrow}</p>
            {body(doc, locale).map((b, i) => (
              <Block key={i} block={b} />
            ))}

            {/* Coordonnées du responsable, reprises du site d'origine. */}
            <div className="mt-12 border border-hairline bg-paper-2 p-6">
              <p className="eyebrow mb-3">{t("legal.contactTitle")}</p>
              <p className="text-sm font-semibold text-ink">{COMPANY.legalName}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{COMPANY.address}</p>
              <p className="mt-2 text-sm text-muted-foreground" dir="ltr">
                <a href={`mailto:${COMPANY.email}`} className="hover:text-ink">
                  {COMPANY.email}
                </a>{" "}
                ·{" "}
                <a href={`tel:${COMPANY.phoneHref}`} className="hover:text-ink">
                  {COMPANY.phone}
                </a>
              </p>
              <dl className="mt-4 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                <div className="flex gap-1.5">
                  <dt>MERSİS</dt>
                  <dd className="font-mono text-ink" dir="ltr">
                    {COMPANY.mersis}
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt>{t("legal.tradeRegistry")}</dt>
                  <dd className="font-mono text-ink" dir="ltr">
                    {COMPANY.tradeRegistry}
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt>{t("legal.taxOffice")}</dt>
                  <dd className="font-mono text-ink">{COMPANY.taxOffice}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt>{t("legal.taxNumber")}</dt>
                  <dd className="font-mono text-ink" dir="ltr">
                    {COMPANY.taxNumber}
                  </dd>
                </div>
              </dl>
            </div>
          </article>

          {/* Sommaire des 4 pages légales. */}
          <aside className="lg:sticky lg:top-24">
            <p className="eyebrow mb-3">{t("legal.otherDocs")}</p>
            <ul className="space-y-1 border-s border-hairline ps-4">
              {LEGAL_DOCS.map((d) => (
                <li key={d.slug}>
                  <Link
                    href={`/yasal/${d.slug}`}
                    className={
                      d.slug === doc.slug
                        ? "block py-1.5 text-sm font-semibold text-ink"
                        : "block py-1.5 text-sm text-muted-foreground transition-colors hover:text-ink"
                    }
                  >
                    {pick(d, "title", locale)}
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </section>
    </main>
  );
}
