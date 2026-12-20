import { useEffect, useId, useRef } from "react";
import { Activity as ActivityIcon } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
const words: Record<string,string[]> = {
  fr:["Activité récente","Compte créé","Demande reçue","Retour demandé","Nouvelle commande","Devis envoyé","Suivi de commande","Document ajouté"],
  tr:["Son etkinlikler","Yeni hesap","Yeni talep","İade talebi","Yeni sipariş","Teklif gönderildi","Sipariş durumu","Yeni belge"],
  en:["Recent activity","New account","New request","Return request","New order","Quote sent","Order update","New document"],
  ar:["النشاط الأخير","حساب جديد","طلب جديد","طلب إرجاع","طلب شراء","عرض سعر","تحديث الطلب","مستند جديد"],
  ru:["События","Новый аккаунт","Запрос","Возврат","Новый заказ","Предложение","Статус заказа","Документ"],
};
const ukrainian = ["Нещодавня активність","Новий обліковий запис","Новий запит","Запит на повернення","Нове замовлення","Пропозицію надіслано","Стан замовлення","Новий документ"];
const emptyCopy = { fr:"Aucune activité récente.", tr:"Son etkinlik yok.", en:"No recent activity.", ar:"لا توجد أنشطة حديثة.", ru:"Нет недавних событий.", uk:"Немає нещодавньої активності." };
const ACTIVITY_ACTIONS = ["","account","request","return","order","offer","status","file"];

export function Activity({ toolbar = false }: { toolbar?: boolean } = {}) {
  const {locale}=useI18n();
  const labels=toolbar && locale === "uk" ? ukrainian : words[locale]??words.en;
  const popover = useRef<HTMLDetailsElement>(null);
  const heading = useId();
  useEffect(() => {
    if (!toolbar) return;
    function onOutside(event: PointerEvent) {
      const details = popover.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    }
    document.addEventListener("pointerdown", onOutside);
    return () => document.removeEventListener("pointerdown", onOutside);
  }, [toolbar]);
  const result=trpc.activity.useQuery(undefined,{refetchInterval:60000, retry:1});
  const rows=result.data??[];
  const count = result.isError ? "!" : result.isLoading ? "…" : rows.length;
  const list = <ol className="max-h-64 overflow-auto">{rows.map((r,i)=><li key={i} className="flex flex-wrap justify-between gap-2 py-1">
    <span>{labels[ACTIVITY_ACTIONS.indexOf(r.kind)]} {r.ref}</span>
    <time dateTime={r.at}>{new Date(r.at).toLocaleString(locale)}</time>
  </li>)}</ol>;
  if (!toolbar) return <details className="mb-4 border-b border-current/15 pb-3 text-sm">
    <summary className="cursor-pointer">{labels[0]} · {count}</summary>
    {result.isError && <button onClick={()=>void result.refetch()}>↻ {labels[0]}</button>}
    {list}
  </details>;
  return <details ref={popover} name="semel-admin-header-popover" className="relative"
    onKeyDown={event=>{
      if (event.key !== "Escape" || !popover.current?.open) return;
      event.preventDefault();
      event.stopPropagation();
      popover.current.open = false;
      popover.current.querySelector("summary")?.focus();
    }}>
    <summary aria-label={labels[0]} title={labels[0]}
      className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
      <ActivityIcon className="h-4 w-4" aria-hidden="true" />
    </summary>
    <section aria-labelledby={heading}
      className="absolute end-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-1.5rem))] space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 shadow-xl">
      <h2 id={heading} className="font-semibold">{labels[0]} · {count}</h2>
      {result.isError ? <button type="button" className="text-brand underline" onClick={()=>void result.refetch()}>↻ {labels[0]}</button>
        : !result.isLoading && !rows.length ? <p className="text-slate-600">{emptyCopy[locale]}</p> : list}
    </section>
  </details>;
}
