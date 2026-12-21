import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { integrationSurface } from "./IntegrationPresentation";

const labels = {
  fr: {
    schedule: "Contrôle du lundi au vendredi à 05 h 00, heure d’Istanbul.",
    opportunities: "Avis de pièces détachées retenus", nsnLabel: "NSN",
    noticesUnavailable: "Liste des avis indisponible.", noticesEmpty: "Aucun avis à afficher pour le dernier contrôle.",
    deadline: "Échéance",
    title: "Veille pièces détachées de défense", intro: "Contrôle des avis TED pour les pièces détachées de défense, repérées par leur NSN (Stock Number). Aucun contact n’est collecté et aucun message n’est envoyé.",
    coverage: "Pilote TED : acheteurs de défense vérifiés uniquement, NSN exacts exigés.", guide: "Voir la prospection et ses sources manuelles",
    loading: "Chargement du statut…", unavailable: "Statut indisponible ; aucune conclusion sur les résultats.", retry: "Actualiser",
    off: "Veille en pause", ready: "Veille active", blocked: "Non prête : vérification serveur requise", next: "Prochain contrôle", last: "Dernier contrôle",
    waiting: "Aucun contrôle enregistré.", enable: "Activer la veille pièces détachées", pause: "Mettre en pause la veille pièces détachées", restricted: "Seul le super-administrateur peut modifier ce réglage.",
    failedSave: "Le réglage n’a pas été confirmé.", history: "Historique des contrôles", historyError: "Historique indisponible.", historyLoading: "Chargement de l’historique…",
    running: "Contrôle en cours", found: "Avis retenus", empty: "Contrôle terminé : aucun avis retenu", failed: "Échec du contrôle ; résultats inconnus.",
  },
  en: {
    schedule: "Scheduled Monday to Friday at 05:00 Istanbul time.",
    opportunities: "Retained spare-parts notices", nsnLabel: "NSN",
    noticesUnavailable: "Notice list unavailable.", noticesEmpty: "No notices to show for the last check.", deadline: "Deadline",
    title: "Defense spare-parts watch", intro: "TED notice checks for defense spare parts, identified by their NSN (Stock Number). No contacts are collected and no messages are sent.",
    coverage: "TED pilot: verified defense buyers only, exact NSNs required.", guide: "Open prospecting and its manual sources",
    loading: "Loading status…", unavailable: "Status unavailable; results are unknown.", retry: "Refresh",
    off: "Watch paused", ready: "Watch active", blocked: "Not ready: server verification required", next: "Next check", last: "Last check",
    waiting: "No check recorded.", enable: "Enable spare-parts watch", pause: "Pause spare-parts watch", restricted: "Only a super administrator can change this setting.",
    failedSave: "The setting change was not confirmed.", history: "Check history", historyError: "History unavailable.", historyLoading: "Loading history…",
    running: "Check in progress", found: "Notices retained", empty: "Check completed: no notices retained", failed: "Check failed; results are unknown.",
  },
  tr: {
    schedule: "Pazartesiden cumaya İstanbul saatiyle 05.00’te çalışır.",
    opportunities: "Tutulan yedek parça ilanları", nsnLabel: "NSN",
    noticesUnavailable: "İlan listesi alınamadı.", noticesEmpty: "Son kontrolden gösterilecek ilan yok.", deadline: "Son tarih",
    title: "Savunma yedek parça takibi", intro: "NSN (Stok Numarası) ile belirlenen savunma yedek parçaları için TED ilan kontrolü. İletişim bilgileri toplanmaz ve mesaj gönderilmez.",
    coverage: "TED pilotu: yalnızca doğrulanmış savunma alıcıları, kesin NSN gerekir.", guide: "Tarımsal fırsatlara ve manuel kaynaklara git",
    loading: "Durum yükleniyor…", unavailable: "Durum alınamadı; sonuçlar bilinmiyor.", retry: "Yenile",
    off: "Takip duraklatıldı", ready: "Takip etkin", blocked: "Hazır değil: sunucu doğrulaması gerekiyor", next: "Sonraki kontrol", last: "Son kontrol",
    waiting: "Kayıtlı kontrol yok.", enable: "Yedek parça takibini etkinleştir", pause: "Yedek parça takibini duraklat", restricted: "Bu ayarı yalnızca üst yönetici değiştirebilir.",
    failedSave: "Ayar değişikliği doğrulanmadı.", history: "Kontrol geçmişi", historyError: "Geçmiş alınamadı.", historyLoading: "Geçmiş yükleniyor…",
    running: "Kontrol sürüyor", found: "Tutulan ilanlar", empty: "Kontrol tamamlandı: hiç ilan tutulmadı", failed: "Kontrol başarısız; sonuçlar bilinmiyor.",
  },
  ar: {
    schedule: "مجدول من الاثنين إلى الجمعة الساعة 05:00 بتوقيت إسطنبول.",
    opportunities: "إعلانات قطع الغيار المحتفظ بها", nsnLabel: "NSN",
    noticesUnavailable: "قائمة الإعلانات غير متاحة.", noticesEmpty: "لا توجد إعلانات للعرض من الفحص الأخير.", deadline: "الموعد النهائي",
    title: "متابعة قطع غيار الدفاع", intro: "فحص إعلانات TED لقطع غيار الدفاع المحددة برقم المخزون NSN. لا تُجمع جهات اتصال ولا تُرسل رسائل.",
    coverage: "برنامج TED التجريبي: مشترون دفاعيون موثوقون فقط، مع أرقام NSN دقيقة.", guide: "افتح البحث ومصادره اليدوية",
    loading: "جارٍ تحميل الحالة…", unavailable: "الحالة غير متاحة؛ النتائج غير معروفة.", retry: "تحديث",
    off: "المتابعة متوقفة مؤقتًا", ready: "المتابعة نشطة", blocked: "غير جاهزة: يلزم تحقق الخادم", next: "الفحص التالي", last: "الفحص الأخير",
    waiting: "لا يوجد فحص مسجل.", enable: "تفعيل متابعة قطع الغيار", pause: "إيقاف متابعة قطع الغيار مؤقتًا", restricted: "لا يغيّر هذا الإعداد إلا المشرف الأعلى.",
    failedSave: "لم يُؤكَّد تغيير الإعداد.", history: "سجل الفحوص", historyError: "السجل غير متاح.", historyLoading: "جارٍ تحميل السجل…",
    running: "الفحص جارٍ", found: "الإعلانات المحتفظ بها", empty: "اكتمل الفحص: لم تُحتفظ بأي إعلانات", failed: "فشل الفحص؛ النتائج غير معروفة.",
  },
  ru: {
    schedule: "Проверка с понедельника по пятницу в 05:00 по стамбульскому времени.",
    opportunities: "Объявления о запчастях, отобранные пилотом", nsnLabel: "NSN",
    noticesUnavailable: "Список объявлений недоступен.", noticesEmpty: "Нет объявлений по итогам последней проверки.", deadline: "Срок подачи",
    title: "Мониторинг запчастей для обороны", intro: "Проверка объявлений TED по запасным частям для обороны, определяемым по NSN (складской номер). Контакты не собираются, сообщения не отправляются.",
    coverage: "Пилот TED: только проверенные оборонные заказчики, требуются точные NSN.", guide: "Открыть поиск и ручные источники",
    loading: "Загрузка статуса…", unavailable: "Статус недоступен; результаты неизвестны.", retry: "Обновить",
    off: "Мониторинг приостановлен", ready: "Мониторинг активен", blocked: "Не готово: нужна проверка сервера", next: "Следующая проверка", last: "Последняя проверка",
    waiting: "Проверок ещё не записано.", enable: "Включить мониторинг запчастей", pause: "Приостановить мониторинг запчастей", restricted: "Настройку может менять только суперадминистратор.",
    failedSave: "Изменение настройки не подтверждено.", history: "История проверок", historyError: "История недоступна.", historyLoading: "Загрузка истории…",
    running: "Проверка выполняется", found: "Отобранные объявления", empty: "Проверка завершена: объявлений не отобрано", failed: "Проверка не удалась; результаты неизвестны.",
  },
  uk: {
    schedule: "Перевірка з понеділка по п’ятницю о 05:00 за стамбульським часом.",
    opportunities: "Оголошення про запчастини, відібрані пілотом", nsnLabel: "NSN",
    noticesUnavailable: "Список оголошень недоступний.", noticesEmpty: "За останньою перевіркою немає оголошень для показу.", deadline: "Кінцевий строк",
    title: "Моніторинг запчастин для оборони", intro: "Перевірка оголошень TED щодо запасних частин для оборони, визначених за NSN (складський номер). Контакти не збираються, повідомлення не надсилаються.",
    coverage: "Пілот TED: лише перевірені оборонні замовники, потрібні точні NSN.", guide: "Відкрити пошук і ручні джерела",
    loading: "Завантаження стану…", unavailable: "Стан недоступний; результати невідомі.", retry: "Оновити",
    off: "Моніторинг призупинено", ready: "Моніторинг активний", blocked: "Не готово: потрібна перевірка сервера", next: "Наступна перевірка", last: "Остання перевірка",
    waiting: "Перевірок ще не записано.", enable: "Увімкнути моніторинг запчастин", pause: "Призупинити моніторинг запчастин", restricted: "Змінити цю настройку може лише суперадміністратор.",
    failedSave: "Зміну налаштування не підтверджено.", history: "Історія перевірок", historyError: "Історія недоступна.", historyLoading: "Завантаження історії…",
    running: "Триває перевірка", found: "Відібрані оголошення", empty: "Перевірку завершено: оголошень не відібрано", failed: "Перевірка не вдалася; результати невідомі.",
  },
} as const;

