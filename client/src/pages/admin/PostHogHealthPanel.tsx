import { useId, useState } from "react";
import { Activity } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import type { PostHogHealthRegion, PostHogHealthStatus } from "../../../../server/services/posthog-health";
import { integrationFocus, integrationSurface } from "./IntegrationPresentation";

export type PostHogHealthConfiguration = { region: PostHogHealthRegion; projectKey?: string; clearKey?: boolean };
export type PostHogHealthSwitch = { enabled: false } | { enabled: true; revision: string; confirmFreeWithoutBilling: true; confirmDiscardIp: true };

type Props = {
  status?: PostHogHealthStatus & { canManage: boolean };
  isError?: boolean;
  refresh(): Promise<unknown> | void;
  configure(input: PostHogHealthConfiguration): Promise<unknown>;
  setEnabled(input: PostHogHealthSwitch): Promise<unknown>;
};
const words = {
  fr: ["Pouls technique uniquement, au plus une requête par heure UTC. Aucun suivi des visiteurs, des usages ou des messages.", "En attente de configuration serveur", "Désactivé", "Activé", "Région cloud", "Clé de projet PostHog (phc_)", "Laisser vide pour conserver la clé. Elle n’est jamais réaffichée.", "Retirer la clé", "Enregistrer sans activer", "Je confirme un projet dédié sur le plan Free, sans facturation.", "La collecte d’IP est désactivée dans le projet ; PostHog reçoit néanmoins l’IP réseau du serveur.", "Activer l’envoi du pouls", "Désactiver l’envoi", "Dernière tentative", "Aucune tentative", "HTTP accepté, présence dans PostHog non vérifiée", "Envoi non confirmé", "Envoi annulé", "Tentative réservée, résultat inconnu", "État indisponible", "Réessayer", "Contrôle en cours…", "Enregistré", "Modification impossible", "Aucune garantie tarifaire si vous changez de plan."],
  en: ["Technical heartbeat only, at most one request per UTC hour. No visitor, usage or message tracking.", "Awaiting server configuration", "Off", "On", "Cloud region", "PostHog project token (phc_)", "Leave blank to keep the token. It is never displayed again.", "Remove token", "Save without enabling", "I verified a dedicated Free project without billing.", "IP capture is disabled in the project; PostHog still receives the server's network IP.", "Enable heartbeat", "Disable heartbeat", "Last attempt", "No attempt yet", "HTTP accepted; presence in PostHog unverified", "Delivery unconfirmed", "Request cancelled", "Attempt reserved, result unknown", "Status unavailable", "Retry", "Checking…", "Saved", "Could not save", "No cost guarantee if the plan changes."],
  tr: ["Yalnızca teknik canlılık sinyali; UTC saati başına en fazla bir istek. Ziyaretçi, kullanım veya mesaj takibi yoktur.", "Sunucu yapılandırması bekleniyor", "Kapalı", "Açık", "Bulut bölgesi", "PostHog proje anahtarı (phc_)", "Anahtarı korumak için boş bırakın. Anahtar yeniden gösterilmez.", "Anahtarı kaldır", "Etkinleştirmeden kaydet", "Faturalandırmasız Free planında ayrı bir projeyi doğruladım.", "Projede IP kaydı kapalı; PostHog yine de sunucunun ağ IP adresini alır.", "Canlılık sinyalini aç", "Canlılık sinyalini kapat", "Son deneme", "Henüz deneme yok", "HTTP kabul edildi; PostHog’da doğrulanmadı", "Gönderim doğrulanamadı", "İstek iptal edildi", "Deneme ayrıldı, sonuç bilinmiyor", "Durum kullanılamıyor", "Yeniden dene", "Denetleniyor…", "Kaydedildi", "Kaydedilemedi", "Plan değişikliğinde maliyet garantisi yoktur."],
  ar: ["نبضة فنية فقط، بطلب واحد كحد أقصى في كل ساعة بتوقيت UTC. لا تتبع للزوار أو الاستخدام أو الرسائل.", "بانتظار إعداد الخادم", "متوقف", "مفعّل", "منطقة السحابة", "رمز مشروع PostHog ‏(phc_)", "اتركه فارغًا لإبقاء الرمز. لن يُعرض مرة أخرى.", "إزالة الرمز", "حفظ دون تفعيل", "تحققت من تخصيص مشروع على الخطة المجانية دون فوترة.", "تسجيل عناوين IP معطّل في المشروع، لكن PostHog يستقبل عنوان شبكة الخادم.", "تفعيل النبضة", "إيقاف النبضة", "آخر محاولة", "لا توجد محاولة بعد", "قُبل الطلب عبر HTTP دون التحقق من ظهوره في PostHog", "لم يتم تأكيد الإرسال", "أُلغي الطلب", "حُجزت محاولة والنتيجة غير معروفة", "الحالة غير متاحة", "إعادة المحاولة", "جارٍ التحقق…", "تم الحفظ", "تعذّر الحفظ", "لا ضمان للتكلفة إذا تغيّرت الخطة."],
  ru: ["Только технический сигнал, не более одного запроса в час UTC. Посетители, действия и сообщения не отслеживаются.", "Требуется настройка на сервере", "Выкл.", "Вкл.", "Регион облака", "Токен проекта PostHog (phc_)", "Чтобы оставить токен, не заполняйте поле. Токен больше не отображается.", "Удалить токен", "Сохранить без включения", "Я проверил отдельный проект на тарифе Free без оплаты.", "Запись IP в проекте отключена, но PostHog получает сетевой IP сервера.", "Включить сигнал", "Отключить сигнал", "Последняя попытка", "Попыток ещё не было", "Запрос принят по HTTP; наличие в PostHog не проверено", "Отправка не подтверждена", "Запрос отменён", "Попытка зарезервирована, результат неизвестен", "Статус недоступен", "Повторить", "Проверка…", "Сохранено", "Не удалось сохранить", "При смене тарифа цена не гарантируется."],
  uk: ["Тільки технічний сигнал, не більше одного запиту на годину UTC. Без відстеження відвідувачів, дій чи повідомлень.", "Очікується налаштування сервера", "Вимкнено", "Увімкнено", "Регіон хмари", "Токен проєкту PostHog (phc_)", "Залиште порожнім, щоб зберегти токен. Він більше не відображається.", "Вилучити токен", "Зберегти без увімкнення", "Я перевірив окремий проєкт на плані Free без оплати.", "Запис IP у проєкті вимкнено, але PostHog отримує мережеву IP-адресу сервера.", "Увімкнути сигнал", "Вимкнути сигнал", "Остання спроба", "Спроб ще не було", "Запит прийнято за HTTP; наявність у PostHog не перевірено", "Надсилання не підтверджено", "Запит скасовано", "Спробу зарезервовано, результат невідомий", "Стан недоступний", "Повторити", "Перевірка…", "Збережено", "Не вдалося зберегти", "При зміні плану ціна не гарантується."],
} as const;

