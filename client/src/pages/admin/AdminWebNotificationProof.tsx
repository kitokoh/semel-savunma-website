import { useEffect, useRef, useState } from "react";
import { createTRPCClient, httpSubscriptionLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../../../../server/routers";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { playMailboxSound, unlockMailboxSound } from "./mailbox-alerts-sound";

const copy = {
  fr: ["Test serveur → navigateur", "Lancer le test dans cet onglet", "Test fictif : aucun destinataire, courriel ou envoi externe.", "Test accepté par le serveur.", "Notification de test reçue dans cet onglet.", "Confirmation reçue par le serveur.", "Son déclenché par le navigateur.", "Son indisponible ou onglet masqué.", "Test non confirmé. Réessayez dans une minute."],
  en: ["Server → browser test", "Run the test in this tab", "Fictitious test: no recipients, email or external sends.", "The server accepted the test.", "Test notification received in this tab.", "The server received the confirmation.", "The browser triggered the sound.", "Sound unavailable or tab hidden.", "Test not confirmed. Try again in one minute."],
  tr: ["Sunucu → tarayıcı testi", "Bu sekmede testi başlat", "Deneme: alıcı, e-posta veya harici gönderim yok.", "Test sunucu tarafından kabul edildi.", "Test bildirimi bu sekmede alındı.", "Onay sunucuya ulaştı.", "Tarayıcı sesi başlattı.", "Ses kullanılamıyor veya sekme gizli.", "Test doğrulanamadı. Bir dakika sonra tekrar deneyin."],
  ar: ["اختبار من الخادم إلى المتصفح", "ابدأ الاختبار في علامة التبويب", "اختبار وهمي بلا مستلم أو بريد أو إرسال خارجي.", "قبِل الخادم الاختبار.", "وصل تنبيه الاختبار إلى علامة التبويب هذه.", "تلقى الخادم التأكيد.", "بدأ المتصفح تشغيل الصوت.", "الصوت غير متاح أو علامة التبويب مخفية.", "لم يتأكد الاختبار. أعد المحاولة بعد دقيقة."],
  ru: ["Проверка «сервер → браузер»", "Запустить проверку в этой вкладке", "Тест без получателей, почты и внешних отправок.", "Сервер принял тест.", "Тестовое уведомление получено в этой вкладке.", "Сервер получил подтверждение.", "Браузер запустил звук.", "Звук недоступен или вкладка скрыта.", "Тест не подтверждён. Повторите через минуту."],
  uk: ["Перевірка «сервер → браузер»", "Запустити перевірку в цій вкладці", "Тест без одержувачів, пошти та зовнішніх надсилань.", "Сервер прийняв тест.", "Тестове сповіщення отримано в цій вкладці.", "Сервер отримав підтвердження.", "Браузер запустив звук.", "Звук недоступний або вкладку приховано.", "Тест не підтверджено. Повторіть за хвилину."],
} satisfies Record<Locale, readonly [string, string, string, string, string, string, string, string, string]>;

type Stage = { accepted?: true; received?: true; acknowledged?: true; sound?: boolean; failed?: true };

// Use a dedicated SSE link only for this explicit test, without changing the
// application's ordinary tRPC client or opening a permanent subscription.
function readStream(tab: string, id: string, signal: AbortSignal): Promise<{ receipt: string }> {
  return new Promise((resolve, reject) => {
    const source = createTRPCClient<AppRouter>({
      links: [httpSubscriptionLink({ url: "/trpc", transformer: superjson })],
    });
    const controller = new AbortController();
    let settled = false;
    const fail = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error("WEB_NOTIFICATION_PROOF_STREAM"));
    };
    const cleanup = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", fail);
      controller.abort();
    };
    const timer = setTimeout(fail, 5_000);
    if (signal.aborted) { fail(); return; }
    signal.addEventListener("abort", fail, { once: true });
    try {
      source.communication.streamWebNotificationProof.subscribe({ tab, id }, {
        signal: controller.signal,
        onData(value) {
          if (settled) return;
          settled = true;
          cleanup();
          resolve({ receipt: value.receipt });
        },
        onError: fail,
        onComplete: fail,
        onConnectionStateChange(state) { if (state.error) fail(); },
      });
    } catch { fail(); }
  });
}

export default function AdminWebNotificationProof() {
  const { locale } = useI18n();
  const c = copy[locale];
  const client = trpc.useUtils().client.communication;
  const [stage, setStage] = useState<Stage>({});
  const [busy, setBusy] = useState(false);
  const mounted = useRef(false);
  const run = useRef(false);
  const inFlight = useRef<AbortController | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; inFlight.current?.abort(); };
  }, []);
  async function test() {
    if (run.current) return;
    run.current = true;
    setBusy(true);
    setStage({});
    try {
      // The unlock attempt must start during the user click, not after I/O.
      // Keep it independent: an audio permission prompt cannot delay receipt.
      let unlocked = false;
      void unlockMailboxSound().then(ready => { unlocked = ready; });
      const tab = window.crypto.randomUUID();
      const { id, streamEnabled } = await client.startWebNotificationProof.mutate({ tab });
      if (!mounted.current) return;
      setStage({ accepted: true });
      // The server emits the fixed proof over a one-shot authenticated SSE
      // connection. A missing, refused or interrupted stream is not receipt.
      let result: { receipt: string };
      if (streamEnabled) {
        const stream = new AbortController();
        inFlight.current = stream;
        result = await readStream(tab, id, stream.signal);
      } else {
        // Preserve the current neutral POST diagnostic by default, including
        // when this frontend is temporarily served against an older backend.
        const response = await client.readWebNotificationProof.mutate({ tab, id });
        if (!response.received) {
          if (mounted.current) setStage({ accepted: true, failed: true });
          return;
        }
        result = response;
      }
      if (!mounted.current) return;
      const sound = unlocked && playMailboxSound();
      setStage({ accepted: true, received: true, sound });
      const { acknowledged } = await client.acknowledgeWebNotificationProof.mutate({ tab, id, receipt: result.receipt });
      if (!mounted.current) return;
      setStage({ accepted: true, received: true, sound, ...(acknowledged ? { acknowledged: true } : { failed: true }) });
    } catch {
      if (mounted.current) setStage(previous => ({ ...previous, failed: true }));
    } finally {
      inFlight.current?.abort();
      inFlight.current = null;
      run.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return <fieldset className="mt-4 rounded-lg border border-paper/15 p-4" aria-busy={busy}>
    <legend className="px-1 text-sm font-semibold">{c[0]}</legend>
    <p className="mb-3 text-sm text-paper/75">{c[2]}</p>
    <button type="button" className="btn btn--sm btn--ghost disabled:opacity-50" disabled={busy}
      onClick={() => void test()}>{c[1]}</button>
    <div role="status" aria-live="polite" className="mt-2 space-y-1 text-sm">
      {stage.accepted && <p>{c[3]}</p>}
      {stage.received && <p>{c[4]}</p>}
      {stage.acknowledged && <p>{c[5]}</p>}
      {stage.sound !== undefined && <p>{stage.sound ? c[6] : c[7]}</p>}
      {stage.failed && <p>{c[8]}</p>}
    </div>
  </fieldset>;
}
