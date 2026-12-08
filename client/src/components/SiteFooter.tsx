import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { Brand } from "./SiteHeader";
import { COMPANY } from "@/content/legal";

export default function SiteFooter() {
  const { t } = useI18n();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-ink/15 bg-ink text-paper/70">
      <div className="wrap py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
          <div>
            <Brand light />
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-paper/60">{t("footer.about")}</p>
            {/* Identifiants défense publiés par la société sur son site. */}
            <dl className="mt-5 space-y-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/40">
              <div className="flex gap-2">
                <dt>NCAGE</dt>
                <dd className="text-brand" dir="ltr">
                  {COMPANY.ncage}
                </dd>
              </div>
              <div className="flex gap-2">
                <dt>MERSİS</dt>
                <dd dir="ltr">{COMPANY.mersis}</dd>
              </div>
              <div className="flex gap-2">
                <dt>{t("footer.taxNumber")}</dt>
                <dd dir="ltr">{COMPANY.taxNumber}</dd>
              </div>
              <div className="flex gap-2">
                <dt>{t("footer.nspa")}</dt>
                <dd dir="ltr">NCAGE {COMPANY.ncage}</dd>
              </div>
            </dl>
          </div>

          <div>
            <h4 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.18em] text-brand">{t("footer.nav")}</h4>
            <ul className="space-y-2.5 text-sm">
              {[
                { href: "/", key: "nav.home" as const },
                { href: "/kurumsal", key: "nav.company" as const },
                { href: "/kurumsal/arge", key: "footer.arge" as const },
                { href: "/kurumsal/uretim", key: "footer.machining" as const },
                { href: "/kurumsal/tedarik", key: "footer.supply" as const },
                { href: "/kurumsal/sertifikalar", key: "footer.quality" as const },
                { href: "/kurumsal/referanslar", key: "footer.references" as const },
                { href: "/urunler", key: "nav.products" as const },
                { href: "/iletisim", key: "nav.contact" as const },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors hover:text-paper">
                    {t(l.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            {/* Colonne « Alışveriş » du site d'origine : le formulaire de retour
                et les conditions d'annulation sont à un clic du pied de page. */}
            <h4 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.18em] text-brand">
              {t("footer.shopping")}
            </h4>
            <ul className="mb-8 space-y-2.5 text-sm">
              <li>
                <Link href="/iade-ve-iptal-formu" className="transition-colors hover:text-paper">
                  {t("footer.returns")}
                </Link>
              </li>
              <li>
                <Link href="/yasal/iptal-ve-iade" className="transition-colors hover:text-paper">
                  {t("legal.iptal")}
                </Link>
              </li>
              <li>
                <Link href="/urunler" className="transition-colors hover:text-paper">
                  {t("nav.products")}
                </Link>
              </li>
            </ul>

            <h4 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.18em] text-brand">{t("footer.legal")}</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/yasal/mesafeli-satis-sozlesmesi" className="transition-colors hover:text-paper">
                  {t("legal.mesafeli")}
                </Link>
              </li>
              <li>
                <Link href="/yasal/kisisel-veriler-politikasi" className="transition-colors hover:text-paper">
                  {t("legal.kvkk")}
                </Link>
              </li>
              <li>
                <Link href="/yasal/gizlilik-ve-guvenlik" className="transition-colors hover:text-paper">
                  {t("legal.gizlilik")}
                </Link>
              </li>
              <li>
                <Link href="/yasal/iptal-ve-iade" className="transition-colors hover:text-paper">
                  {t("legal.iptal")}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.18em] text-brand">{t("footer.contact")}</h4>
            <ul className="space-y-2.5 text-sm">
              <li className="whitespace-pre-line text-paper/60">{t("con.addressValue")}</li>
              <li>
                <a href={`tel:${COMPANY.phoneHref}`} className="transition-colors hover:text-paper" dir="ltr">
                  {COMPANY.phone}
                </a>
              </li>
              <li>
                <a href={`mailto:${COMPANY.email}`} className="transition-colors hover:text-paper" dir="ltr">
                  {COMPANY.email}
                </a>
              </li>
              <li>
                <a
                  href={`https://wa.me/${COMPANY.phoneHref.replace("+", "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-paper"
                >
                  WhatsApp
                </a>
              </li>
              <li className="text-paper/50">{t("footer.hours")}</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-paper/10 pt-6 text-[0.6875rem] text-paper/40 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {year} {COMPANY.legalName} {t("footer.rights")}
          </span>
          <span className="font-mono" dir="ltr">
            {t("footer.taxLine")} {COMPANY.taxOffice} / {COMPANY.taxNumber} · {t("footer.registryLine")}{" "}
            {COMPANY.tradeRegistry}
          </span>
        </div>
      </div>
    </footer>
  );
}
