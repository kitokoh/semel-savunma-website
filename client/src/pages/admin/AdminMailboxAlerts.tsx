import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, Volume2, VolumeX, X } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { readAlertSnapshot, sampleInbox, writeAlertSnapshot, type InboxCounts } from "./mailbox-alerts-state";
import { mailboxSoundReady, playMailboxSound, supportsMailboxSound, unlockMailboxSound } from "./mailbox-alerts-sound";

const labels = {
  fr: { title:"Notifications", received:"Nouveaux e-mails", empty:"Aucun nouvel e-mail", mailbox:"Ouvrir Mailbox", seen:"Marquer comme lu", on:"Activer le son", off:"Couper le son", unavailable:"Le son est indisponible dans ce navigateur.", retry:"Cliquer pour réactiver le son", close:"Fermer", delay:"Alertes dans cet onglet lorsque l’administration est ouverte." },
  en: { title:"Notifications", received:"New emails", empty:"No new email", mailbox:"Open Mailbox", seen:"Mark as read", on:"Enable sound", off:"Mute sound", unavailable:"Sound is unavailable in this browser.", retry:"Click to reactivate sound", close:"Dismiss", delay:"Alerts in this tab while the admin area is open." },
  tr: { title:"Bildirimler", received:"Yeni e-postalar", empty:"Yeni e-posta yok", mailbox:"Posta kutusunu aç", seen:"Okundu olarak işaretle", on:"Sesi aç", off:"Sesi kapat", unavailable:"Bu tarayıcıda ses kullanılamıyor.", retry:"Sesi yeniden açmak için tıklayın", close:"Kapat", delay:"Yönetim alanı açıkken bildirimler bu sekmede görünür." },
  ar: { title:"الإشعارات", received:"رسائل بريد جديدة", empty:"لا توجد رسائل بريد جديدة", mailbox:"فتح صندوق البريد", seen:"تحديد كمقروء", on:"تشغيل الصوت", off:"كتم الصوت", unavailable:"الصوت غير متاح في هذا المتصفح.", retry:"انقر لإعادة تفعيل الصوت", close:"إغلاق", delay:"تظهر التنبيهات في علامة التبويب هذه عند فتح لوحة الإدارة." },
  ru: { title:"Уведомления", received:"Новые письма", empty:"Новых писем нет", mailbox:"Открыть почту", seen:"Отметить прочитанным", on:"Включить звук", off:"Выключить звук", unavailable:"В этом браузере звук недоступен.", retry:"Нажмите, чтобы снова включить звук", close:"Закрыть", delay:"Уведомления в этой вкладке при открытой панели управления." },
  uk: { title:"Сповіщення", received:"Нові листи", empty:"Нових листів немає", mailbox:"Відкрити пошту", seen:"Позначити прочитаним", on:"Увімкнути звук", off:"Вимкнути звук", unavailable:"Звук недоступний у цьому браузері.", retry:"Натисніть, щоб знову увімкнути звук", close:"Закрити", delay:"Сповіщення в цій вкладці, коли панель керування відкрита." },
};
type Snapshot = Parameters<typeof sampleInbox>[1];
const zero = { info: 0, contact: 0 };

function browserStorage(): Storage | undefined {
  try { return window.localStorage; } catch { return undefined; }
}
function soundPreference(storage: Storage | undefined, key: string) {
  try { return storage?.getItem(key) === "on"; } catch { return false; }
}

