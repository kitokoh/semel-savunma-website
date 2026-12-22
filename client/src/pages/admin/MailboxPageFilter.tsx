import { useId, useRef } from "react";
import { Search } from "lucide-react";
import type { Locale } from "@/i18n/dictionary";
import { mailboxUi } from "./mailbox-compose";
import { mailboxNavigationCopy } from "./MailboxNavigation";

const pageFilterCopy = {
  fr: { hint: "Objet ou adresse · page chargée uniquement.", count: "{shown} sur {total} messages sur cette page." },
  en: { hint: "Subject or address · current page only.", count: "{shown} of {total} messages on this page." },
  tr: { hint: "Konu veya adres · yalnızca bu sayfa.", count: "Bu sayfada {total} iletiden {shown} tanesi gösteriliyor." },
  ar: { hint: "الموضوع أو العنوان · الصفحة الحالية فقط.", count: "تُعرض {shown} من أصل {total} رسالة في هذه الصفحة." },
  ru: { hint: "Тема или адрес · только текущая страница.", count: "На этой странице показано {shown} из {total} писем." },
  uk: { hint: "Тема або адреса · лише поточна сторінка.", count: "На цій сторінці показано {shown} з {total} листів." },
} satisfies Record<Locale, { hint: string; count: string }>;

type SearchableSummary = { subject?: string | null; from?: string | null; to?: readonly string[] | null };

function matchText(value: string, locale: Locale) {
  // Case-fold first for Turkish dotted İ. Keep marks on non-Latin scripts
  // (e.g. Ukrainian ї/і are different letters).
  return value.toLocaleLowerCase(locale).normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1").normalize("NFC");
}

export function filterMailboxPage<T extends SearchableSummary>(rows: readonly T[], query: string, locale: Locale): readonly T[] {
  const terms = matchText(query, locale).trim().split(/\s+/u).filter(Boolean);
  if (!terms.length) return rows;
  return rows.filter(row => {
    const fields = [row.subject ?? "", row.from ?? "", ...(row.to ?? [])].map(text=>matchText(text, locale));
    return terms.every(term=>fields.some(field=>field.includes(term)));
  });
}

export function MailboxPageFilter({ locale, filter, onFilter, shown, total }:
  { locale: Locale; filter: string; onFilter: (next: string) => void; shown: number; total: number }) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const hint = pageFilterCopy[locale];
  const format = new Intl.NumberFormat(locale);
  const count = hint.count.replace("{shown}", format.format(shown)).replace("{total}", format.format(total));
  return <div className="space-y-2 border-b border-paper/15 px-4 py-3">
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1 basis-40 text-sm text-paper/75">
        {mailboxUi[locale].filter}
        <span className="relative mt-1 block">
          <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-paper/65" aria-hidden="true"/>
          <input ref={input} type="search" className="input w-full border-paper/20 bg-ink ps-9 text-paper" aria-describedby={hintId}
            value={filter} maxLength={180} onChange={event=>onFilter(event.target.value)}/>
        </span>
      </label>
      {filter && <button type="button" className="btn btn--sm btn--ghost text-paper"
        onClick={()=>{onFilter("");input.current?.focus();}}>
        {mailboxNavigationCopy[locale].clear}
      </button>}
    </div>
    <p id={hintId} className="text-xs text-paper/70">{hint.hint}</p>
    <p role="status" aria-atomic="true" className="text-xs font-medium text-paper/80">
      {filter.trim() && (shown ? count : mailboxUi[locale].noMatch)}
    </p>
  </div>;
}
