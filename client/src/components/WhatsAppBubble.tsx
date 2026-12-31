import { useEffect, useMemo, useState } from "react";
import { useI18n, useCompany } from "@/i18n/I18nProvider";
import { contactPhone } from "@/lib/company-contact";
import { LOCALE_META, type Locale } from "@/i18n/dictionary";

/**
 * Pastille WhatsApp flottante de la vitrine.
 *
 * Elle accueille le visiteur dans SA langue — celle de la page, et à défaut
 * celle de son navigateur, même si la page est encore en turc — puis ouvre la
 * conversation avec un message déjà rédigé dans cette langue. Le numéro vient
 * de Admin → Réglages (`contact.phone`), comme le pied de page.
 */

/** Accueil + premier message, par langue. Le ton reste sobre : c'est un site B2B. */
const GREETING: Record<Locale, { hello: string; cta: string; message: string }> = {
  uk: {hello:"Вітаємо",cta:"Написати у WhatsApp",message:"Вітаю! Хочу дізнатися більше про продукцію Semel Savunma."},
  tr: {
    hello: "Hoş geldiniz",
    cta: "WhatsApp'tan yazın",
    message: "Merhaba, Semel Savunma ürünleriniz hakkında bilgi almak istiyorum.",
  },
  fr: {
    hello: "Bienvenue",
    cta: "Écrire sur WhatsApp",
    message: "Bonjour, je souhaite des informations sur vos pièces pour véhicules militaires.",
  },
  en: {
    hello: "Welcome",
    cta: "Chat on WhatsApp",
    message: "Hello, I would like information about your military vehicle parts.",
  },
  ar: {
    hello: "مرحبًا بكم",
    cta: "تواصل عبر واتساب",
    message: "مرحبًا، أرغب في الحصول على معلومات حول قطع غيار المركبات العسكرية لديكم.",
  },
  ru: {
    hello: "Добро пожаловать",
    cta: "Написать в WhatsApp",
    message: "Здравствуйте! Хочу узнать о ваших деталях для военной техники.",
  },
};

/** Langue du navigateur, restreinte aux langues du site. */
function browserLocale(): Locale | null {
  if (typeof navigator === "undefined") return null;
  const langs = [navigator.language, ...(navigator.languages ?? [])];
  for (const raw of langs) {
    const short = raw?.slice(0, 2).toLowerCase();
    if (short && (Object.keys(LOCALE_META) as Locale[]).includes(short as Locale)) return short as Locale;
  }
  return null;
}

export default function WhatsAppBubble() {
  const { locale, t, dir } = useI18n();
  const { read } = useCompany();
  const { phoneHref } = contactPhone(read);

  // La pastille s'ouvre une fois : elle ne doit pas gêner la lecture de la page.
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setOpen(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  // Une page sans numéro configuré ne montre rien plutôt qu'un lien mort.
  const waNumber = phoneHref.replace("+", "");

  const greeting = useMemo(() => {
    const nav = browserLocale();
    // Le visiteur est accueilli dans la langue de la page ; si la page a été
    // forcée en turc (première visite sur `/`), on suit son navigateur.
    const spoken: Locale = locale !== "tr" ? locale : (nav ?? locale);
    return GREETING[spoken] ?? GREETING.tr;
  }, [locale]);

  if (!waNumber) return null;

  const href = `https://wa.me/${waNumber}?text=${encodeURIComponent(greeting.message)}`;
  const side = dir === "rtl" ? { left: "1rem", bottom: "4rem" } : { right: "1rem" };

  return (
    <div className="fixed bottom-5 z-40 flex items-end gap-3 print:hidden" style={side}>
      {open && !dismissed && (
        <div
          className="relative mb-1 max-w-[min(16rem,calc(100vw-7rem))] rounded-2xl border border-ink/10 bg-white p-4 shadow-xl [body:has([data-explorer])_&]:hidden"
          role="status"
          aria-live="polite"
        >
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label={t("wa.close")}
            className="absolute -top-2 -right-2 grid h-6 w-6 place-items-center rounded-full bg-ink text-xs text-white"
            style={{ position: "absolute" }}
          >
            ×
          </button>
          <p className="text-sm font-semibold text-ink">{greeting.hello} 👋</p>
          <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink/70">{t("wa.intro")}</p>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setDismissed(true)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3.5 py-2 text-[0.8125rem] font-semibold text-white"
          >
            {greeting.cta} <span aria-hidden="true">↗</span>
          </a>
        </div>
      )}

      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={greeting.cta}
        title={greeting.cta}
        onClick={() => setDismissed(true)}
        className="grid h-14 w-14 place-items-center rounded-full bg-[#25D366] shadow-lg shadow-black/25 transition hover:scale-105"
      >
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-white" aria-hidden="true">
          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.19 8.19 0 0 1 2.41 5.83c0 4.55-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.24-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.01-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.42h-.47c-.17 0-.43.06-.66.31-.22.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29Z" />
        </svg>
      </a>
    </div>
  );
}