export function defensePartsTedTabLabel(locale: Locale) { return labels[locale].title; }

type DefenseRun = {
  day: string; startedAt: number; finishedAt: number | null;
  status: "running" | "found" | "empty" | "failed";
  count: number; sourceCount: number | null; newCount: number; failureCode: string | null;
};
type DefenseOpportunity = {
  publicationNumber: string; officialNoticeUrl: string; deadline: string; firstSeenAt: number;
  nsn: readonly string[];
};
type DefenseStatus = {
  state: "off" | "ready" | "blocked";
  enabled: boolean; canManage: boolean; nextRunAt: number | null; lastRun: DefenseRun | null;
};

function safeDefenseNotice(row: DefenseOpportunity): boolean {
  return row.officialNoticeUrl === "https://ted.europa.eu/fr/notice/" + row.publicationNumber + "/html"
    && /^(?!0+-)[0-9]{1,8}-20[0-9]{2}$/.test(row.publicationNumber)
    && Array.isArray(row.nsn) && row.nsn.every((value) => /^[0-9]{4}-[0-9]{2}-[0-9]{3}-[0-9]{4}$/.test(value));
}

export function DefensePartsTedIntegrationView({
  locale, configuration, activity, statusLoading, statusError, historyLoading, historyError,
  saving, saveError, refresh, changeEnabled, notices, noticesError, noticesLoading,
}: {
  locale: Locale;
  configuration?: DefenseStatus;
  activity?: readonly DefenseRun[];
  statusLoading?: boolean; statusError?: boolean; historyLoading?: boolean; historyError?: boolean;
  saving?: boolean; saveError?: boolean;
  notices?: readonly DefenseOpportunity[]; noticesError?: boolean; noticesLoading?: boolean;
  refresh: () => void; changeEnabled: (enabled: boolean) => void;
}) {
  const copy = labels[locale];
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    timeZone: "Europe/Istanbul", hourCycle: "h23", timeZoneName: "short" });
  const timeLabel = (timestamp: number) => Number.isFinite(timestamp) && timestamp > 0 && timestamp < 8.64e15
    ? <time dateTime={new Date(timestamp).toISOString()}>{date.format(timestamp)}</time> : null;
  const outcome = (run: DefenseRun) => run.status === "found" && Number.isSafeInteger(run.count) && run.count > 0
    ? copy.found + " : " + number.format(run.count)
    : run.status === "found" ? copy.failed : copy[run.status];
  const status = statusError ? undefined : configuration;
  const visibleNotices = status?.enabled && status.state === "ready" && status.lastRun?.status === "found"
    ? notices?.filter(safeDefenseNotice) ?? [] : [];
  const canToggle = status?.canManage && (status.enabled || status.state !== "blocked");

  return <section aria-labelledby="defense-ted-watch-title" className={integrationSurface + " space-y-4 border-sky-400/35 text-paper"}>
    <h3 id="defense-ted-watch-title" className="font-display text-xl">{copy.title}</h3>
    <p className="text-sm leading-relaxed text-paper/85">{copy.intro}</p>
    <p className="text-sm text-paper/75">{copy.coverage} {copy.schedule}</p>
    <a href="/admin/prospection-agricole#agricultural-tenders-title" className="inline-flex min-h-10 items-center text-sm text-brand-soft underline">{copy.guide}</a>
    {statusLoading && !statusError ? <p role="status" className="text-sm">{copy.loading}</p> : !status ? <>
      <p role="alert" className="text-sm text-amber-200">{copy.unavailable}</p>
      <button type="button" className="btn btn--ghost btn--sm" onClick={refresh}>{copy.retry}</button>
    </> : <>
      <p role="status" className="text-sm font-semibold">{copy[status.state]}</p>
      {status.enabled && status.state === "ready" && status.nextRunAt !== null &&
        <p className="text-sm">{copy.next} : {timeLabel(status.nextRunAt)}</p>}
      {status.lastRun
        ? <p className="text-sm">{copy.last} : {timeLabel(status.lastRun.startedAt)} · {outcome(status.lastRun)}</p>
        : <p className="text-sm text-paper/75">{copy.waiting}</p>}
      {canToggle && <button type="button" className="btn btn--primary btn--sm" disabled={saving} onClick={() => changeEnabled(!status.enabled)}>
        {status.enabled ? copy.pause : copy.enable}
      </button>}
      {!status.canManage && <p className="text-sm text-paper/75">{copy.restricted}</p>}
      {saveError && <p role="alert" className="text-sm text-amber-200">{copy.failedSave}</p>}
    </>}
    <div aria-labelledby="defense-ted-watch-notices" className="space-y-2 border-t border-paper/15 pt-4">
      <h4 id="defense-ted-watch-notices" className="font-semibold">{copy.opportunities}</h4>
      {noticesError || statusError ? <p role="alert" className="text-sm text-amber-200">{copy.noticesUnavailable}</p>
        : noticesLoading || !status ? <p role="status" className="text-sm">{copy.loading}</p>
          : status.lastRun?.status === "failed" ? <p className="text-sm text-paper/75">{copy.failed}</p>
            : status.lastRun?.status === "running" ? <p role="status" className="text-sm">{copy.running}</p>
              : !visibleNotices.length ? <p className="text-sm text-paper/75">{copy.noticesEmpty}</p>
                  : <ul className="space-y-2">{visibleNotices.map((row) => <li key={row.publicationNumber} className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
                    <a href={row.officialNoticeUrl} target="_blank" rel="noopener noreferrer" className="text-brand-soft underline">
                      TED <bdi>{row.publicationNumber}</bdi>
                    </a>
                    {row.nsn.length > 0 && <span>{copy.nsnLabel} : <bdi>{row.nsn.join(", ")}</bdi></span>}
                    <span>{copy.deadline} : <time dateTime={row.deadline}>{row.deadline}</time></span>
                  </li>)}</ul>}
    </div>
    <div aria-labelledby="defense-ted-watch-history" className="space-y-2 border-t border-paper/15 pt-4">
      <h4 id="defense-ted-watch-history" className="font-semibold">{copy.history}</h4>
      {historyError ? <p role="alert" className="text-sm text-amber-200">{copy.historyError}</p>
        : historyLoading || !activity ? <p role="status" className="text-sm">{copy.historyLoading}</p>
          : !activity.length ? <p className="text-sm text-paper/75">{copy.waiting}</p>
            : <ul className="space-y-2 divide-y divide-paper/15">{activity.map((run) =>
              <li key={run.day} className="flex flex-wrap justify-between gap-x-3 gap-y-1 pt-2 text-sm">
                {timeLabel(run.startedAt)}
                <span>{outcome(run)}</span>
              </li>
            )}</ul>}
    </div>
  </section>;
}

