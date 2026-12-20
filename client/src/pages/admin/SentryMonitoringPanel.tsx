import { AlertTriangle, ShieldCheck } from "lucide-react";
import { useId, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";

export type SentryPanelStatus = {
  canManage: boolean;
  configured: boolean;
  runtimeAllowed: boolean;
  armed: boolean;
  enabled: boolean;
  dailyCap: number;
};
type Outcome = "off" | "limited" | "accepted" | "providerLimited" | "unconfirmed";
type Preview = { signal?: { code: string; component: string; environment: string; release: string | null }; transmitted: false };

export type SentryMonitoringPanelProps = {
  status?: SentryPanelStatus;
  failed?: boolean;
  saveDsn: (dsn: string) => Promise<unknown>;
  clear: () => Promise<unknown>;
  setEnabled: (enabled: boolean, confirmed: boolean) => Promise<unknown>;
  preview: () => Promise<Preview>;
  sendSynthetic: () => Promise<{ outcome: Outcome }>;
};

const copy = {
  fr: {
    summary: "Signalement facultatif d’erreurs serveur. Aucun journal brut, identifiant, URL, adresse IP visiteur, message ou détail client n’est envoyé.",
    release: "Seuls un code, un composant générique et la version sont transmis, avec un identifiant aléatoire et une heure arrondie.",
    admin: "Réservé au super-administrateur.", loading: "Chargement du statut…", error: "Opération non confirmée.", on: "Actif", off: "Désactivé",
    ready: "Connexion enregistrée", missing: "DSN non configuré", egress: "Envoi bloqué par la configuration du serveur.", cap: "Tentatives max. par jour UTC",
    dsn: "DSN privé du projet Sentry", hint: "Le DSN est chiffré et jamais réaffiché. Le remplacer met l’envoi en pause.",
    save: "Enregistrer le DSN", clear: "Retirer le DSN", confirmClear: "Confirmer le retrait", cancel: "Annuler", saved: "Réglages enregistrés.",
    consent: "J’autorise l’envoi des seuls signaux techniques décrits ci-dessus vers ce projet Sentry privé.",
    enable: "Activer l’envoi", disable: "Désactiver l’envoi", preview: "Aperçu local", previewOnly: "Aperçu seulement : rien n’a été envoyé.",
    test: "Envoyer un signal fictif à Sentry", accepted: "Sentry a accepté la requête. Vérifiez l’événement dans le projet privé.",
    limited: "Quota ou délai entre deux tentatives atteint. Aucun nouvel envoi.", providerLimited: "Sentry a limité la requête. Aucun renvoi automatique.",
    unconfirmed: "Réception non confirmée. Aucun renvoi automatique.",
  },
  en: {
    summary: "Optional server error reporting. No raw logs, identifiers, URLs, visitor IP addresses, messages or customer details are sent.",
    release: "Only a code, generic component and release are sent, with a random event identifier and rounded timestamp.",
    admin: "Available to the super-admin only.", loading: "Loading status…", error: "Operation not confirmed.", on: "Active", off: "Disabled",
    ready: "Connection saved", missing: "DSN not configured", egress: "Server configuration blocks sending.", cap: "Max attempts per UTC day",
    dsn: "Private Sentry project DSN", hint: "The DSN is encrypted and never displayed. Replacing it pauses sending.",
    save: "Save DSN", clear: "Remove DSN", confirmClear: "Confirm removal", cancel: "Cancel", saved: "Settings saved.",
    consent: "I authorize sending only the technical signals described above to this private Sentry project.",
    enable: "Enable sending", disable: "Disable sending", preview: "Local preview", previewOnly: "Preview only: nothing was sent.",
    test: "Send a fictional signal to Sentry", accepted: "Sentry accepted the request. Check the event in your private project.",
    limited: "Quota or cooldown reached. Nothing new was sent.", providerLimited: "Sentry rate-limited the request. No automatic retry.",
    unconfirmed: "Receipt was not confirmed. No automatic retry.",
  },
  tr: {
    summary: "İsteğe bağlı sunucu hata bildirimi. Ham günlük, kimlik bilgisi, URL, ziyaretçi IP adresi, ileti veya müşteri ayrıntısı gönderilmez.",
    release: "Yalnızca bir kod, genel bileşen ve sürüm; rastgele olay kimliği ve yuvarlanmış zamanla birlikte gönderilir.",
    admin: "Yalnızca süper yönetici kullanabilir.", loading: "Durum yükleniyor…", error: "İşlem doğrulanmadı.", on: "Etkin", off: "Devre dışı",
    ready: "Bağlantı kaydedildi", missing: "DSN yapılandırılmadı", egress: "Sunucu ayarı gönderimi engelliyor.", cap: "UTC başına günlük en fazla deneme",
    dsn: "Özel Sentry projesi DSN’i", hint: "DSN şifrelenir ve gösterilmez. Değiştirmek gönderimi durdurur.",
    save: "DSN’i kaydet", clear: "DSN’i kaldır", confirmClear: "Kaldırmayı onayla", cancel: "İptal", saved: "Ayarlar kaydedildi.",
    consent: "Yalnızca yukarıda açıklanan teknik sinyallerin bu özel Sentry projesine gönderilmesine izin veriyorum.",
    enable: "Gönderimi etkinleştir", disable: "Gönderimi devre dışı bırak", preview: "Yerel önizleme", previewOnly: "Yalnızca önizleme: bir şey gönderilmedi.",
    test: "Sentry’ye kurgusal sinyal gönder", accepted: "Sentry isteği kabul etti. Özel projede olayı kontrol edin.",
    limited: "Kota veya bekleme süresi sınırına ulaşıldı. Yeni bir şey gönderilmedi.", providerLimited: "Sentry isteği sınırladı. Otomatik yeniden deneme yok.",
    unconfirmed: "Alım doğrulanmadı. Otomatik yeniden deneme yok.",
  },
  ar: {
    summary: "إبلاغ اختياري عن أخطاء الخادم. لا تُرسل السجلات الخام أو المعرّفات أو الروابط أو عناوين الزوار أو الرسائل أو تفاصيل العملاء.",
    release: "لا يُرسل إلا رمز ومكوّن عام وإصدار، مع معرّف عشوائي للحدث ووقت مقرّب.",
    admin: "متاح للمشرف الأعلى فقط.", loading: "جارٍ تحميل الحالة…", error: "لم يتأكد الإجراء.", on: "نشط", off: "معطّل",
    ready: "تم حفظ الاتصال", missing: "لم يُضبط DSN", egress: "إعداد الخادم يمنع الإرسال.", cap: "أقصى عدد محاولات في يوم بالتوقيت العالمي",
    dsn: "مفتاح DSN لمشروع Sentry الخاص", hint: "يُشفّر المفتاح ولا يُعرض. استبداله يوقف الإرسال.",
    save: "حفظ DSN", clear: "إزالة DSN", confirmClear: "تأكيد الإزالة", cancel: "إلغاء", saved: "تم حفظ الإعدادات.",
    consent: "أوافق على إرسال الإشارات التقنية الموضحة فقط إلى مشروع Sentry الخاص.",
    enable: "تمكين الإرسال", disable: "تعطيل الإرسال", preview: "معاينة محلية", previewOnly: "معاينة فقط: لم يُرسل شيء.",
    test: "إرسال إشارة افتراضية إلى Sentry", accepted: "قبِل Sentry الطلب. تحقّق من الحدث في مشروعك الخاص.",
    limited: "بلغت الحصة أو لم تنتهِ مدة الانتظار. لم يُرسل شيء جديد.", providerLimited: "قيّد Sentry الطلب. لا توجد إعادة محاولة تلقائية.",
    unconfirmed: "لم يتأكد الاستلام. لا توجد إعادة محاولة تلقائية.",
  },
  ru: {
    summary: "Необязательные сигналы об ошибках сервера. Не отправляются журналы, идентификаторы, URL, IP посетителей, сообщения и данные клиентов.",
    release: "Отправляются только код, общий компонент и версия со случайным идентификатором события и округлённым временем.",
    admin: "Только для суперадминистратора.", loading: "Загрузка состояния…", error: "Действие не подтверждено.", on: "Включено", off: "Выключено",
    ready: "Подключение сохранено", missing: "DSN не настроен", egress: "Настройка сервера блокирует передачу.", cap: "Попыток в сутки по UTC",
    dsn: "DSN закрытого проекта Sentry", hint: "DSN зашифрован и скрыт. Замена приостанавливает отправку.",
    save: "Сохранить DSN", clear: "Удалить DSN", confirmClear: "Подтвердить удаление", cancel: "Отмена", saved: "Настройки сохранены.",
    consent: "Разрешаю передавать только описанные технические сигналы в этот закрытый проект Sentry.",
    enable: "Разрешить отправку", disable: "Отключить отправку", preview: "Локальный просмотр", previewOnly: "Только просмотр: ничего не отправлено.",
    test: "Отправить пробный сигнал в Sentry", accepted: "Sentry принял запрос. Проверьте событие в закрытом проекте.",
    limited: "Достигнута квота или действует пауза. Ничего нового не отправлено.", providerLimited: "Sentry ограничил запрос. Автоповтора нет.",
    unconfirmed: "Доставка не подтверждена. Автоповтора нет.",
  },
  uk: {
    summary: "Необов’язкові сигнали про помилки сервера. Не надсилаються журнали, ідентифікатори, URL, IP відвідувачів, повідомлення й дані клієнтів.",
    release: "Надсилаються лише код, загальний компонент і версія з випадковим ідентифікатором події та округленим часом.",
    admin: "Лише для суперадміністратора.", loading: "Завантаження стану…", error: "Дію не підтверджено.", on: "Увімкнено", off: "Вимкнено",
    ready: "Підключення збережено", missing: "DSN не налаштовано", egress: "Налаштування сервера блокує передавання.", cap: "Спроб на добу за UTC",
    dsn: "DSN приватного проєкту Sentry", hint: "DSN зашифровано, і його не показують. Заміна зупиняє надсилання.",
    save: "Зберегти DSN", clear: "Видалити DSN", confirmClear: "Підтвердити видалення", cancel: "Скасувати", saved: "Налаштування збережено.",
    consent: "Дозволяю надсилати лише описані технічні сигнали в цей приватний проєкт Sentry.",
    enable: "Увімкнути надсилання", disable: "Вимкнути надсилання", preview: "Локальний перегляд", previewOnly: "Лише перегляд: нічого не надіслано.",
    test: "Надіслати умовний сигнал до Sentry", accepted: "Sentry прийняв запит. Перевірте подію в приватному проєкті.",
    limited: "Досягнуто квоти або діє пауза. Нічого нового не надіслано.", providerLimited: "Sentry обмежив запит. Автоповтору немає.",
    unconfirmed: "Отримання не підтверджено. Автоповтору немає.",
  },
} as const;

export default function SentryMonitoringPanel(props: SentryMonitoringPanelProps) {
  const { locale } = useI18n();
  const labels = copy[locale];
  const heading = useId();
  const [dsn, setDsn] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sample, setSample] = useState<Preview | null>(null);
  const status = props.status;
  const operation = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMessage("");
    try { setMessage(await fn()); }
    catch { setMessage(labels.error); }
    finally { setBusy(false); }
  };
  const action = "btn btn--ghost btn--sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300";
  const result = (outcome: Outcome) => outcome === "off" ? labels.off : labels[outcome];

  return <section aria-labelledby={heading} className="min-w-0 rounded-xl border border-violet-400/35 bg-steel p-4 text-paper sm:p-5">
    <h3 id={heading} className="flex items-center gap-2 text-lg font-semibold">
      <ShieldCheck size={19} className="shrink-0 text-violet-200" aria-hidden="true" />Sentry
    </h3>
    <p className="mt-2 max-w-3xl text-sm text-paper/80">{labels.summary}</p>
    <p className="mt-1 max-w-3xl text-sm text-paper/70">{labels.release}</p>
    {!status ? <p role="status" className="mt-4 text-sm">{props.failed ? labels.error : labels.loading}</p>
      : !status.canManage ? <p className="mt-4 text-sm">{labels.admin}</p>
      : <>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className={`rounded-md px-2 py-1 ${status.enabled ? "bg-emerald-400/10 text-emerald-200" : "bg-paper/10 text-paper/80"}`}>
            {status.enabled ? labels.on : labels.off}
          </span>
          <span className="rounded-md bg-paper/10 px-2 py-1 text-paper/80">{status.configured ? labels.ready : labels.missing}</span>
          <span className="rounded-md bg-paper/10 px-2 py-1 text-paper/80">{labels.cap} : <bdi>{status.dailyCap}</bdi></span>
        </div>
        {!status.runtimeAllowed && <p className="mt-3 flex items-start gap-2 text-sm text-amber-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{labels.egress}
        </p>}
        <div className="mt-4 space-y-3 border-y border-paper/15 py-4">
          <label className="block max-w-lg text-sm">
            {labels.dsn}
            <input type="password" autoComplete="off" dir="ltr" maxLength={200} value={dsn} disabled={busy}
              onChange={event => setDsn(event.target.value)}
              className="input mt-1 w-full min-w-0 border-paper/25 bg-ink text-paper" />
          </label>
          <p className="text-xs text-paper/75">{labels.hint}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!dsn.trim() || busy} className={action} onClick={() => void operation(async () => {
              await props.saveDsn(dsn.trim()); setDsn(""); setAuthorized(false); return labels.saved;
            })}>{labels.save}</button>
            {status.configured && (!confirmClear
              ? <button type="button" disabled={busy} className={action} onClick={() => setConfirmClear(true)}>{labels.clear}</button>
              : <><button type="button" disabled={busy} className={action} onClick={() => void operation(async () => {
                await props.clear(); setDsn(""); setAuthorized(false); setConfirmClear(false); return labels.saved;
              })}>{labels.confirmClear}</button>
              <button type="button" disabled={busy} className={action} onClick={() => setConfirmClear(false)}>{labels.cancel}</button></>)}
          </div>
        </div>
        {status.runtimeAllowed && status.configured && <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 shrink-0" disabled={busy}
            checked={authorized} onChange={event => setAuthorized(event.target.checked)} />{labels.consent}
        </label>}
        <div className="mt-4 flex flex-wrap gap-2">
          {status.armed
            ? <button type="button" disabled={busy} className={action} onClick={() => void operation(async () => {
              await props.setEnabled(false, false); setAuthorized(false); return labels.saved;
            })}>{labels.disable}</button>
            : <button type="button" disabled={busy || !status.runtimeAllowed || !status.configured || !authorized}
              className={action} onClick={() => void operation(async () => {
                await props.setEnabled(true, authorized); setAuthorized(false); return labels.saved;
              })}>{labels.enable}</button>}
          <button type="button" disabled={busy} className={action} onClick={() => void operation(async () => {
            setSample(await props.preview()); return labels.previewOnly;
          })}>{labels.preview}</button>
          <button type="button" disabled={busy || !authorized || !status.enabled} className={action} onClick={() => void operation(async () => {
            setAuthorized(false); return result((await props.sendSynthetic()).outcome);
          })}>{labels.test}</button>
        </div>
        {sample?.signal && <pre dir="ltr" className="mt-3 max-w-full overflow-auto whitespace-pre-wrap break-all rounded-lg bg-ink p-3 text-xs text-paper/80">
          {JSON.stringify(sample.signal, null, 2)}
        </pre>}
        {message && <p role="status" className="mt-3 text-sm text-paper/80">{message}</p>}
      </>}
  </section>;
}
