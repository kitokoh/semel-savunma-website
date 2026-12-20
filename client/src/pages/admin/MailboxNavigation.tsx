import { ArrowLeft, CircleAlert, RefreshCw } from "lucide-react";

export const mailboxNavigationCopy = {
  fr: { back: "Retour aux messages", resume: "Reprendre le brouillon", clear: "Effacer le filtre", list: "La liste des messages n’a pas pu être actualisée.", read: "Impossible d’ouvrir ce message.", retry: "Réessayer" },
  en: { back: "Back to messages", resume: "Resume draft", clear: "Clear filter", list: "The message list could not be refreshed.", read: "This message could not be opened.", retry: "Retry" },
  tr: { back: "İletilere dön", resume: "Taslağa dön", clear: "Filtreyi temizle", list: "İleti listesi yenilenemedi.", read: "Bu ileti açılamadı.", retry: "Yeniden dene" },
  ar: { back: "العودة إلى الرسائل", resume: "متابعة المسودة", clear: "مسح عامل التصفية", list: "تعذّر تحديث قائمة الرسائل.", read: "تعذّر فتح هذه الرسالة.", retry: "إعادة المحاولة" },
  ru: { back: "К списку писем", resume: "Продолжить черновик", clear: "Сбросить фильтр", list: "Не удалось обновить список писем.", read: "Не удалось открыть письмо.", retry: "Повторить" },
  uk: { back: "До списку листів", resume: "Продовжити чернетку", clear: "Скинути фільтр", list: "Не вдалося оновити список листів.", read: "Не вдалося відкрити лист.", retry: "Повторити" },
} as const;

type Locale = keyof typeof mailboxNavigationCopy;
export type MailboxPane = "list" | "reader" | "composer";

export function mailboxPane(intent: MailboxPane, hasMessage: boolean, hasDraft: boolean): MailboxPane {
  if (intent === "reader" && hasMessage) return "reader";
  if (intent === "composer" && hasDraft) return "composer";
  return "list";
}

export function MailboxBackButton({ locale, disabled, onBack }: {
  locale: Locale; disabled?: boolean; onBack: () => void;
}) {
  return <button type="button" disabled={disabled} onClick={onBack}
    className="btn btn--sm btn--ghost mb-2 min-h-10 text-paper lg:hidden">
    <ArrowLeft size={17} aria-hidden="true" className="shrink-0 rtl:rotate-180" />
    {mailboxNavigationCopy[locale].back}
  </button>;
}

export function MailboxIssue({ text, locale, retry, pending = false }: {
  text: string; locale: Locale; retry: () => void; pending?: boolean;
}) {
  return <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-sm text-amber-100">
    <p role="alert" className="flex min-w-0 flex-1 items-start gap-2 [overflow-wrap:anywhere]">
      <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />{text}
    </p>
    <button type="button" disabled={pending} aria-busy={pending} onClick={retry}
      className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md px-2 font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-2 disabled:opacity-50">
      <RefreshCw size={14} aria-hidden="true" />{mailboxNavigationCopy[locale].retry}
    </button>
  </div>;
}
