import { useEffect } from "react";
import { useAuth } from "@/_core/useAuth";
import { trpc } from "@/_core/trpc";
import { readConsentFromCookie } from "@/lib/cookieConsent";

export const ACTIVITY_TEXT = {
  fr:["Associer les visites à mon compte","Pendant 30 jours, les administrateurs autorisés verront les fiches consultées, les recherches sans leur texte et les ouvertures de demande. Décochez pour effacer cet historique.","Choix non synchronisé. Réessayez.","Activité de la vitrine","Fiche consultée","Recherche","Demande ouverte","30 jours · Avec accord explicite · Aucun texte saisi"],
  en:["Link visits to my account","For 30 days, authorized administrators can see products viewed, searches without their text and request forms opened. Uncheck to erase this history.","Choice not synced. Retry.","Storefront activity","Product viewed","Search","Request opened","30 days · Explicit consent only · No typed text"],
  tr:["Ziyaretleri hesabımla ilişkilendir","Yetkili yöneticiler 30 gün boyunca görüntülenen ürünleri, metin olmadan aramaları ve açılan talep formlarını görebilir. Geçmişi silmek için işareti kaldırın.","Seçim kaydedilemedi. Tekrar deneyin.","Vitrin etkinliği","Ürün görüntülendi","Arama","Talep açıldı","30 gün · Açık rıza ile · Girilen metin kaydedilmez"],
  ar:["ربط الزيارات بحسابي","لمدة 30 يومًا يمكن للمسؤولين المخولين رؤية المنتجات التي شاهدتها وعمليات البحث دون نصوصها وفتح الطلبات. أزل التحديد لمسح السجل.","تعذّر حفظ الاختيار. حاول مجددًا.","نشاط المتجر","عرض منتج","بحث","فتح طلب","30 يومًا · بموافقة صريحة · دون نصوص البحث"],
  ru:["Привязать посещения к аккаунту","В течение 30 дней уполномоченные администраторы видят просмотренные товары, факты поиска без текста и открытие форм заявок. Снимите отметку, чтобы удалить историю.","Не удалось сохранить. Повторите попытку.","Активность на витрине","Просмотр товара","Поиск","Открытие заявки","30 дней · С явного согласия · Без текста запросов"],
  uk:["Пов’язати відвідування з обліковим записом","Упродовж 30 днів уповноважені адміністратори бачать переглянуті товари, факти пошуку без тексту та відкриття запитів. Зніміть позначку, щоб видалити історію.","Не вдалося зберегти. Спробуйте ще раз.","Активність на вітрині","Перегляд товару","Пошук","Відкриття запиту","30 днів · За явною згодою · Без тексту запитів"],
} as const;

export function useStorefrontActivity(kind:"search"|"product_view"|"request_open", key?:string) {
  const {user}=useAuth();
  const viewerId=user?.id;
  const {mutate}=trpc.storefrontActivity.record.useMutation({retry:false});
  useEffect(()=>{
    if(!viewerId || !key) return;
    const receipt=readConsentFromCookie(document.cookie)?.activityReceipt;
    if(!receipt) return;
    // Debounce navigation. A previously viewed page is not replayed after a consent change.
    const timer=window.setTimeout(()=>{
      if (document.visibilityState!=="visible" || readConsentFromCookie(document.cookie)?.activityReceipt!==receipt) return;
      if(kind==="product_view") mutate({viewerId,kind,productId:key});
      else if(kind==="search") mutate({viewerId,kind});
      else mutate({viewerId,kind});
    },kind==="search"?800:250);
    return ()=>window.clearTimeout(timer);
  },[kind,key,viewerId,mutate]);
}
