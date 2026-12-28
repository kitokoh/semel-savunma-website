import { AlertTriangle, CheckCircle2, LoaderCircle, Smartphone } from "lucide-react";
import type { Locale } from "@/i18n/dictionary";

const copy = {
  fr: {
    pending: "Test en cours…", accepted: "Acceptés par Firebase", failed: "En échec",
    none: "Aucun appareil Stock inscrit pour ce compte",
    blocked: "Plusieurs appareils Stock inscrits : test bloqué.", blockedHelp: "Pour le test, utilisez un compte administrateur de recette avec un seul téléphone Stock contrôlé.",
    action: "Ouvrez l’application avec le même compte, autorisez les notifications Android et réessayez.",
    config: "Vérifiez la connexion Firebase dans les intégrations, puis réessayez.",
    error: "Test impossible. Vérifiez la connexion et réessayez.",
    ok: "Demande acceptée par Firebase", mixed: "Envoi partiel", rejected: "Échec de l’envoi",
    check: "Vérifiez la réception sur le téléphone. Firebase ne confirme pas l’affichage de la notification.",
  },
  tr: {
    pending: "Test sürüyor…", accepted: "Firebase kabul etti", failed: "Başarısız",
    none: "Bu hesaba kayıtlı Stock cihazı yok",
    blocked: "Birden fazla Stock cihazı kayıtlı: test engellendi.", blockedHelp: "Test için yalnızca kontrolünüzdeki tek Stock telefonu olan bir yönetici test hesabı kullanın.",
    action: "Uygulamayı aynı hesapla açın, Android bildirimlerine izin verin ve tekrar deneyin.",
    config: "Entegrasyonlar bölümünde Firebase bağlantısını kontrol edip tekrar deneyin.",
    error: "Test yapılamadı. Bağlantıyı kontrol edip tekrar deneyin.",
    ok: "Firebase isteği kabul etti", mixed: "Kısmi gönderim", rejected: "Gönderim başarısız",
    check: "Bildirimi telefonda kontrol edin. Firebase, bildirimin görüntülendiğini doğrulamaz.",
  },
  en: {
    pending: "Testing…", accepted: "Accepted by Firebase", failed: "Failed",
    none: "No Stock device registered for this account",
    blocked: "Multiple Stock devices registered: test blocked.", blockedHelp: "Use an administrator test account with one Stock phone under your control.",
    action: "Open the app with the same account, allow Android notifications and try again.",
    config: "Check the Firebase connection in Integrations and try again.",
    error: "Test unavailable. Check the connection and try again.",
    ok: "Request accepted by Firebase", mixed: "Partial success", rejected: "Send failed",
    check: "Check the phone for the notification. Firebase does not confirm it was displayed.",
  },
  ar: {
    pending: "جارٍ الاختبار…", accepted: "قبله Firebase", failed: "فشل",
    none: "لا يوجد جهاز Stock مسجّل لهذا الحساب",
    blocked: "أجهزة Stock متعددة مسجّلة: تم إيقاف الاختبار.", blockedHelp: "استخدم حساب مسؤول للاختبار مع هاتف Stock واحد تحت سيطرتك.",
    action: "افتح التطبيق بالحساب نفسه واسمح بإشعارات Android ثم أعد المحاولة.",
    config: "تحقق من اتصال Firebase في قسم التكاملات ثم أعد المحاولة.",
    error: "تعذّر الاختبار. تحقق من الاتصال ثم أعد المحاولة.",
    ok: "قبل Firebase الطلب", mixed: "نجح الإرسال جزئيًا", rejected: "فشل الإرسال",
    check: "تحقق من وصول الإشعار على الهاتف. لا يؤكد Firebase ظهور الإشعار.",
  },
  ru: {
    pending: "Идёт проверка…", accepted: "Принято Firebase", failed: "Ошибки",
    none: "К этой учётной записи не привязано ни одно устройство Stock",
    blocked: "Зарегистрировано несколько устройств Stock: проверка заблокирована.", blockedHelp: "Используйте тестовую учётную запись администратора с одним контролируемым телефоном Stock.",
    action: "Войдите в приложение с той же учётной записью, разрешите уведомления Android и повторите попытку.",
    config: "Проверьте подключение Firebase в разделе интеграций и повторите попытку.",
    error: "Проверка не удалась. Проверьте соединение и повторите попытку.",
    ok: "Firebase принял запрос", mixed: "Часть запросов не отправлена", rejected: "Ошибка отправки",
    check: "Проверьте уведомление на телефоне. Firebase не подтверждает его показ.",
  },
  uk: {
    pending: "Триває перевірка…", accepted: "Прийнято Firebase", failed: "Помилки",
    none: "До цього облікового запису не прив’язано жодного пристрою Stock",
    blocked: "Зареєстровано кілька пристроїв Stock: перевірку заблоковано.", blockedHelp: "Використовуйте тестовий обліковий запис адміністратора з одним контрольованим телефоном Stock.",
    action: "Увійдіть у застосунок із тим самим обліковим записом, дозвольте сповіщення Android і спробуйте ще раз.",
    config: "Перевірте підключення Firebase в розділі інтеграцій і спробуйте ще раз.",
    error: "Перевірка не вдалася. Перевірте з’єднання та спробуйте ще раз.",
    ok: "Firebase прийняв запит", mixed: "Частину запитів не надіслано", rejected: "Помилка надсилання",
    check: "Перевірте сповіщення на телефоні. Firebase не підтверджує його показ.",
  },
} satisfies Record<Locale, Record<string, string>>;

type Result = { configured: boolean | null; sent: number; failed: number; blocked?: "multiple_devices" | null };
type Props = { locale: Locale; pending: boolean; error: boolean; result?: Result };

export function FirebaseTestStatus({ locale, pending, error, result }: Props) {
  const t = copy[locale] ?? copy.en;
  // A mutation can still hold data from a previous attempt. Never report it again
  // while sending, after an error or alongside an unsaved credential.
  const blocked = !pending && !error && result?.blocked === "multiple_devices";
  const counts = !pending && !error && !blocked && result?.configured ? result : undefined;
  const sent = counts?.sent ?? 0;
  const failed = counts?.failed ?? 0;
  const noDevices = Boolean(counts && !sent && !failed);
  const warning = !pending && (error || blocked || failed > 0 || result?.configured === false);
  const Icon = pending ? LoaderCircle : warning ? AlertTriangle : noDevices ? Smartphone : CheckCircle2;
  const title = pending ? t.pending : error ? t.error : !result ? null
    : blocked ? t.blocked : !result.configured ? t.config : noDevices ? t.none
    : !sent ? t.rejected : failed ? t.mixed : t.ok;
  const help = blocked ? t.blockedHelp : noDevices ? t.action : sent ? t.check : failed ? t.config : null;

  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      {title && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-paper/15 bg-paper/5 p-4 text-sm text-paper">
          <Icon aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${pending ? "motion-safe:animate-spin" : ""} ${warning ? "text-amber-300" : "text-sky-300"}`} />
          <div className="min-w-0 space-y-2">
            <p className="font-semibold">{title}</p>
            {counts && !noDevices && (
              <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                {([[t.accepted, sent], [t.failed, failed]] as const).map(([label, value]) => (
                  <div key={label} className="flex items-baseline gap-2">
                    <dt className="text-paper/75">{label}</dt>
                    <dd className="font-mono text-sm font-semibold">{value.toLocaleString(locale)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {help && <p className="text-xs leading-relaxed text-paper/80">{help}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
