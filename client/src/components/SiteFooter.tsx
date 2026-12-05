import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { Brand } from "./SiteHeader";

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
          </div>

          <div>
            <h4 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.18em] text-brass">{t("footer.nav")}</h4>
            <ul className="space-y-2.5 text-sm">
              {[
                { href: "/", key: "nav.home" as const },
                { href: "/kurumsal", key: "nav.company" as const },
                { href: "/kabiliyetler", key: "nav.capabilities" as const },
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
            <h4 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.18em] text-brass">{t("footer.domains")}</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/kabiliyetler" className="transition-colors hover:text-paper">
                  {t("footer.machining")}
                </Link>
              </li>
              <li>
                <Link href="/kabiliyetler" className="transition-colors hover:text-paper">
                  {t("footer.reverse")}
                </Link>
              </li>
              <li>
                <Link href="/kabiliyetler" className="transition-colors hover:text-paper">
                  {t("footer.quality")}
                </Link>
              </li>
              <li>
                <Link href="/urunler" className="transition-colors hover:text-paper">
                  {t("topbar.catalogue")}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="mb-4 font-mono text-[0.625rem] uppercase tracking-[0.18em] text-brass">{t("footer.contact")}</h4>
            <ul className="space-y-2.5 text-sm">
              <li className="whitespace-pre-line text-paper/60">{t("con.addressValue")}</li>
              <li>
                <a href="tel:+905161672310" className="transition-colors hover:text-paper" dir="ltr">
                  +90 516 167 23 10
                </a>
              </li>
              <li>
                <a href="mailto:info@messavunma.com" className="transition-colors hover:text-paper" dir="ltr">
                  info@messavunma.com
                </a>
              </li>
              <li className="text-paper/50">{t("footer.hours")}</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-paper/10 pt-6 text-[0.6875rem] text-paper/40 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {year} MES Arge Savunma Yatırım San. Tic. Ltd. Şti. {t("footer.rights")}
          </span>
          <span>{t("footer.demo")}</span>
        </div>
      </div>
    </footer>
  );
}
