import { Activity, RefreshCw } from "lucide-react";
import { useId } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import type { OperationsHealth, LocalDatabaseHealth } from "../../../../server/operations-health";

const words = {
  fr: { title: "État local des services", intro: "Contrôle technique de ce processus uniquement, sans envoi externe ni données individuelles.", refresh: "Actualiser", loading: "Contrôle en cours…", unavailable: "État non confirmé. Réessayez.", server: "Serveur applicatif", responding: "Répond", database: "Base de données", migrations: "Migrations appliquées / attendues", checked: "Dernier contrôle", unknown: "Non vérifié", checks: "Contrôles DB non prêts / terminés", window: "Minutes observées (60 max.)", scope: "Seuls les contrôles terminés de cette carte sont comptés ; le compteur est remis à zéro au redémarrage. Les contrôles en attente, autres incidents API, services externes et autres instances ne sont pas inclus.", db: { ok: "Disponible", unconfigured: "Non configurée", unreachable: "Injoignable", migrations_pending: "Migrations en attente", unverified: "Non vérifiée" } },
  en: { title: "Local service health", intro: "Technical check of this process only, with no external transmission or individual data.", refresh: "Refresh", loading: "Checking…", unavailable: "Status unconfirmed. Try again.", server: "Application server", responding: "Responding", database: "Database", migrations: "Migrations applied / expected", checked: "Last checked", unknown: "Unverified", checks: "DB checks not ready / completed", window: "Observed minutes (60 max.)", scope: "Counts only completed probes from this panel; resets on restart. Pending probes, other API incidents, external services and other instances are not included.", db: { ok: "Available", unconfigured: "Not configured", unreachable: "Unreachable", migrations_pending: "Pending migrations", unverified: "Unverified" } },
  tr: { title: "Yerel hizmet durumu", intro: "Yalnızca bu sürece ait teknik kontrol; dışarıya veri gönderilmez, kişisel veri kullanılmaz.", refresh: "Yenile", loading: "Denetleniyor…", unavailable: "Durum doğrulanmadı. Tekrar deneyin.", server: "Uygulama sunucusu", responding: "Yanıt veriyor", database: "Veritabanı", migrations: "Uygulanan / beklenen geçişler", checked: "Son kontrol", unknown: "Doğrulanmadı", checks: "Hazır olmayan / tamamlanan DB kontrolleri", window: "Gözlenen dakika (en fazla 60)", scope: "Yalnızca bu panelin tamamlanan kontrolleri sayılır; yeniden başlatmada sıfırlanır. Bekleyen kontroller, diğer API sorunları, dış hizmetler ve diğer örnekler dahil değildir.", db: { ok: "Kullanılabilir", unconfigured: "Yapılandırılmadı", unreachable: "Erişilemiyor", migrations_pending: "Geçişler bekleniyor", unverified: "Doğrulanmadı" } },
  ar: { title: "حالة الخدمات المحلية", intro: "فحص تقني لهذه العملية فقط، بلا إرسال خارجي أو بيانات فردية.", refresh: "تحديث", loading: "جارٍ الفحص…", unavailable: "لم تتأكد الحالة. حاول مجددًا.", server: "خادم التطبيق", responding: "يستجيب", database: "قاعدة البيانات", migrations: "عمليات الترحيل المطبقة / المتوقعة", checked: "آخر فحص", unknown: "غير متحقق منه", checks: "فحوص قاعدة البيانات غير الجاهزة / المكتملة", window: "الدقائق المرصودة (60 كحد أقصى)", scope: "يُحصي الفحوص المكتملة من هذه اللوحة فقط؛ ويُصفّر عند إعادة التشغيل. لا يشمل الفحوص المعلقة أو حوادث API الأخرى أو الخدمات الخارجية أو النسخ الأخرى.", db: { ok: "متاحة", unconfigured: "غير مضبوطة", unreachable: "غير متاحة", migrations_pending: "عمليات ترحيل معلقة", unverified: "غير متحقق منها" } },
  ru: { title: "Локальное состояние сервисов", intro: "Техническая проверка только этого процесса, без внешней передачи или персональных данных.", refresh: "Обновить", loading: "Проверка…", unavailable: "Состояние не подтверждено. Повторите попытку.", server: "Сервер приложения", responding: "Отвечает", database: "База данных", migrations: "Применённые / ожидаемые миграции", checked: "Последняя проверка", unknown: "Не проверено", checks: "Проверки БД: не готова / завершено", window: "Минут наблюдения (до 60)", scope: "Учитываются только завершённые проверки этой панели; счётчик сбрасывается при перезапуске. Незавершённые проверки, другие инциденты API, внешние сервисы и другие экземпляры не учитываются.", db: { ok: "Доступна", unconfigured: "Не настроена", unreachable: "Недоступна", migrations_pending: "Ожидаются миграции", unverified: "Не проверена" } },
  uk: { title: "Локальний стан сервісів", intro: "Технічна перевірка лише цього процесу, без зовнішньої передачі чи персональних даних.", refresh: "Оновити", loading: "Триває перевірка…", unavailable: "Стан не підтверджено. Спробуйте ще раз.", server: "Сервер застосунку", responding: "Відповідає", database: "База даних", migrations: "Застосовані / очікувані міграції", checked: "Остання перевірка", unknown: "Не перевірено", checks: "Перевірки БД: не готова / завершено", window: "Хвилини спостереження (до 60)", scope: "Враховуються лише завершені перевірки цієї панелі; лічильник скидається після перезапуску. Незавершені перевірки, інші інциденти API, зовнішні сервіси й інші екземпляри не враховуються.", db: { ok: "Доступна", unconfigured: "Не налаштована", unreachable: "Недоступна", migrations_pending: "Міграції очікуються", unverified: "Не перевірена" } },
} as const;

