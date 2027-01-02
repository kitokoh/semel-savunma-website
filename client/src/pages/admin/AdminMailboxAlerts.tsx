import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, RotateCw, Volume2, VolumeX, X } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { readAlertSnapshot, sampleInbox, writeAlertSnapshot, type InboxCounts, type InboxSignal } from "./mailbox-alerts-state";
import { mailboxSoundReady, playMailboxSound, supportsMailboxSound, unlockMailboxSound } from "./mailbox-alerts-sound";
import { AlertDetailPanel, alertLastSeen, useAlertClock } from "./AlertDetailPanel";
import { alertDate, alertDetailText, mailboxAlertDetails } from "./alert-detail";

const labels = {
  fr: { title:"Notifications", received:"Nouveaux e-mails", empty:"Aucune alerte non lue", mailbox:"Ouvrir Mailbox", on:"Activer le son", off:"Couper le son", unavailable:"Le son est indisponible dans ce navigateur.", retry:"Utilisez le test du son pour le réactiver.", close:"Fermer", delay:"Alertes dans cet onglet lorsque l’administration est ouverte." },
  en: { title:"Notifications", received:"New emails", empty:"No unread alerts", mailbox:"Open Mailbox", on:"Enable sound", off:"Mute sound", unavailable:"Sound is unavailable in this browser.", retry:"Use the sound test to reactivate sound.", close:"Dismiss", delay:"Alerts in this tab while the admin area is open." },
  tr: { title:"Bildirimler", received:"Yeni e-postalar", empty:"Okunmamış bildirim yok", mailbox:"Posta kutusunu aç", on:"Sesi aç", off:"Sesi kapat", unavailable:"Bu tarayıcıda ses kullanılamıyor.", retry:"Sesi yeniden açmak için ses testini kullanın.", close:"Kapat", delay:"Yönetim alanı açıkken bildirimler bu sekmede görünür." },
  ar: { title:"الإشعارات", received:"رسائل بريد جديدة", empty:"لا توجد تنبيهات غير مقروءة", mailbox:"فتح صندوق البريد", on:"تشغيل الصوت", off:"كتم الصوت", unavailable:"الصوت غير متاح في هذا المتصفح.", retry:"استخدم اختبار الصوت لإعادة تفعيله.", close:"إغلاق", delay:"تظهر التنبيهات في علامة التبويب هذه عند فتح لوحة الإدارة." },
  ru: { title:"Уведомления", received:"Новые письма", empty:"Нет непрочитанных уведомлений", mailbox:"Открыть почту", on:"Включить звук", off:"Выключить звук", unavailable:"В этом браузере звук недоступен.", retry:"Запустите проверку, чтобы снова включить звук.", close:"Закрыть", delay:"Уведомления в этой вкладке при открытой панели управления." },
  uk: { title:"Сповіщення", received:"Нові листи", empty:"Немає непрочитаних сповіщень", mailbox:"Відкрити пошту", on:"Увімкнути звук", off:"Вимкнути звук", unavailable:"Звук недоступний у цьому браузері.", retry:"Запустіть перевірку, щоб знову увімкнути звук.", close:"Закрити", delay:"Сповіщення в цій вкладці, коли панель керування відкрита." },
};
const toolbarCopy = {
  fr: { bell: "Notifications Mailbox", pending: "Vérification des notifications…", notConfigured: "Les notifications Mailbox ne sont pas configurées sur ce serveur.", disconnected: "Impossible de vérifier les nouvelles notifications. Le dernier compteur n’est pas affiché.", refresh: "Réessayer la vérification", unread: "Alertes non lues", markAlerts: "Marquer les alertes comme lues", settings: "Préférences des notifications", testSound: "Tester le son dans cet onglet", tested: "Son de test joué." },
  en: { bell: "Mailbox notifications", pending: "Checking notifications…", notConfigured: "Mailbox notifications are not configured on this server.", disconnected: "Could not check for new notifications. The last count is not shown.", refresh: "Retry the check", unread: "Unread alerts", markAlerts: "Mark alerts as read", settings: "Notification settings", testSound: "Test sound in this tab", tested: "Test sound played." },
  tr: { bell: "Posta kutusu bildirimleri", pending: "Bildirimler denetleniyor…", notConfigured: "Bu sunucuda posta kutusu bildirimleri yapılandırılmamış.", disconnected: "Yeni bildirimler denetlenemedi. Son sayı gösterilmiyor.", refresh: "Denetimi yeniden dene", unread: "Okunmamış bildirimler", markAlerts: "Bildirimleri okundu olarak işaretle", settings: "Bildirim ayarları", testSound: "Bu sekmede sesi dene", tested: "Test sesi çalındı." },
  ar: { bell: "إشعارات صندوق البريد", pending: "جارٍ التحقق من الإشعارات…", notConfigured: "إشعارات صندوق البريد غير مهيأة على هذا الخادم.", disconnected: "تعذّر التحقق من الإشعارات الجديدة. لا يظهر العدد السابق.", refresh: "إعادة محاولة التحقق", unread: "تنبيهات غير مقروءة", markAlerts: "تحديد التنبيهات كمقروءة", settings: "إعدادات الإشعارات", testSound: "اختبار الصوت في علامة التبويب هذه", tested: "تم تشغيل صوت الاختبار." },
  ru: { bell: "Уведомления почты", pending: "Проверка уведомлений…", notConfigured: "Уведомления почты не настроены на этом сервере.", disconnected: "Не удалось проверить новые уведомления. Последнее число не показано.", refresh: "Повторить проверку", unread: "Непрочитанные уведомления", markAlerts: "Отметить уведомления прочитанными", settings: "Настройки уведомлений", testSound: "Проверить звук в этой вкладке", tested: "Проверочный звук воспроизведён." },
  uk: { bell: "Сповіщення пошти", pending: "Перевірка сповіщень…", notConfigured: "Сповіщення пошти не налаштовано на цьому сервері.", disconnected: "Не вдалося перевірити нові сповіщення. Останній лічильник приховано.", refresh: "Повторити перевірку", unread: "Непрочитані сповіщення", markAlerts: "Позначити сповіщення прочитаними", settings: "Налаштування сповіщень", testSound: "Перевірити звук у цій вкладці", tested: "Тестовий звук відтворено." },
} satisfies Record<keyof typeof labels, Record<string, string>>;

