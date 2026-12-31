import { useEffect, useId, useRef, useState } from "react";
import { Bell, Check, RefreshCw } from "lucide-react";
import { useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { ProductQuickView } from "@/components/ProductQuickView";

const copy = {
  fr: { title: "Notifications", empty: "Aucune notification pour le moment.", retry: "Réessayer", unread: "non lues", unreadOne: "non lue", read: "Marquer comme lue", loading: "Chargement des notifications", error: "Impossible de charger les notifications.", readError: "Impossible de marquer cette notification comme lue.", dossier: "Dossier", openDossier: "Ouvrir le dossier" },
  en: { title: "Notifications", empty: "No notifications yet.", retry: "Retry", unread: "unread", unreadOne: "unread", read: "Mark as read", loading: "Loading notifications", error: "Notifications could not be loaded.", readError: "This notification could not be marked as read.", dossier: "Dossier", openDossier: "Open dossier" },
  tr: { title: "Bildirimler", empty: "Henüz bildirim yok.", retry: "Yeniden dene", unread: "okunmamış", unreadOne: "okunmamış", read: "Okundu olarak işaretle", loading: "Bildirimler yükleniyor", error: "Bildirimler yüklenemedi.", readError: "Bu bildirim okundu olarak işaretlenemedi.", dossier: "Dosya", openDossier: "Dosyayı aç" },
  ar: { title: "الإشعارات", empty: "لا توجد إشعارات حاليًا.", retry: "إعادة المحاولة", unread: "غير مقروءة", unreadOne: "غير مقروءة", read: "وضع علامة مقروء", loading: "جارٍ تحميل الإشعارات", error: "تعذر تحميل الإشعارات.", readError: "تعذر وضع علامة مقروء على هذا الإشعار.", dossier: "الملف", openDossier: "فتح الملف" },
  ru: { title: "Уведомления", empty: "Уведомлений пока нет.", retry: "Повторить", unread: "непрочитанных", unreadOne: "непрочитанное", read: "Отметить как прочитанное", loading: "Загрузка уведомлений", error: "Не удалось загрузить уведомления.", readError: "Не удалось отметить уведомление прочитанным.", dossier: "Дело", openDossier: "Открыть дело" },
  uk: { title: "Сповіщення", empty: "Поки що сповіщень немає.", retry: "Повторити", unread: "непрочитаних", unreadOne: "непрочитане", read: "Позначити як прочитане", loading: "Завантаження сповіщень", error: "Не вдалося завантажити сповіщення.", readError: "Не вдалося позначити сповіщення прочитаним.", dossier: "Справа", openDossier: "Відкрити справу" },
} as const;

/** Forme d'une ligne de la boîte de réception (`clientPush.inbox`). */
type InboxRow = {
  id: string;
  title: string;
  body: string;
  createdAt: Date | string;
  openedAt: Date | string | null;
  productCode: string | null;
  dossierId: string | null;
  dossierReference: string | null;
};

/** Accord du libellé « non lue(s) » : singulier pour 1, pluriel au-delà. */
function unreadLabel(count: number, labels: { unread: string; unreadOne: string }) {
  return count === 1 ? labels.unreadOne : labels.unread;
}

function stamp(value: Date | string | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function ClientNotificationBell() {
  const { locale } = useI18n();
  const panelId = useId();
  const labels = copy[locale as keyof typeof copy] ?? copy.en;
  const utils = trpc.useUtils();
  const [, navigate] = useLocation();
  const details = useRef<HTMLDetailsElement>(null);
  const inbox = trpc.clientPush.inbox.useQuery(undefined, { refetchInterval: 30000, retry: 1 });
  const acknowledge = trpc.clientPush.acknowledge.useMutation({
    onSuccess: async () => { await utils.clientPush.inbox.invalidate(); },
  });
  const [productCode, setProductCode] = useState<string | null>(null);
  // Dernière notification dont la lecture a échoué : affichée sous la liste,
  // avec un bouton pour réessayer (aucune modification optimiste, l'écran ne
  // doit jamais prétendre qu'un marquage a réussi alors qu'il a échoué).
  const [readFailure, setReadFailure] = useState<{ id: string; title: string } | null>(null);
  const rows = inbox.data ?? [];
  const unread = rows.filter(row => !row.openedAt).length;

  // Échap referme le panneau et rend le focus à la cloche (convention ARIA).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || !details.current?.open) return;
      details.current.removeAttribute("open");
      details.current.querySelector<HTMLElement>("summary")?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  function close() {
    details.current?.removeAttribute("open");
  }

  function markRead(row: InboxRow) {
    if (row.openedAt) return;
    setReadFailure(null);
    acknowledge.mutate(
      { id: row.id, event: "read" },
      { onError: () => setReadFailure({ id: row.id, title: row.title }) },
    );
  }

  function open(row: InboxRow) {
    markRead(row);
    if (row.dossierId) {
      close();
      navigate(`/hesabim/dossiers/${encodeURIComponent(row.dossierId)}`);
      return;
    }
    if (row.productCode) {
      close();
      setProductCode(row.productCode);
    }
  }

  return (
    <>
      <details ref={details} className="group">
        <summary
          aria-label={`${labels.title}${unread ? ` · ${unread} ${unreadLabel(unread, labels)}` : ""}`}
          aria-haspopup="true"
          aria-controls={panelId}
          title={labels.title}
          className="relative grid h-10 w-10 cursor-pointer list-none place-items-center rounded-lg border border-hairline bg-white text-ink transition hover:border-brand hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unread > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
        </summary>
        <section id={panelId} dir={locale === "ar" ? "rtl" : undefined} className="absolute end-0 top-full z-40 mt-2 w-[min(23rem,calc(100vw-1.5rem))] max-w-full overflow-hidden rounded-xl border border-hairline bg-white text-ink shadow-xl">
          <header className="flex items-center justify-between border-b border-hairline px-4 py-3">
            <h2 className="font-display text-base font-semibold">{labels.title}</h2>
            <span className="text-xs text-muted-foreground">{unread} {unreadLabel(unread, labels)}</span>
          </header>
          {inbox.isLoading ? (
            <p role="status" className="px-4 py-6 text-center text-sm text-muted-foreground">{labels.loading}</p>
          ) : inbox.isError ? (
            <div role="alert" className="px-4 py-5 text-sm">
              <p>{labels.error}</p>
              <button type="button" onClick={() => void inbox.refetch()} className="mt-2 inline-flex items-center gap-2 text-brand hover:underline"><RefreshCw className="h-3.5 w-3.5" />{labels.retry}</button>
            </div>
          ) : rows.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">{labels.empty}</p>
          ) : (
            <ul className="max-h-[min(26rem,65vh)] overflow-y-auto">
              {rows.map(row => {
                const created = stamp(row.createdAt);
                return (
                  <li key={row.id} className="border-b border-hairline last:border-0">
                    <button type="button" onClick={() => open(row)} className="flex w-full items-start gap-3 px-4 py-3 text-start transition hover:bg-paper-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand">
                      <span className={`mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full ${row.openedAt ? "bg-paper-2 text-muted-foreground" : "bg-brand/10 text-brand"}`}>
                        {row.openedAt ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block text-sm font-semibold">{row.title}</strong>
                        <span className="mt-0.5 block text-sm leading-relaxed text-muted-foreground">{row.body}</span>
                        {row.dossierReference && (
                          <span className="mt-1.5 inline-flex flex-wrap items-center gap-1 text-xs text-brand">
                            <span className="font-mono" dir="ltr">{row.dossierReference}</span>
                            <span aria-hidden="true">·</span>
                            <span>{labels.openDossier}</span>
                          </span>
                        )}
                        {created && <time className="mt-1 block text-xs text-muted-foreground" dateTime={created.toISOString()}>{created.toLocaleString(locale)}</time>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {readFailure && (
            <div role="alert" className="flex items-start justify-between gap-3 border-t border-hairline px-4 py-3 text-xs">
              <p className="text-destructive">{labels.readError}</p>
              <button
                type="button"
                onClick={() => {
                  const row = rows.find(candidate => candidate.id === readFailure.id);
                  if (row) markRead(row);
                  else setReadFailure(null);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 text-brand hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />{labels.retry}
              </button>
            </div>
          )}
        </section>
      </details>
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </>
  );
}
