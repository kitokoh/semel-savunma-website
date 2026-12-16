import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useI18n, useCompany } from "@/i18n/I18nProvider";
import { Brand } from "./SiteHeader";
import { COMPANY } from "@/content/legal";
import { onSoundChange, play, setSoundEnabled, soundEnabled } from "@/lib/sound";

/**
 * Interrupteur des retours sonores.
 *
 * Placé dans le pied de page, à côté des préférences cookies : c'est un réglage
 * de confort, pas une fonction du site. Désactivé par défaut, il ne joue rien
 * tant que le visiteur ne l'active pas lui-même.
 */
function SoundToggle() {
  const { t } = useI18n();
  const [on, setOn] = useState(soundEnabled);

  useEffect(() => onSoundChange(setOn), []);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={t("sound.label")}
      onClick={() => {
        setSoundEnabled(!on);
        if (!on) play("toggle");
      }}
      className="group inline-flex items-center gap-2 rounded-full border border-paper/20 px-3 py-1.5 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-paper/60 transition hover:border-brand/60 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
      title={on ? t("sound.onHint") : t("sound.offHint")}
    >
      <span aria-hidden="true" className="relative flex h-3.5 w-3.5 items-center justify-center">
        {on ? (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M4 9v6h4l5 4V5L8 9H4z" />
            <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M4 9v6h4l5 4V5L8 9H4z" />
            <path d="M17 9l4 6M21 9l-4 6" />
          </svg>
        )}
      </span>
      <span>{t("sound.toggle")}</span>
      <span className={on ? "text-brand" : "text-paper/40"}>{on ? t("sound.on") : t("sound.off")}</span>
    </button>
  );
}

