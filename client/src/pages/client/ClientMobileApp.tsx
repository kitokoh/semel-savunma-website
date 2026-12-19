import { useEffect, useState } from "react";
import { ArrowDownToLine, CheckCircle2, CircleAlert, Smartphone } from "lucide-react";
import { AccountShell } from "./ClientDashboard";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";

type Availability = { state: "checking" } | { state: "ready"; size: number } | { state: "missing" };
const APK_URL = "/api/mobile/client/latest.apk";

function formatSize(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function ClientMobileApp() {
  const { t } = useI18n();
  const [availability, setAvailability] = useState<Availability>({ state: "checking" });

  useEffect(() => {
    const controller = new AbortController();
    fetch(APK_URL, { method: "HEAD", credentials: "same-origin", cache: "no-store", signal: controller.signal })
      .then((response) => setAvailability(response.ok
        ? { state: "ready", size: Number(response.headers.get("Content-Length") ?? 0) }
        : { state: "missing" }))
      .catch(() => { if (!controller.signal.aborted) setAvailability({ state: "missing" }); });
    return () => controller.abort();
  }, []);

  return (
    <AccountShell>
      <section className="relative isolate overflow-hidden border border-[#254a78]/15 bg-[#101b33] text-white shadow-xl shadow-[#101b33]/10">
        <div className="pointer-events-none absolute -end-20 -top-28 -z-10 h-80 w-80 rounded-full bg-[#2f84c7]/20 blur-3xl" />
        <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center lg:p-12">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-white/70">
              <Smartphone className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" /> Android · Semel Savunma
            </span>
            <h2 className="mt-5 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{t("acc.mobileTitle")}</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-white/65 sm:text-base">{t("acc.mobileBody")}</p>
            <div className={cn("mt-6 flex items-start gap-2.5 text-sm", availability.state === "ready" ? "text-emerald-200" : availability.state === "missing" ? "text-amber-200" : "text-white/55")} aria-live="polite">
              {availability.state === "ready" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : availability.state === "missing" ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : <span className="mt-0.5 h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/20 border-t-white/75" aria-hidden="true" />}
              <span>{availability.state === "ready" ? t("acc.mobileReady") : availability.state === "missing" ? t("acc.mobileMissing") : t("acc.mobileChecking")}</span>
            </div>
            {availability.state === "ready" && availability.size > 0 && <p className="mt-2 ps-7 font-mono text-[0.65rem] text-white/40">{t("acc.mobileSize")}: {formatSize(availability.size)}</p>}
            <p className="mt-4 text-xs text-white/40">{t("acc.mobileAndroid")}</p>
          </div>
          <div className="flex flex-col gap-3 lg:min-w-56 lg:items-end">
            <a href={APK_URL} download="semel-client.apk" aria-disabled={availability.state !== "ready"}
              className={cn("inline-flex min-h-12 items-center justify-center gap-2.5 rounded-lg px-5 text-sm font-semibold transition", availability.state === "ready" ? "bg-white text-[#101b33] shadow-lg shadow-black/15 hover:-translate-y-0.5 hover:bg-sky-50" : "pointer-events-none bg-white/10 text-white/40")}
              onClick={(event) => { if (availability.state !== "ready") event.preventDefault(); }}>
              <ArrowDownToLine className="h-4 w-4" aria-hidden="true" /> {t("acc.mobileDownload")}
            </a>
          </div>
        </div>
        <div className="h-1 w-full bg-gradient-to-r from-violet-500 via-blue-500 to-sky-400" aria-hidden="true" />
      </section>
    </AccountShell>
  );
}
