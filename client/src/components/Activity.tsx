import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
const words: Record<string,string[]> = {
  fr:["Activité récente","Compte créé","Demande reçue","Retour demandé","Nouvelle commande","Devis envoyé","Suivi de commande","Document ajouté"],
  tr:["Son etkinlikler","Yeni hesap","Yeni talep","İade talebi","Yeni sipariş","Teklif gönderildi","Sipariş durumu","Yeni belge"],
  en:["Recent activity","New account","New request","Return request","New order","Quote sent","Order update","New document"],
  ar:["النشاط الأخير","حساب جديد","طلب جديد","طلب إرجاع","طلب شراء","عرض سعر","تحديث الطلب","مستند جديد"],
  ru:["События","Новый аккаунт","Запрос","Возврат","Новый заказ","Предложение","Статус заказа","Документ"],
};
export function Activity(){
  const {locale}=useI18n();
  const labels=words[locale]??words.en;
  const result=trpc.activity.useQuery(undefined,{refetchInterval:60000, retry:1});
  const rows=result.data??[];
  return <details className="mb-4 border-b border-current/15 pb-3 text-sm">
    <summary className="cursor-pointer">{labels[0]} · {result.isError?"!":result.isLoading?"…":rows.length}</summary>
    {result.isError && <button onClick={()=>void result.refetch()}>↻ {labels[0]}</button>}
    <ol className="max-h-64 overflow-auto">{rows.map((r,i)=><li key={i} className="flex flex-wrap justify-between gap-2 py-1">
      <span>{labels[["","account","request","return","order","offer","status","file"].indexOf(r.kind)]} {r.ref}</span>
      <time dateTime={r.at}>{new Date(r.at).toLocaleString(locale)}</time></li>)}</ol>
  </details>;
}
