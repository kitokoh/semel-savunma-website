import { useRef, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";

/** This archive is a read-only first quote, never an order or acceptance action. */
export function InitialQuotePdf({ quoteId }: { quoteId: string }) {
  const { t } = useI18n();
  const api = trpc.useUtils().client;
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const button = useRef<HTMLButtonElement>(null);
  async function download() {
    if (state === "loading") return;
    setState("loading");
    try {
      const { pdf, number } = await api.quotes.initialProforma.query({ quoteId });
      if (!button.current) return;
      const bytes = Uint8Array.from(atob(pdf), ch => ch.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = number + ".pdf";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setState("idle");
    } catch {
      setState("error");
    }
  }
  return <button type="button" ref={button} onClick={download}
    disabled={state === "loading"} aria-busy={state === "loading"}
    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-brand/30 bg-brand/5 px-3 py-2 text-start text-xs font-semibold text-brand hover:bg-brand/10 disabled:opacity-60">
    <bdi>{t("cli.kindProforma")} · R1</bdi>
    <span aria-live="polite">{state === "loading" ? t("acc.loading") : state === "error" ? t("adm.retry") : t("cli.downloadPdf")}</span>
  </button>;
}
