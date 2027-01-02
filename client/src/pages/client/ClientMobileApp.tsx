import { Installation } from "@/components/AndroidDownloads";
import { useEffect, useState } from "react";
import { ArrowDownToLine, CheckCircle2, CircleAlert, Smartphone } from "lucide-react";
import { AccountShell } from "./ClientDashboard";
import { useI18n } from "@/i18n/I18nProvider";
import { iosStoreKind, resolveMobileStoreLinks } from "@shared/public-settings";
import { mobileIosCopy } from "@/components/mobile-ios-copy";
import { cn } from "@/lib/utils";

import { apkStatus, type Availability } from "./apk-status";

const access = {
  fr: { login: "Reconnectez-vous pour télécharger l’application.", denied: "Ce compte n’a pas accès au téléchargement. Vérifiez votre compte ou contactez SEMEL." },
  tr: { login: "Uygulamayı indirmek için yeniden oturum açın.", denied: "Bu hesapla indirme yapılamıyor. Hesabınızı kontrol edin veya SEMEL ile iletişime geçin." },
  en: { login: "Sign in again to download the app.", denied: "This account cannot download the app. Check your account or contact SEMEL." },
  ar: { login: "سجّل الدخول مجددًا لتنزيل التطبيق.", denied: "لا يملك هذا الحساب إذن التنزيل. تحقق من حسابك أو تواصل مع SEMEL." },
  ru: { login: "Войдите снова, чтобы скачать приложение.", denied: "Этому аккаунту загрузка недоступна. Проверьте аккаунт или свяжитесь с SEMEL." },
  uk: { login: "Увійдіть знову, щоб завантажити застосунок.", denied: "Завантаження недоступне для цього облікового запису. Перевірте його або зверніться до SEMEL." },
};
const APK_URL = "/api/mobile/client/latest.apk";

function formatSize(bytes: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: "unit", unit: "megabyte", maximumFractionDigits: 1 }).format(bytes / 1_000_000);
}

export default function ClientMobileApp() {
  const { t, locale, settings } = useI18n();
  const stores = resolveMobileStoreLinks(settings);
  const ios = mobileIosCopy(locale);
  const [availability, setAvailability] = useState<Availability>({ state: "checking" });
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setAvailability({ state: "checking" });
    const timeout = window.setTimeout(() => {
      controller.abort();
      setAvailability({ state: "error" });
    }, 15000);
    fetch(APK_URL, { method: "HEAD", credentials: "same-origin", cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        setAvailability(apkStatus(response));
      })
      .catch(() => { if (!controller.signal.aborted) setAvailability({ state: "error" }); })
      .finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  return (
    <AccountShell>
      <section className="relative isolate overflow-hidden rounded-3xl border border-[#254a78]/15 bg-[#101b33] bg-[radial-gradient(ellipse_at_top_right,#164b5c,transparent_62%)] text-white shadow-xl shadow-[#101b33]/10">
        <div className="pointer-events-none absolute -end-20 -top-28 -z-10 h-80 w-80 rounded-full bg-teal-400/10 blur-3xl" />
        <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center lg:p-12">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-white/70">
              <Smartphone className="h-3.5 w-3.5 text-teal-200" aria-hidden="true" /> Android · Semel Savunma
            </span>
            <h2 className="mt-5 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{t("acc.mobileTitle")}</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-white/80 sm:text-base">{t("acc.mobileBody")}</p>
            <div className={cn("mt-6 flex items-start gap-2.5 text-sm", availability.state === "ready" ? "text-emerald-200" : availability.state === "missing" ? "text-amber-200" : "text-white/80")} aria-live="polite">
              {availability.state === "ready" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : availability.state !== "checking" ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <span className="mt-0.5 h-4 w-4 shrink-0 motion-safe:animate-spin rounded-full border-2 border-white/20 border-t-white/75" aria-hidden="true" />}
              <span>{({
                ...access[locale],
                ready: t("acc.mobileReady"), missing: t("acc.mobileMissing"),
                error: t("adm.error"), checking: t("acc.mobileChecking"),
              })[availability.state]}</span>
            </div>
            {availability.state === "ready" && availability.size > 0 && <p className="mt-2 ps-7 font-mono text-[0.65rem] text-white/75">{t("acc.mobileSize")}: {formatSize(availability.size, locale)}</p>}
            {!stores.appStoreUrl && <p className="mt-4 text-xs text-white/75">{t("acc.mobileAndroid")}</p>}
          </div>
          <div className="flex flex-col gap-3 min-w-0 lg:max-w-72 lg:items-stretch">
            {availability.state === "ready" ? <a href={APK_URL} download="semel-client.apk"
              className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-[#79e2d0] px-5 py-3 text-center text-sm font-semibold text-[#101b33] shadow-lg shadow-black/15 transition motion-safe:hover:-translate-y-0.5 hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-offset-4">
              <ArrowDownToLine className="h-4 w-4" aria-hidden="true" /> {t("acc.mobileDownload")}
            </a> : availability.state !== "checking" && <button type="button" onClick={() => retry(n => n + 1)}
              className="min-h-12 rounded-lg border border-white/50 px-5 text-sm font-semibold hover:bg-white/10">{t("adm.retry")}</button>}
            {stores.playStoreUrl && <a href={stores.playStoreUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/[0.06] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-4">
              {t("acc.mobilePlayStore")}
            </a>}
            {stores.appStoreUrl ? <a href={stores.appStoreUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/[0.06] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-4">
              {iosStoreKind(stores.appStoreUrl) === "testFlight" ? ios.testFlight : ios.appStore}
            </a> : <p className="rounded-xl border border-dashed border-white/25 px-5 py-3 text-center text-xs text-white/75">{ios.unavailable}</p>}
          </div>
        </div>
        <div className="px-6 pb-6 sm:px-9 lg:px-12"><Installation /></div>
        <div className="h-1 w-full bg-gradient-to-r from-teal-300 via-teal-500 to-sky-500" aria-hidden="true" />
      </section>
    </AccountShell>
  );
}