type Snapshot = Parameters<typeof sampleInbox>[1];
const zero = { info: 0, contact: 0 };

type NoticeQuery = {
  data?: InboxSignal | null;
  isError: boolean;
  fetchStatus: "paused" | "fetching" | "idle";
};

export function mailboxNoticeStatus(query: NoticeQuery, sampled?: InboxSignal) {
  if (query.isError || query.fetchStatus === "paused") return "disconnected";
  if (query.data === null) return "notConfigured";
  if (!query.data || query.data !== sampled) return "pending";
  return "ready";
}

function browserStorage(): Storage | undefined {
  try { return window.localStorage; } catch { return undefined; }
}
function soundPreference(storage: Storage | undefined, key: string) {
  try { return storage?.getItem(key) === "on"; } catch { return false; }
}

export default function AdminMailboxAlerts({ adminId }: { adminId: string }) {
  const { locale } = useI18n();
  const l = { ...labels[locale], ...toolbarCopy[locale] };
  const id = useId();
  const storage = browserStorage();
  const key = `semel.admin.mail-alerts.${adminId}`;
  const soundKey = `${key}.sound`;
  const [wanted, setWanted] = useState(() => soundPreference(storage, soundKey));
  const [ready, setReady] = useState(mailboxSoundReady);
  const [requesting, setRequesting] = useState(false);
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState(0);
  const [visible, setVisible] = useState(() => typeof document !== "undefined" && document.visibilityState === "visible");
  const [sampled, setSampled] = useState<{ signal: InboxSignal; unread: InboxCounts }>();
  const [soundTest, setSoundTest] = useState<"idle" | "played" | "failed">("idle");
  const clock = useAlertClock();
  const memory = useRef<Snapshot>(null);
  const started = useRef(false);
  const details = useRef<HTMLDetailsElement>(null);
  const notices = trpc.mailbox.inboxNotices.useQuery(undefined, {
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    staleTime: 15_000,
    retry: false,
  });
  const signal = notices.isError || notices.fetchStatus === "paused" ? null : notices.data;
  const status = mailboxNoticeStatus(notices, sampled?.signal);
  const unread = status === "ready" ? sampled?.unread ?? zero : zero;

  useEffect(() => {
    const track = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", track);
    track();
    return () => document.removeEventListener("visibilitychange", track);
  }, []);

  useEffect(() => {
    if (!signal) { setFlash(0); return; }
    if (!visible) return;
    const current = signal;
    let cancelled = false;
    function update(allowSound: boolean) {
      if (cancelled || document.visibilityState !== "visible") return;
      const saved = storage && readAlertSnapshot(storage, key);
      const result = sampleInbox(current, saved || memory.current, started.current);
      started.current = true;
      memory.current = result.next;
      if (storage) writeAlertSnapshot(storage, key, result.next);
      setSampled({ signal: current, unread: result.unread });
      if (result.arrived && document.visibilityState === "visible") {
        setFlash(result.arrived);
        if (allowSound && soundPreference(storage, soundKey)) {
          if (!playMailboxSound()) setReady(false);
        } else if (allowSound && !storage && wanted && !playMailboxSound()) {
          setReady(false);
        }
      }
    }
    // One tab claims an arriving batch when the browser supports Web Locks.
    // Only counters, not any message fields, are written to local storage.
    if (storage && navigator.locks) {
      void navigator.locks.request(key, () => update(true)).catch(() => update(false));
    } else {
      update(true);
    }
    return () => { cancelled = true; };
  }, [signal, key, soundKey, storage, visible, wanted]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === soundKey) setWanted(soundPreference(storage, soundKey));
      if (event.key === key && storage && signal) {
        // Do not write or play from a storage event.
        setSampled({ signal, unread: sampleInbox(signal, readAlertSnapshot(storage, key), false).unread });
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key, soundKey, storage, signal]);

  const count = unread.info + unread.contact;
  const format = (n: number) => new Intl.NumberFormat(locale).format(n);
  const markSeen = () => {
    if (!signal || status !== "ready") return;
    const update = () => {
      // Retain newer counts already observed by another tab.
      const saved = storage && readAlertSnapshot(storage, key);
      const current = signal;
      const latest = sampleInbox(current, saved || memory.current, false).next;
      const through = { ...latest.observed };
      const next = { generation: latest.generation, seen: through, observed: through };
      memory.current = next;
      if (storage) writeAlertSnapshot(storage, key, next);
      setSampled({ signal: current, unread: zero });
      setFlash(0);
    };
    if (storage && navigator.locks) void navigator.locks.request(key, update).catch(update);
    else update();
  };
  async function changeSound() {
    setSoundTest("idle");
    if (wanted) {
      try { storage?.setItem(soundKey, "off"); } catch { /* optional preference */ }
      setWanted(false);
      return;
    }
    setRequesting(true);
    const unlocked = await unlockMailboxSound();
    setRequesting(false);
    setReady(unlocked);
    if (!unlocked) { setSoundTest("failed"); return; }
    try { storage?.setItem(soundKey, "on"); } catch { /* optional preference */ }
    setWanted(true);
  }

  async function testSound() {
    setSoundTest("idle");
    setRequesting(true);
    const unlocked = await unlockMailboxSound();
    const played = unlocked && playMailboxSound();
    setReady(played);
    setSoundTest(played ? "played" : "failed");
    setRequesting(false);
  }

  // Le détail peut lire le dernier relevé du serveur avant la baseline du son ;
  // il reste masqué dès que le relevé est absent, en erreur ou déconnecté.
  const detailUnread = status === "ready" ? unread : status === "pending" && notices.data ? notices.data : zero;
  const detailCount = detailUnread.info + detailUnread.contact;
  const showDetail = status === "ready" || (status === "pending" && notices.data != null);
  const description = status === "ready" ? (count ? `${l.unread} : ${format(count)}` : l.empty) : l[status];
  const activeFlash = status === "ready" ? flash : 0;
  const descriptionId = `${id}-notice-state`;
  function closePanel(restoreFocus = false) {
    const panel = details.current;
    if (!panel?.open) return;
    panel.open = false;
    if (restoreFocus) panel.querySelector("summary")?.focus();
  }
  useEffect(() => {
    function onOutside(event: PointerEvent) {
      const panel = details.current;
      if (panel?.open && event.target instanceof Node && !panel.contains(event.target)) panel.open = false;
    }
    document.addEventListener("pointerdown", onOutside);
    return () => document.removeEventListener("pointerdown", onOutside);
  }, []);

  return (
    <div className="shrink-0 sm:relative">
      <span id={descriptionId} className="sr-only">{description}</span>
      <details name="semel-admin-header-popover" ref={details} onToggle={event => setOpen(event.currentTarget.open)} onKeyDown={event => {
        if (event.key === "Escape" && details.current?.open) {
          event.preventDefault();
          event.stopPropagation();
          closePanel(true);
        }
      }}>
        <summary aria-label={l.bell} aria-describedby={descriptionId} title={l.bell}
          className="relative grid h-10 w-10 cursor-pointer list-none place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
          <Bell size={18} aria-hidden="true" />
          {count > 0 && <span aria-hidden="true" className="absolute -end-1 -top-1 min-w-5 rounded-full bg-brand px-1 text-center text-[0.63rem] font-semibold leading-5 text-white">
            {count > 99 ? "99+" : format(count)}
          </span>}
        </summary>
        <section aria-labelledby={id} className="absolute start-3 end-3 top-full z-30 mt-2 max-h-[min(70dvh,26rem)] space-y-3 overflow-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 shadow-xl [overflow-wrap:anywhere] sm:start-auto sm:end-[-3rem] sm:w-72 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id={id} className="font-semibold">{l.title}</h2>
            <button type="button" aria-label={l.close} onClick={() => closePanel(true)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
              <X size={17} aria-hidden="true" />
            </button>
          </div>
          <div aria-busy={status === "pending" || notices.isFetching} className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-slate-700">{description}</p>
            {count > 0 && <ul className="mt-1 text-slate-600">
              {unread.info > 0 && <li>Info : {format(unread.info)}</li>}
              {unread.contact > 0 && <li>Contact : {format(unread.contact)}</li>}
            </ul>}
          </div>
          {showDetail && <AlertDetailPanel
            rows={[
              { key: "source", label: alertDetailText(locale, "source"), value: alertDetailText(locale, "sourceMailbox") },
              { key: "subject", label: alertDetailText(locale, "subject"), value: alertDetailText(locale, "subjectMailbox") },
              { key: "date", label: alertDetailText(locale, "date"), value: alertDetailText(locale, "dateMailbox"), muted: true },
              { key: "status", label: alertDetailText(locale, "status"), value: detailCount > 0 ? alertDetailText(locale, "statusUnread") : alertDetailText(locale, "statusRead") },
            ]}
            links={mailboxAlertDetails(detailUnread).map(detail => ({
              href: detail.href,
              label: alertDetailText(locale, "openMailboxAccount", { account: detail.label }),
            }))}
            preview={detailCount > 0
              ? alertDetailText(locale, "previewMailbox", { info: format(detailUnread.info), contact: format(detailUnread.contact) })
              : alertDetailText(locale, "previewMailboxEmpty")}
            lastSeen={alertLastSeen(locale, alertDate(clock, locale))}
          />}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/admin/communication" onClick={() => { closePanel(); setFlash(0); }} className="font-semibold text-brand underline">{l.mailbox}</Link>
            {count > 0 && <button type="button" className="text-slate-700 underline" onClick={markSeen}>{l.markAlerts}</button>}
            {(status === "disconnected" || status === "notConfigured") && <button type="button" className="inline-flex items-center gap-1 text-brand underline disabled:opacity-60" disabled={notices.isFetching} onClick={() => void notices.refetch()}>
              <RotateCw size={14} aria-hidden="true" />{l.refresh}
            </button>}
            {status === "notConfigured" && <Link href="/admin/integrations" onClick={() => closePanel()} className="text-brand underline">{l.settings}</Link>}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 pt-2">
            {supportsMailboxSound() ? <>
              <button type="button" aria-pressed={wanted} disabled={requesting} className="flex items-center gap-2 text-slate-700 underline disabled:opacity-60" onClick={() => void changeSound()}>
                {wanted ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
                {wanted ? l.off : l.on}
              </button>
              <button type="button" disabled={requesting} onClick={() => void testSound()} className="text-slate-700 underline disabled:opacity-60">{l.testSound}</button>
            </> : <p className="text-xs text-slate-600">{l.unavailable}</p>}
            {soundTest !== "idle" ? <p role="status" className="basis-full text-xs text-slate-600">{soundTest === "played" ? l.tested : l.unavailable}</p>
              : wanted && !ready && <p className="basis-full text-xs text-slate-600">{l.retry}</p>}
          </div>
          <p className="text-xs text-slate-600">{l.delay}</p>
        </section>
      </details>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{open ? description : activeFlash ? `${l.received} : ${format(activeFlash)}` : ""}</div>
      {activeFlash > 0 && createPortal(<div className="fixed bottom-4 start-4 end-4 z-30 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 shadow-lg sm:start-auto sm:max-w-sm">
        <span className="font-semibold">{l.received} : {format(activeFlash)}</span>
        <Link href="/admin/communication" className="ms-auto text-brand underline" onClick={() => setFlash(0)}>{l.mailbox}</Link>
        <button type="button" aria-label={l.close} onClick={() => setFlash(0)}><X size={17} aria-hidden /></button>
      </div>, document.body)}
    </div>
  );
}