export default function AdminMailboxAlerts({ adminId }: { adminId: string }) {
  const { locale } = useI18n();
  const l = labels[locale as keyof typeof labels] ?? labels.en;
  const id = useId();
  const storage = browserStorage();
  const key = `semel.admin.mail-alerts.${adminId}`;
  const soundKey = `${key}.sound`;
  const [wanted, setWanted] = useState(() => soundPreference(storage, soundKey));
  const [ready, setReady] = useState(mailboxSoundReady);
  const [requesting, setRequesting] = useState(false);
  const [flash, setFlash] = useState(0);
  const [visible, setVisible] = useState(() => typeof document !== "undefined" && document.visibilityState === "visible");
  const [unread, setUnread] = useState<InboxCounts>(zero);
  const memory = useRef<Snapshot>(null);
  const started = useRef(false);
  const details = useRef<HTMLDetailsElement>(null);
  const notices = trpc.mailbox.inboxNotices.useQuery(undefined, {
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    staleTime: 15_000,
    retry: false,
  });

  useEffect(() => {
    const track = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", track);
    track();
    return () => document.removeEventListener("visibilitychange", track);
  }, []);

  useEffect(() => {
    if (!notices.data || !visible) return;
    const current = notices.data;
    let cancelled = false;
    function update(allowSound: boolean) {
      if (cancelled || document.visibilityState !== "visible") return;
      const saved = storage && readAlertSnapshot(storage, key);
      const result = sampleInbox(current, saved || memory.current, started.current);
      started.current = true;
      memory.current = result.next;
      if (storage) writeAlertSnapshot(storage, key, result.next);
      setUnread(result.unread);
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
  }, [notices.data, key, soundKey, storage, visible, wanted]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === soundKey) setWanted(soundPreference(storage, soundKey));
      if (event.key === key && storage && notices.data) {
        // Do not write or play from a storage event.
        setUnread(sampleInbox(notices.data, readAlertSnapshot(storage, key), false).unread);
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key, soundKey, storage, notices.data]);

  const count = unread.info + unread.contact;
  const format = (n: number) => new Intl.NumberFormat(locale).format(n);
  const markSeen = () => {
    if (!notices.data) return;
    const update = () => {
      // Retain newer counts already observed by another tab.
      const saved = storage && readAlertSnapshot(storage, key);
      const current = notices.data!;
      const latest = sampleInbox(current, saved || memory.current, false).next;
      const through = { ...latest.observed };
      const next = { generation: latest.generation, seen: through, observed: through };
      memory.current = next;
      if (storage) writeAlertSnapshot(storage, key, next);
      setUnread(zero);
      setFlash(0);
    };
    if (storage && navigator.locks) void navigator.locks.request(key, update).catch(update);
    else update();
  };
  async function changeSound() {
    if (wanted && ready) {
      try { storage?.setItem(soundKey, "off"); } catch { /* optional preference */ }
      setWanted(false);
      return;
    }
    setRequesting(true);
    const unlocked = await unlockMailboxSound();
    setRequesting(false);
    setReady(unlocked);
    if (!unlocked) return;
    try { storage?.setItem(soundKey, "on"); } catch { /* optional preference */ }
    setWanted(true);
    playMailboxSound();
  }
  // No private mail is mounted in this header. Poll failures and setups
  // without the VDS bridge do not generate synthetic alerts.
  if (!notices.data) return null;

  return (
    <div className="relative">
      <details name="semel-admin-header-popover" ref={details} onKeyDown={event => {
        if (event.key === "Escape" && details.current?.open) {
          details.current.open = false;
          details.current.querySelector("summary")?.focus();
          event.stopPropagation();
        }
      }}>
        <summary aria-label={count ? `${l.title} : ${format(count)}` : l.title}
          className="relative grid h-10 w-10 cursor-pointer list-none place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
          <Bell size={18} aria-hidden="true" />
          {count > 0 && <span aria-hidden="true" className="absolute -end-1 -top-1 min-w-5 rounded-full bg-brand px-1 text-center text-[0.63rem] font-semibold leading-5 text-white">
            {count > 99 ? "99+" : format(count)}
          </span>}
        </summary>
        <section aria-labelledby={id} className="fixed start-3 end-3 top-[4.6rem] z-30 space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 shadow-xl sm:absolute sm:start-auto sm:end-0 sm:top-full sm:mt-2 sm:w-72">
          <h2 id={id} className="font-semibold">{l.title}</h2>
          {count ? (
            <div>
              <p>{l.received} : {format(count)}</p>
              <ul className="mt-1 text-slate-600">
                {unread.info > 0 && <li dir="ltr">Info : {format(unread.info)}</li>}
                {unread.contact > 0 && <li dir="ltr">Contact : {format(unread.contact)}</li>}
              </ul>
            </div>
          ) : <p className="text-slate-600">{l.empty}</p>}
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <Link href="/admin/mailbox" onClick={() => { if (details.current) details.current.open = false; setFlash(0); }} className="font-semibold text-brand underline">{l.mailbox}</Link>
            {count > 0 && <button type="button" className="underline" onClick={markSeen}>{l.seen}</button>}
          </div>
          {supportsMailboxSound() ? (
            <button type="button" aria-pressed={wanted && ready} disabled={requesting} className="flex items-center gap-2 text-slate-700 underline disabled:opacity-60" onClick={() => void changeSound()}>
              {wanted && ready ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
              {wanted ? ready ? l.off : l.retry : l.on}
            </button>
          ) : <p className="text-xs text-slate-600">{l.unavailable}</p>}
          <p className="text-xs text-slate-600">{l.delay}</p>
        </section>
      </details>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{flash ? `${l.received} : ${format(flash)}` : ""}</div>
      {flash > 0 && createPortal(<div className="fixed bottom-4 start-4 end-4 z-30 flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 shadow-lg sm:start-auto sm:max-w-sm">
        <span className="font-semibold">{l.received} : {format(flash)}</span>
        <Link href="/admin/mailbox" className="ms-auto text-brand underline" onClick={() => setFlash(0)}>{l.mailbox}</Link>
        <button type="button" aria-label={l.close} onClick={() => setFlash(0)}><X size={17} aria-hidden /></button>
      </div>, document.body)}
    </div>
  );
}