export default function DefensePartsTedIntegration() {
  const { locale } = useI18n();
  const utils = trpc.useUtils();
  const status = trpc.defensePartsTed.status.useQuery(undefined, { refetchInterval: 30_000, retry: false });
  const history = trpc.defensePartsTed.history.useQuery(undefined, { refetchInterval: 60_000, retry: false });
  const notices = trpc.defensePartsTed.opportunities.useQuery(undefined, { refetchInterval: 60_000, retry: false });
  const save = trpc.defensePartsTed.setEnabled.useMutation({
    onSettled: async () => {
      await Promise.all([utils.defensePartsTed.status.invalidate(), utils.defensePartsTed.history.invalidate(), utils.defensePartsTed.opportunities.invalidate()]);
    },
  });
  return <DefensePartsTedIntegrationView
    locale={locale} configuration={status.data} activity={history.data}
    statusLoading={status.isLoading} statusError={status.isError}
    historyLoading={history.isLoading} historyError={history.isError}
    notices={notices.data} noticesError={notices.isError} noticesLoading={notices.isLoading}
    saving={save.isPending} saveError={save.isError}
    refresh={() => { void status.refetch(); void history.refetch(); void notices.refetch(); }}
    changeEnabled={(enabled) => save.mutate({ enabled })}
  />;
}
