import { useEffect, useId, useRef, useState } from "react";
import { ShieldCheck, Volume2, VolumeX, X } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { supportsMailboxSound } from "./mailbox-alerts-sound";
import { armTedSound, muteTedSound, playTedAlertOnce, supportsTedAutoSound, tedAlertAdvance, testTedSound, useTedSound } from "./defense-ted-alert-sound";
import { AlertDetailPanel, alertLastSeen, useAlertClock } from "./AlertDetailPanel";
import { alertDate, alertDetailText, tedNoticeHref } from "./alert-detail";

const copy = {
  fr: { bell: "Alertes TED · pièces détachées de défense", count: "Nouveaux avis TED à examiner", empty: "Aucun nouvel avis TED à examiner.", loading: "Vérification des alertes…", failed: "Impossible de vérifier les alertes.", open: "Ouvrir la veille pièces détachées", seen: "Marquer ces alertes comme lues", close: "Fermer", on: "Activer le son renforcé", arm: "Réactiver le son dans cet onglet", off: "Couper le son", test: "Tester le son", played: "Son de test joué.", unsupported: "Son automatique indisponible dans ce navigateur ou ce contexte.", note: "Le son nécessite un onglet actif et autorisé par le navigateur. Les alertes restent consultables ici." },
  en: { bell: "TED alerts · defense spare parts", count: "New TED notices to review", empty: "No new TED notices to review.", loading: "Checking alerts…", failed: "Could not check alerts.", open: "Open spare-parts watch", seen: "Mark these alerts as read", close: "Close", on: "Enable stronger sound", arm: "Re-enable sound in this tab", off: "Mute sound", test: "Test sound", played: "Test sound played.", unsupported: "Automatic sound isn’t available in this browser or context.", note: "Sound requires a visible, browser-authorized tab. Alerts remain available here." },
  tr: { bell: "TED uyarıları · savunma yedek parçaları", count: "İncelenecek yeni TED ilanları", empty: "İncelenecek yeni TED ilanı yok.", loading: "Uyarılar denetleniyor…", failed: "Uyarılar denetlenemedi.", open: "Yedek parça takibini aç", seen: "Bu uyarıları okundu olarak işaretle", close: "Kapat", on: "Daha belirgin sesi aç", arm: "Bu sekmede sesi yeniden aç", off: "Sesi kapat", test: "Sesi dene", played: "Test sesi çalındı.", unsupported: "Bu tarayıcıda veya ortamda otomatik ses kullanılamıyor.", note: "Ses için görünür ve tarayıcının izin verdiği bir sekme gerekir. Uyarılar burada kalır." },
  ar: { bell: "تنبيهات TED · قطع غيار الدفاع", count: "إعلانات TED جديدة للمراجعة", empty: "لا توجد إعلانات TED جديدة للمراجعة.", loading: "جارٍ التحقق من التنبيهات…", failed: "تعذّر التحقق من التنبيهات.", open: "فتح متابعة قطع الغيار", seen: "وضع علامة مقروء على هذه التنبيهات", close: "إغلاق", on: "تفعيل الصوت الأقوى", arm: "إعادة تفعيل الصوت في علامة التبويب", off: "كتم الصوت", test: "اختبار الصوت", played: "تم تشغيل صوت الاختبار.", unsupported: "التشغيل التلقائي للصوت غير متاح في هذا المتصفح أو السياق.", note: "يتطلب الصوت علامة تبويب ظاهرة ومصرّحًا بها. تبقى التنبيهات متاحة هنا." },
  ru: { bell: "Оповещения TED · запчасти для обороны", count: "Новые объявления TED для проверки", empty: "Нет новых объявлений TED для проверки.", loading: "Проверяем оповещения…", failed: "Не удалось проверить оповещения.", open: "Открыть мониторинг запчастей", seen: "Отметить эти оповещения прочитанными", close: "Закрыть", on: "Включить усиленный звук", arm: "Снова включить звук в этой вкладке", off: "Отключить звук", test: "Проверить звук", played: "Проверочный звук воспроизведён.", unsupported: "Автозвук недоступен в этом браузере или режиме.", note: "Для звука требуется видимая вкладка с разрешением браузера. Оповещения остаются здесь." },
  uk: { bell: "Сповіщення TED · запчастини для оборони", count: "Нові оголошення TED для перевірки", empty: "Немає нових оголошень TED для перевірки.", loading: "Перевіряємо сповіщення…", failed: "Не вдалося перевірити сповіщення.", open: "Відкрити моніторинг запчастин", seen: "Позначити ці сповіщення прочитаними", close: "Закрити", on: "Увімкнути посилений звук", arm: "Знову ввімкнути звук у цій вкладці", off: "Вимкнути звук", test: "Перевірити звук", played: "Тестовий звук відтворено.", unsupported: "Автоматичний звук недоступний у цьому браузері або режимі.", note: "Для звуку потрібна видима вкладка з дозволом браузера. Сповіщення залишаються тут." },
} satisfies Record<Locale, Record<string, string>>;

