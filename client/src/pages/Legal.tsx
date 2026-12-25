import { Link, useRoute } from "wouter";
import { useI18n, useCompany } from "@/i18n/I18nProvider";
import { PageHero } from "@/components/ui-kit";
import { COMPANY, legalContact, type LegalBlock, type LegalDoc } from "@/content/legal";
import { mesafeliSatis } from "@/content/legal-mesafeli";
import { kisiselVeriler } from "@/content/legal-kvkk";
import { gizlilik } from "@/content/legal-gizlilik";
import { iptalIade } from "@/content/legal-iptal";

/** Les 4 pages légales publiées par le site d'origine. */
export const LEGAL_DOCS: LegalDoc[] = [mesafeliSatis, kisiselVeriler, gizlilik, iptalIade];

/**
 * Titre ou chapeau dans la langue demandée. Les quatre documents sont rédigés
 * dans les six langues du site (TR / FR / AR / EN / RU / UK) ; une langue inconnue
 * retombe sur le français, comme le rendu serveur, pour que les deux textes
 * concordent.
 */
function pick(doc: LegalDoc, field: "title" | "intro", locale: string) {
  if (locale === "tr") return field === "title" ? doc.titleTr : doc.introTr;
  if (locale === "ar") return field === "title" ? doc.titleAr : doc.introAr;
  if (locale === "en") return field === "title" ? doc.titleEn : doc.introEn;
  if (locale === "ru") return field === "title" ? doc.titleRu : doc.introRu;
  if (locale === "uk") return field === "title" ? doc.titleUk : doc.introUk;
  return field === "title" ? doc.titleFr : doc.introFr;
}

function body(doc: LegalDoc, locale: string): LegalBlock[] {
  if (locale === "tr") return doc.bodyTr;
  if (locale === "ar") return doc.bodyAr;
  if (locale === "en") return doc.bodyEn;
  if (locale === "ru") return doc.bodyRu;
  if (locale === "uk") return doc.bodyUk;
  return doc.bodyFr;
}

/**
 * Ancre stable d'un titre : les titres des quatre documents sont rédigés dans
 * cinq langues, leur texte ne peut donc pas servir d'identifiant. Le rang du
 * titre dans le document, lui, ne change pas d'une langue à l'autre.
 */
function headingId(index: number) {
  return `madde-${index + 1}`;
}

