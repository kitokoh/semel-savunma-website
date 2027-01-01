import { useId, useRef } from "react";
import { ArrowUpRight, ExternalLink, Globe2, Inbox, Mail, Send, X } from "lucide-react";
import type { Locale } from "@/i18n/dictionary";

const copy = {
  fr: { open: "Webmails", title: "Ouvrir une messagerie", team: "Roundcube · Accès .com.tr à confirmer", only: "Comptes .com uniquement", hint: "Ouverture dans un nouvel onglet. Vérifiez le compte expéditeur avant l’envoi.", close: "Fermer" },
  en: { open: "Webmail", title: "Open a mailbox", team: "Roundcube · .com.tr access unverified", only: ".com accounts only", hint: "Opens in a new tab. Check the sending account before sending.", close: "Close" },
  tr: { open: "Web posta", title: "Posta kutusu aç", team: "Roundcube · .com.tr erişimi doğrulanmadı", only: "Yalnızca .com hesapları", hint: "Yeni sekmede açılır. Göndermeden önce gönderici hesabını kontrol edin.", close: "Kapat" },
  ar: { open: "بريد الويب", title: "فتح صندوق البريد", team: "Roundcube · لم يتم التحقق من وصول ‎.com.tr", only: "لحسابات ‎.com فقط", hint: "يفتح في علامة تبويب جديدة. تحقّق من حساب المرسل قبل الإرسال.", close: "إغلاق" },
  ru: { open: "Веб-почта", title: "Открыть почту", team: "Roundcube · Доступ .com.tr не подтверждён", only: "Только для аккаунтов .com", hint: "Откроется в новой вкладке. Перед отправкой проверьте адрес отправителя.", close: "Закрыть" },
  uk: { open: "Вебпошта", title: "Відкрити пошту", team: "Roundcube · Доступ .com.tr не підтверджено", only: "Лише для облікових записів .com", hint: "Відкриється в новій вкладці. Перед надсиланням перевірте адресу відправника.", close: "Закрити" },
} satisfies Record<Locale, Record<"open" | "title" | "team" | "only" | "hint" | "close", string>>;

// Fixed destinations only. Never transfer the active identity, a message ID or a return URL.
export function WebmailLauncher({ locale, resend }: { locale: Locale; resend: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const t = copy[locale];
  const destinations = [
    { name: "Semel · .com.tr", href: "https://webmail.semelsavunma.com.tr/", detail: t.team, icon: Inbox },
    { name: "Roundcube · .com", href: "https://webmail.semelsavunma.com/", detail: t.only, icon: Globe2 },
    { name: "Gmail", href: "https://mail.google.com/mail/", detail: "mail.google.com", icon: Mail },
    { name: "Outlook", href: "https://outlook.office.com/owa/", detail: "Microsoft 365", icon: Mail },
    ...(resend ? [{ name: "Resend", href: "https://resend.com/emails", detail: "resend.com", icon: Send }] : []),
  ];

  return <>
    <button type="button" className="btn btn--sm btn--ghost min-h-10 text-paper" aria-haspopup="dialog"
      aria-controls={id} onClick={() => dialog.current?.showModal()}>
      <ExternalLink size={15} aria-hidden="true" />{t.open}
    </button>
    <dialog ref={dialog} id={id} aria-labelledby={id + "-title"} aria-describedby={id + "-hint"}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto overscroll-contain rounded-2xl border border-paper/15 bg-steel p-4 text-start text-paper shadow-2xl backdrop:bg-black/65"
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
          event.currentTarget.close();
        }
      }}>
      <div className="flex items-center justify-between gap-2">
        <h2 id={id + "-title"} className="font-display text-lg font-semibold">{t.title}</h2>
        <button type="button" aria-label={t.close} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-paper/10 focus-visible:outline"
          onClick={() => dialog.current?.close()}><X size={19} aria-hidden="true" /></button>
      </div>
      <p id={id + "-hint"} className="mb-3 text-sm leading-5 text-paper/75">{t.hint}</p>
      <div className="grid gap-1.5">
        {destinations.map(({ name, href, detail, icon: Icon }) =>
          <a key={href} href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
            onClick={() => dialog.current?.close()}
            className="flex min-h-14 items-center gap-3 rounded-xl border border-paper/15 bg-ink/50 px-3 py-2 text-sm text-paper hover:border-brand-soft focus-visible:outline-2 focus-visible:outline-brand-soft">
            <Icon aria-hidden="true" className="shrink-0 text-brand-soft" size={19} />
            <span className="min-w-0 flex-1">
              <bdi dir="ltr" className="block font-semibold">{name}</bdi>
              <span className="block text-xs leading-5 text-paper/75">{detail}</span>
            </span>
            <ArrowUpRight aria-hidden="true" size={17} className="shrink-0 rtl:-scale-x-100" />
          </a>
        )}
      </div>
    </dialog>
  </>;
}