export function canEnablePostHogHealth(status: Props["status"], dirty: boolean, free: boolean, discardIp: boolean) {
  return Boolean(status?.canManage && status.permitted && status.configured && status.revision && !status.enabled && !dirty && free && discardIp);
}

export default function PostHogHealthPanel({ status, isError, refresh, configure, setEnabled }: Props) {
  const { locale } = useI18n();
  const titleId = useId();
  const [intro, gated, off, on, cloud, token, tokenHelp, clear, save, confirmFree, confirmIp, enable, disable,
    last, never, accepted, unconfirmed, cancelled, pending, unavailable, retry, loading, saved, failed, billing] = words[locale];
  const [selected, select] = useState<PostHogHealthRegion>();
  const [secret, setSecret] = useState("");
  const [clearKey, setClearKey] = useState(false);
  const [free, setFree] = useState(false);
  const [discardIp, setDiscardIp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<"saved" | "error">();
  const region = selected ?? status?.region ?? "eu";
  const dirty = Boolean(secret.trim() || clearKey || (selected && selected !== status?.region));
  const health = status?.enabled && status.permitted ? on : status && !status.permitted ? gated : off;
  const requestResult = { attempted: pending, http_accepted: accepted, not_confirmed: unconfirmed, cancelled };
  async function perform(action: () => Promise<unknown>) {
    setBusy(true);
    setFeedback(undefined);
    try {
      await action();
      setFree(false);
      setDiscardIp(false);
      setFeedback("saved");
      await refresh();
    } catch {
      setFeedback("error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-labelledby={titleId} className={`${integrationSurface} ${integrationFocus}`}>
      <div className="mb-3 flex items-start gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sky-300/15 text-sky-200">
          <Activity size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 id={titleId} className="font-display text-base font-semibold text-paper sm:text-lg">PostHog</h3>
          {status && !isError && <p className={`mt-1 text-xs font-semibold ${status.enabled && status.permitted ? "text-emerald-300" : "text-amber-200"}`}>{health}</p>}
        </div>
      </div>
      <p className="text-sm text-paper/70">{intro}</p>
      {isError ? <p role="status" className="mt-3 text-sm text-paper/70">{unavailable}{" "}
        <button type="button" className="underline" onClick={() => void refresh()}>{retry}</button></p>
      : !status ? <p role="status" className="mt-3 text-sm text-paper/70">{loading}</p>
      : <>
        <p className="mt-3 text-xs text-paper/65">{last} : {status.last
          ? <><time dateTime={status.last.at}>{new Date(status.last.at).toLocaleString(locale)}</time>{" · "}{requestResult[status.last.result]}</>
          : never}</p>
        {status.canManage && <>
          <form className="mt-4 space-y-3 border-t border-paper/15 pt-3" onSubmit={event => {
            event.preventDefault();
            if (busy || !dirty) return;
            void perform(async () => {
              await configure({ region, projectKey: secret.trim() || undefined, clearKey: clearKey || undefined });
              setSecret("");
              setClearKey(false);
              select(undefined);
            });
          }}>
            <label className="block text-xs text-paper/75">{cloud}
              <select value={region} disabled={busy} onChange={event => select(event.target.value === "us" ? "us" : "eu")}
                className="input mt-1 block w-full max-w-sm border-paper/20 bg-ink text-paper">
                <option value="eu">EU · Frankfurt</option><option value="us">US</option>
              </select>
            </label>
            <label className="block text-xs text-paper/75">{token}
              <input type="password" dir="ltr" autoComplete="new-password" spellCheck={false} maxLength={124}
                value={secret} disabled={busy || clearKey} onChange={event => setSecret(event.target.value)}
                className="input mt-1 block w-full max-w-sm border-paper/20 bg-ink text-paper"/>
              <span className="mt-1 block text-paper/60">{tokenHelp}</span>
            </label>
            {status.configured && <label className="flex gap-2 text-xs text-paper/75">
              <input type="checkbox" checked={clearKey} disabled={busy} onChange={event => {
                setClearKey(event.target.checked);
                if (event.target.checked) setSecret("");
              }}/>{clear}</label>}
            <button type="submit" disabled={busy || !dirty} className="btn btn--ghost btn--sm text-paper">{save}</button>
          </form>
          {status.enabled ? <button type="button" className="btn btn--ghost btn--sm mt-3 text-paper" disabled={busy}
            onClick={() => void perform(() => setEnabled({ enabled: false }))}>{disable}</button>
          : status.permitted && status.configured && <div className="mt-3 space-y-2">
            <label className="flex gap-2 text-xs text-paper/75"><input type="checkbox" checked={free} onChange={event => setFree(event.target.checked)} disabled={busy || dirty}/>{confirmFree}</label>
            <label className="flex gap-2 text-xs text-paper/75"><input type="checkbox" checked={discardIp} onChange={event => setDiscardIp(event.target.checked)} disabled={busy || dirty}/>{confirmIp}</label>
            <p className="text-xs text-paper/60">{billing}</p>
            <button type="button" className="btn btn--primary btn--sm" disabled={busy || !canEnablePostHogHealth(status, dirty, free, discardIp)}
              onClick={() => {
                const revision = status.revision;
                if (!busy && revision && canEnablePostHogHealth(status, dirty, free, discardIp))
                  void perform(() => setEnabled({ enabled: true, revision, confirmFreeWithoutBilling: true, confirmDiscardIp: true }));
              }}>{enable}</button>
          </div>}
          {feedback && <p role="status" className="mt-2 text-xs text-paper/70">{feedback === "saved" ? saved : failed}</p>}
        </>}
      </>}
    </section>
  );
}