export function DefenseTedSoundControls({ adminId }: { adminId: string }) {
  const { locale } = useI18n();
  const c = copy[locale];
  const { wanted, armed } = useTedSound(adminId);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<"played" | "failed">();
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-x-3 gap-y-2">
      {supportsTedAutoSound() && supportsMailboxSound() &&
        <button type="button" aria-pressed={armed} disabled={busy}
          className="inline-flex min-h-10 items-center gap-2 underline focus-visible:outline focus-visible:outline-2 disabled:opacity-50"
          onClick={async () => {
            setResult(undefined);
            if (armed) { muteTedSound(adminId); return; }
            setBusy(true);
            if (!await armTedSound(adminId)) setResult("failed");
            setBusy(false);
          }}>
          {armed ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
          {armed ? c.off : wanted ? c.arm : c.on}
        </button>}
      {wanted && !armed && <button type="button" className="min-h-10 underline" onClick={() => muteTedSound(adminId)}>{c.off}</button>}
      {supportsMailboxSound() && <button type="button" disabled={busy} className="min-h-10 underline focus-visible:outline focus-visible:outline-2 disabled:opacity-50"
        onClick={async () => { setBusy(true); setResult(await testTedSound() ? "played" : "failed"); setBusy(false); }}>{c.test}</button>}
    </div>
    {result && <p role="status" className="text-xs">{result === "played" ? c.played : c.unsupported}</p>}
    {!supportsTedAutoSound() && !result && <p className="text-xs">{c.unsupported}</p>}
    <p className="text-xs opacity-80">{c.note}</p>
  </div>;
}

type Signal = { count: number; latest: number };
export function DefenseTedAlertBell({ adminId, signal, failed, markSeen, clearing, notices }: {
  adminId: string; signal?: Signal; failed?: boolean; markSeen: (through: number) => void; clearing?: boolean;
  /** Avis publics transmis par le serveur : sert uniquement à un lien TED vérifié. */
  notices?: readonly { publicationNumber?: unknown; officialNoticeUrl?: unknown }[];
}) {
  const { locale } = useI18n();
  const c = copy[locale];
  const id = useId();
  const details = useRef<HTMLDetailsElement>(null);
  const previous = useRef<number | undefined>(undefined);
  const [visible, setVisible] = useState(() => typeof document !== "undefined" && document.visibilityState === "visible");
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", update);
    update();
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  const count = failed ? 0 : signal?.count ?? 0;
  const clock = useAlertClock();
  const format = (n: number) => new Intl.NumberFormat(locale).format(n);
  const description = failed ? c.failed : !signal ? c.loading : count ? `${c.count} : ${format(count)}` : c.empty;
  // Un lien n'est proposé que pour un avis public dont l'URL officielle TED est
  // vérifiée ; le serveur n'en transmet pas encore, la liste reste donc vide.
  const tedLinks = (notices ?? [])
    .map(notice => {
      const href = tedNoticeHref(notice);
      return href ? { href, label: alertDetailText(locale, "openNotice"), external: true } : null;
    })
    .filter((link): link is { href: string; label: string; external: true } => link !== null);
  useEffect(() => {
    if (failed || !signal || !visible) return;
    const next = tedAlertAdvance(previous.current, signal.count, signal.latest);
    previous.current = next.previous;
    if (next.play) void playTedAlertOnce(adminId, signal.latest);
  }, [adminId, signal, failed, visible]);
  useEffect(() => {
    function onOutside(event: PointerEvent) {
      if (details.current?.open && event.target instanceof Node && !details.current.contains(event.target)) details.current.open = false;
    }
    document.addEventListener("pointerdown", onOutside);
    return () => document.removeEventListener("pointerdown", onOutside);
  }, []);
  const close = (focus: boolean) => {
    if (!details.current) return;
    details.current.open = false;
    if (focus) details.current.querySelector("summary")?.focus();
  };
  return <div className="shrink-0 sm:relative">
    <span id={`${id}-status`} className="sr-only" role="status">{description}</span>
    <details name="semel-admin-header-popover" ref={details} onKeyDown={event => {
      if (event.key === "Escape" && details.current?.open) { event.preventDefault(); event.stopPropagation(); close(true); }
    }}>
      <summary aria-label={c.bell} aria-describedby={`${id}-status`} title={c.bell}
        className="relative grid h-10 w-10 cursor-pointer list-none place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
        <ShieldCheck size={18} aria-hidden />
        {count > 0 && <span aria-hidden className="absolute -end-1 -top-1 min-w-5 rounded-full bg-amber-700 px-1 text-center text-[0.63rem] font-semibold leading-5 text-white">{count > 99 ? "99+" : format(count)}</span>}
      </summary>
      <section aria-labelledby={id} className="absolute start-3 end-3 top-full z-30 mt-2 max-h-[min(70dvh,26rem)] space-y-3 overflow-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 shadow-xl [overflow-wrap:anywhere] sm:start-auto sm:end-[-6rem] sm:w-80 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id={id} className="font-semibold">{c.bell}</h2>
          <button type="button" aria-label={c.close} onClick={() => close(true)} className="grid h-10 w-10 shrink-0 place-items-center rounded hover:bg-slate-100 focus-visible:outline focus-visible:outline-2"><X size={16} aria-hidden /></button>
        </div>
        <p className="rounded-lg bg-slate-50 px-3 py-2">{description}</p>
        <AlertDetailPanel
          tone="amber"
          rows={[
            { key: "source", label: alertDetailText(locale, "source"), value: alertDetailText(locale, "sourceTed") },
            { key: "subject", label: alertDetailText(locale, "subject"), value: alertDetailText(locale, "subjectTed") },
            { key: "date", label: alertDetailText(locale, "date"), value: alertDate(signal?.latest, locale) ?? alertDetailText(locale, "noDate"), muted: !signal?.latest },
            { key: "status", label: alertDetailText(locale, "status"), value: failed ? alertDetailText(locale, "statusFailed") : !signal ? alertDetailText(locale, "statusPending") : count > 0 ? alertDetailText(locale, "statusUnread") : alertDetailText(locale, "statusRead") },
          ]}
          links={tedLinks}
          preview={count > 0 ? alertDetailText(locale, "previewTed", { count: format(count) }) : alertDetailText(locale, "previewTedEmpty")}
          lastSeen={alertLastSeen(locale, alertDate(clock, locale))}
        />
        <div className="flex flex-wrap gap-x-3 gap-y-2">
          <Link href="/admin/prospection-pieces-detachees" onClick={() => close(false)} className="font-semibold text-brand underline">{c.open}</Link>
          {!!count && !!signal && <button type="button" className="underline disabled:opacity-50" disabled={clearing} onClick={() => markSeen(signal.latest)}>{c.seen}</button>}
        </div>
        <div className="border-t border-slate-200 pt-2"><DefenseTedSoundControls adminId={adminId} /></div>
      </section>
    </details>
  </div>;
}

const readSeen = (key: string) => {
  try {
    const value = localStorage.getItem(key);
    if (value !== null && /^\d+$/.test(value) && Number.isSafeInteger(Number(value))) return Number(value);
  } catch { /* unavailable storage leaves alerts unread after reload */ }
  return 0;
};

export default function AdminDefenseTedAlerts({ adminId }: { adminId: string }) {
  const key = `semel.admin.defense-ted-alerts.${adminId}.seen`;
  const [seen, setSeen] = useState(() => readSeen(key));
  const result = trpc.defensePartsTed.alerts.useQuery({ after: seen }, {
    refetchInterval: 30_000, refetchIntervalInBackground: false,
    staleTime: 15_000, retry: false,
  });
  // Avis publics de la même veille : aucune donnée de contact, seulement des
  // avis TED publiés. La requête est facultative et silencieuse en cas d'échec.
  const publicNotices = trpc.defensePartsTed.opportunities.useQuery(undefined, {
    refetchInterval: 30_000, refetchIntervalInBackground: false,
    staleTime: 15_000, retry: false,
  });
  useEffect(() => {
    const onSync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setSeen(value => Math.max(readSeen(key), value));
    };
    window.addEventListener("storage", onSync);
    return () => window.removeEventListener("storage", onSync);
  }, [key]);
  const markSeen = (through: number) => {
    if (!Number.isSafeInteger(through) || through <= 0) return;
    const save = () => {
      const next = Math.max(through, readSeen(key));
      try { localStorage.setItem(key, String(next)); } catch { /* local tab still acknowledges */ }
      setSeen(value => Math.max(value, next));
    };
    if (supportsTedAutoSound()) void navigator.locks.request(key, save).catch(save);
    else save();
  };
  return <DefenseTedAlertBell adminId={adminId} signal={result.data}
    notices={Array.isArray(publicNotices.data) ? publicNotices.data : undefined}
    failed={result.isError || result.fetchStatus === "paused"} markSeen={markSeen} />;
}