function Block({ block, index }: { block: LegalBlock; index: number }) {
  if (block.kind === "h") {
    return (
      <h2
        id={headingId(index)}
        className="scroll-mt-24 mt-10 mb-3 border-t border-hairline pt-6 font-display text-xl font-semibold text-ink first:mt-0 first:border-0 first:pt-0"
      >
        {block.text}
      </h2>
    );
  }
  if (block.kind === "list") {
    return (
      <ul className="my-4 space-y-2 ps-5">
        {block.items.map((it, i) => (
          <li
            key={i}
            className="list-disc text-sm leading-relaxed text-muted-foreground marker:text-brand"
          >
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
  // Identité et coordonnées saisies dans Admin → Réglages : la page légale ne
  // doit pas dépendre d'une constante compilée pour afficher le vendeur.
  const { read } = useCompany();
  const legalName = read("company.legal", COMPANY.legalName);
  const address = read("contact.address", COMPANY.address);
  const email = read("contact.email", COMPANY.email);
  const phone = read("contact.phone", COMPANY.phone);
  const phoneHref = read("contact.phone", COMPANY.phoneHref).replace(/\s/g, "");
  const taxOffice = read("contact.tax_office", COMPANY.taxOffice);
  const taxNumber = read("contact.tax_number", COMPANY.taxNumber);
  const ncage = read("company.ncage", COMPANY.ncage);
  // MERSİS et sicil : vides tant que la société ne les a pas fournis. La page
  // n'affiche pas de ligne vide.
  const mersis = read("company.mersis", COMPANY.mersis);
  const sicil = read("company.sicil", COMPANY.sicil);
  const [, params] = useRoute("/yasal/:slug");
  const doc = LEGAL_DOCS.find((d) => d.slug === params?.slug);

  if (!doc) {
    return (
      <main id="main-content" tabIndex={-1}>
        <PageHero
          crumb={t("legal.crumb")}
          title={t("legal.notFound")}
          sub=""
          image="/images/components.jpg"
        />
        <div className="wrap py-16">
          <Link href="/" className="btn btn--dark">
            {t("legal.backHome")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1}>
      <PageHero
        crumb={t("legal.crumb")}
        title={pick(doc, "title", locale)}
        sub={pick(doc, "intro", locale)}
        image="/images/components.jpg"
      />

      <section className="py-12 md:py-16">
        <div className="wrap grid gap-10 lg:grid-cols-[1fr_18rem] lg:items-start">
          <article className="max-w-3xl">
            <p className="eyebrow mb-6">{doc.eyebrow}</p>

            {/* Sommaire du document : un texte légal se lit en sautant à la
                clause qui concerne le visiteur, pas en défilant. */}
            {(() => {
              const heads = body(doc, locale)
                .map((b, i) => ({ b, i }))
                .filter((x) => x.b.kind === "h");
              if (heads.length < 3) return null;
              return (
                <nav
                  aria-label={t("legal.contents")}
                  className="mb-8 border border-hairline bg-paper-2 p-4 md:p-5"
                >
                  <p className="eyebrow mb-2">{t("legal.contents")}</p>
                  <ol className="grid gap-1 sm:grid-cols-2">
                    {heads.map((h, n) => (
                      <li key={h.i}>
                        <a
                          href={`#${headingId(h.i)}`}
                          className="flex gap-2 py-0.5 text-sm text-muted-foreground transition-colors hover:text-ink"
                        >
                          <span className="font-mono text-[0.625rem] text-brand">
                            {String(n + 1).padStart(2, "0")}
                          </span>
                          <span>{(h.b as { text: string }).text}</span>
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              );
            })()}
            {body(doc, locale).map((b, i) => (
              <Block key={i} block={legalContact(b, email)} index={i} />
            ))}

            {/* Coordonnées du responsable, reprises du site d'origine. */}
            <div className="mt-12 border border-hairline bg-paper-2 p-6">
              <p className="eyebrow mb-3">{t("legal.contactTitle")}</p>
              <p className="text-sm font-semibold text-ink">{legalName}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{address}</p>
              <p className="mt-2 text-sm text-muted-foreground" dir="ltr">
                <a href={`mailto:${email}`} className="hover:text-ink">
                  {email}
                </a>{" "}
                ·{" "}
                <a href={`tel:${phoneHref}`} className="hover:text-ink">
                  {phone}
                </a>
              </p>
              <dl className="mt-4 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                <div className="flex gap-1.5">
                  <dt>{t("legal.taxOffice")}</dt>
                  <dd className="font-mono text-ink">{taxOffice}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt>{t("legal.taxNumber")}</dt>
                  <dd className="font-mono text-ink" dir="ltr">
                    {taxNumber}
                  </dd>
                </div>
                {/* MERSİS et sicil ne s'affichent que s'ils sont renseignés :
                    un identifiant inventé vaut moins qu'une ligne absente. */}
                {ncage ? (
                  <div className="flex gap-1.5">
                    <dt>NCAGE</dt>
                    <dd className="font-mono text-ink" dir="ltr">
                      {ncage}
                    </dd>
                  </div>
                ) : null}
                {mersis ? (
                  <div className="flex gap-1.5">
                    <dt>MERSİS</dt>
                    <dd className="font-mono text-ink" dir="ltr">
                      {mersis}
                    </dd>
                  </div>
                ) : null}
                {sicil ? (
                  <div className="flex gap-1.5">
                    <dt>Sicil</dt>
                    <dd className="font-mono text-ink" dir="ltr">
                      {sicil}
                    </dd>
                  </div>
                ) : null}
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