export default function SiteFooter() {
  const { t, locale } = useI18n();
  // Valeurs saisies dans Admin → Réglages, repli sur les constantes du site.
  const { read } = useCompany();
  const ncage = read("company.ncage", COMPANY.ncage);
  const taxNumber = read("contact.tax_number", COMPANY.taxNumber);
  const legalName = read("company.legal", COMPANY.legalName);
  const taxOffice = read("contact.tax_office", COMPANY.taxOffice);
  const phone = read("contact.phone", COMPANY.phone);
  const phoneHref = read("contact.phone", COMPANY.phoneHref).replace(/\s/g, "");
  const email = read("contact.email", COMPANY.email);
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-ink/15 bg-ink text-paper/70">
      <div className="wrap py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
          <div>
            <Brand light />
            <p className="mt-4 font-mono text-[0.625rem] uppercase tracking-[0.14em] text-brand">{t("footer.tagline")}</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-paper/60">{t("footer.about")}</p>
            {/* Identifiants défense publiés par la société sur son site. */}
            <dl className="mt-5 grid max-w-xs gap-px bg-paper/10">
              {[
                { k: "NCAGE", v: ncage, accent: true },
                { k: t("footer.taxNumber"), v: taxNumber, accent: false },
                { k: t("footer.nspa"), v: `NCAGE ${ncage}`, accent: false },
              ].map((row) => (
                <div key={row.k} className="flex items-baseline justify-between gap-3 bg-ink px-2.5 py-1.5">
                  <dt className="font-mono text-[0.5625rem] uppercase tracking-[0.1em] text-paper/40">{row.k}</dt>
                  <dd className={`font-mono text-[0.6875rem] ${row.accent ? "text-brand" : "text-paper/70"}`} dir="ltr">
                    {row.v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h2 className="footer-head">{t("footer.nav")}</h2>
            <ul className="space-y-2.5 text-sm">
              {[
                { href: "/", key: "nav.home" as const },
                { href: "/kurumsal", key: "nav.company" as const },
                { href: "/kabiliyetler", key: "nav.capabilities" as const },
                { href: "/kurumsal/arge", key: "footer.arge" as const },
                { href: "/kurumsal/uretim", key: "footer.machining" as const },
                { href: "/kurumsal/tedarik", key: "footer.supply" as const },
                { href: "/kurumsal/sertifikalar", key: "footer.quality" as const },
                { href: "/kurumsal/referanslar", key: "footer.references" as const },
                { href: "/urunler", key: "nav.products" as const },
                { href: "/blog", key: "blog.title" as const },
                { href: "/iletisim", key: "nav.contact" as const },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="footer-link">
                    {t(l.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            {/* Colonne « Alışveriş » du site d'origine : le formulaire de retour
                et les conditions d'annulation sont à un clic du pied de page. */}
            <h2 className="footer-head">{t("footer.shopping")}</h2>
            <ul className="mb-8 space-y-2.5 text-sm">
              <li>
                <Link href="/iade-ve-iptal-formu" className="footer-link">
                  {t("footer.returns")}
                </Link>
              </li>
              <li>
                <Link href="/yasal/iptal-ve-iade" className="footer-link">
                  {t("legal.iptal")}
                </Link>
              </li>
              <li>
                <Link href="/urunler" className="footer-link">
                  {t("nav.products")}
                </Link>
              </li>
            </ul>
            <h2 className="footer-head mt-7">{t("footer.legal")}</h2>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/yasal/mesafeli-satis-sozlesmesi" className="footer-link">
                  {t("legal.mesafeli")}
                </Link>
              </li>
              <li>
                <Link href="/yasal/kisisel-veriler-politikasi" className="footer-link">
                  {t("legal.kvkk")}
                </Link>
              </li>
              <li>
                <Link href="/yasal/gizlilik-ve-guvenlik" className="footer-link">
                  {t("legal.gizlilik")}
                </Link>
              </li>
              <li>
                <Link href="/yasal/iptal-ve-iade" className="footer-link">
                  {t("legal.iptal")}
                </Link>
              </li>
            </ul>
            <button type="button" onClick={() => window.dispatchEvent(new Event("semel:cookie-preferences"))}
              className="mt-4 text-left text-sm text-paper/60 underline decoration-paper/25 underline-offset-4 transition hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
              {{ tr:"Çerez tercihleri", fr:"Préférences cookies", en:"Cookie preferences", ar:"تفضيلات ملفات تعريف الارتباط", ru:"Настройки cookie", uk:"Налаштування файлів cookie" }[locale]}
            </button>
            <div className="mt-4">
              <SoundToggle />
            </div>
          </div>

          <div>
            <h2 className="footer-head">{t("footer.contact")}</h2>
            <address className="space-y-2.5 text-sm not-italic">
              <p className="whitespace-pre-line text-paper/60">{t("con.addressValue")}</p>
              <p>
                <a href={`tel:${phoneHref}`} className="footer-link" dir="ltr">
                  {phone}
                </a>
              </p>
              <p>
                <a href={`mailto:${email}`} className="footer-link" dir="ltr">
                  {email}
                </a>
              </p>
              <p>
                <a
                  href={`https://wa.me/${phoneHref.replace("+", "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-link inline-flex items-center gap-1.5"
                >
                  {t("footer.whatsapp")} <span aria-hidden="true">↗</span>
                </a>
              </p>
              <p className="text-[0.8125rem] text-paper/50">{t("footer.hours")}</p>
            </address>
          </div>
        </div>

        <div className="mt-12 border-t border-paper/10 pt-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            {/* Libellés repris des certificats publiés — aucun n'est inventé. */}
            <ul aria-label={t("footer.certs")} className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {["ISO 9001", "ISO 14001", "ISO 45001", `NCAGE ${ncage}`].map((c) => (
                <li
                  key={c}
                  className="border border-paper/15 px-2.5 py-1 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper/55"
                  dir="ltr"
                >
                  {c}
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-paper/40">
                {t("footer.madeIn")}
              </span>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="inline-flex items-center gap-1.5 border border-paper/20 px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-paper/70 transition-colors hover:border-brand hover:text-paper"
              >
                <span aria-hidden="true">↑</span> {t("footer.top")}
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-1 border-t border-paper/10 pt-4 text-[0.6875rem] text-paper/40 sm:flex-row sm:items-center sm:justify-between">
            <span>
              © {year} {legalName} {t("footer.rights")}
            </span>
            <span className="font-mono uppercase tracking-[0.08em]" dir="ltr">
              {taxOffice} · {taxNumber}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