type Props = {
  status?: OperationsHealth;
  failed?: boolean;
  refreshing?: boolean;
  refresh: () => unknown;
};
const dbTone: Record<LocalDatabaseHealth["status"], string> = {
  ok: "text-emerald-200",
  unconfigured: "text-amber-200",
  unreachable: "text-rose-200",
  migrations_pending: "text-amber-200",
  unverified: "text-paper/75",
};

export default function OperationsHealthPanel({ status, failed, refreshing, refresh }: Props) {
  const { locale } = useI18n();
  const labels = words[locale];
  const titleId = useId();
  const number = new Intl.NumberFormat(locale);
  const date = (value: string) => <time dateTime={value}>{new Date(value).toLocaleString(locale)}</time>;
  return <section aria-labelledby={titleId} className="min-w-0 rounded-xl border border-paper/15 bg-steel p-4 text-paper sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 id={titleId} className="flex items-center gap-2 text-lg font-semibold">
          <Activity className="shrink-0 text-sky-200" size={19} aria-hidden="true" />{labels.title}
        </h3>
        <p className="mt-2 max-w-3xl text-sm text-paper/75">{labels.intro}</p>
      </div>
      <button type="button" className="btn btn--ghost btn--sm flex items-center gap-2 text-paper"
        disabled={refreshing} onClick={() => void refresh()}>
        <RefreshCw aria-hidden="true" size={15} />{labels.refresh}
      </button>
    </div>
    {failed || !status
      ? <p role="status" className="mt-4 text-sm text-paper/80">{failed ? labels.unavailable : labels.loading}</p>
      : <div aria-busy={refreshing} className="mt-4 space-y-3">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="min-w-0 rounded-lg bg-ink/40 p-3">
            <dt className="text-xs text-paper/70">{labels.server}</dt>
            <dd className="mt-2 font-semibold text-emerald-200">{labels.responding}</dd>
            <dd className="mt-1 text-xs text-paper/65">{labels.checked} : {date(status.sampledAt)}</dd>
          </div>
          <div className="min-w-0 rounded-lg bg-ink/40 p-3">
            <dt className="text-xs text-paper/70">{labels.database}</dt>
            <dd className={`mt-2 font-semibold ${dbTone[status.database.status]}`}>{labels.db[status.database.status]}</dd>
            <dd className="mt-1 text-xs text-paper/65">{labels.checked} : {status.database.checkedAt ? date(status.database.checkedAt) : labels.unknown}</dd>
            {(status.database.expected !== undefined || status.database.applied !== undefined) &&
              <dd className="mt-1 text-xs text-paper/65">{labels.migrations} : <bdi>
                {status.database.applied === undefined ? "—" : number.format(status.database.applied)} / {status.database.expected === undefined ? "—" : number.format(status.database.expected)}
              </bdi></dd>}
          </div>
          <div className="min-w-0 rounded-lg bg-ink/40 p-3">
            <dt className="text-xs text-paper/70">{labels.checks}</dt>
            <dd className={`mt-2 text-xl font-semibold ${status.databaseChecks.notReady ? "text-amber-200" : "text-paper"}`}><bdi>{number.format(status.databaseChecks.notReady)} / {number.format(status.databaseChecks.completed)}</bdi></dd>
            <dd className="mt-1 text-xs text-paper/65">{labels.window} : <bdi>{number.format(status.databaseChecks.observedMinutes)}</bdi></dd>
          </div>
        </dl>
        <p className="text-xs text-paper/75">{labels.scope}</p>
      </div>}
  </section>;
}
