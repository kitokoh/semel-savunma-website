import { useRef, useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { Brand } from "@/components/SiteHeader";

import { useI18n } from "@/i18n/I18nProvider";

const recovery = {
  fr: ["Impossible de vérifier le document. Vérifiez votre connexion et réessayez.", "Réessayer", "La décision n’a pas pu être confirmée. Vérifiez la dernière version reçue."],
  en: ["Could not verify this document. Check your connection and try again.", "Try again", "Decision not confirmed. Check the latest version you received."],
  tr: ["Belge doğrulanamadı. Bağlantınızı kontrol edip tekrar deneyin.", "Tekrar dene", "Karar onaylanamadı. Size gönderilen son sürümü kontrol edin."],
  ar: ["تعذر التحقق من المستند. تحقق من الاتصال وحاول مرة أخرى.", "إعادة المحاولة", "لم يتم تأكيد القرار. تحقق من أحدث نسخة وصلتك."],
  ru: ["Не удалось проверить документ. Проверьте соединение и повторите попытку.", "Повторить", "Решение не подтверждено. Проверьте последнюю полученную версию."],
  uk: ["Не вдалося перевірити документ. Перевірте з’єднання та повторіть спробу.", "Спробувати ще раз", "Рішення не підтверджено. Перевірте останню отриману версію."],
} as const;

type Copy = Record<keyof typeof recovery, Record<
  "title" | "intro" | "name" | "submit" | "sending" | "success" | "already" | "expired" |
  "invalid" | "total" | "valid" | "ref" | "qty" | "unit" | "subtotal", string>>;
type Props = { kind: "offer" | "proforma"; copy: Copy };

function lineTotal(unitPrice: string, quantity: number) {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(unitPrice.trim());
  const cents = match ? (BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0")) * BigInt(quantity) : 0n;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

export default function PublicTradeDecision(props: Props) {
  const { token = "" } = useParams<{ token: string }>();
  // A new link must never inherit a previous signature, error or late response.
  return <Decision key={token} token={token} {...props} />;
}

function Decision({ token, kind, copy }: Props & { token: string }) {
  const { locale: siteLocale } = useI18n();
  const valid = /^[a-f0-9]{64}$/.test(token);
  const info = trpc.customerOrders.byToken.useQuery({ token }, {
    enabled: valid, retry: false, gcTime: 0, refetchOnMount: "always",
  });
  const locale = (info.data?.order.locale || siteLocale) as keyof Copy;
  const c = copy[locale] ?? copy.en;
  const [network, retry, changed] = recovery[locale] ?? recovery.en;
  const [name, setName] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const accept = trpc.customerOrders.accept.useMutation({ retry: false });
  const sign = trpc.customerOrders.signProforma.useMutation({ retry: false });
  const action = kind === "offer" ? accept : sign;
  const denied = info.error?.data?.code === "NOT_FOUND" || info.error?.data?.code === "BAD_REQUEST";
  const canRetry = valid && info.isError && !denied;

  if (valid && info.isLoading) return <main className="mx-auto max-w-2xl p-8"><Brand /><p role="status" className="mt-6">…</p></main>;
  if (!valid || info.isError || !info.data || info.data.kind !== kind || info.isPlaceholderData) {
    return <main className="mx-auto max-w-2xl p-8"><Brand />
      <p role="alert" className="my-6">{canRetry ? network : c.invalid}</p>
      {canRetry && <button className="btn btn--primary" disabled={info.isFetching} onClick={() => void info.refetch()}>{retry}</button>}
    </main>;
  }

  const d = info.data;
  const decidedAt = kind === "offer" ? d.acceptedAt : d.signedAt;
  async function submit() {
    if (busy.current || action.isPending || done || decidedAt || info.isFetching || name.trim().length < 2) return;
    busy.current = true;
    setError(null);
    try {
      const result = await action.mutateAsync({ token, name: name.trim() });
      if (result.ok) setDone(true);
      else setError(changed);
    } catch {
      // The server may have committed the decision before the connection broke.
      // Refresh the same link first and never submit twice automatically.
      const check = await info.refetch();
      if (check.isSuccess && check.data.kind === kind && (kind === "offer" ? check.data.acceptedAt : check.data.signedAt)) {
        setDone(true);
      } else setError(network);
    } finally {
      busy.current = false;
    }
  }
  const total = d.order.items.reduce((s, l) => s + BigInt(lineTotal(l.unitPrice, l.quantity).replace(".", "")), 0n);
  const fallbackTotal = `${total / 100n}.${String(total % 100n).padStart(2, "0")}`;
  const already = Boolean(decidedAt) || done;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());
  const expired = Boolean(d.validUntil && d.validUntil < today);

  return (
    <main lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="mx-auto max-w-2xl px-4 py-8 text-paper sm:px-8">
      <Brand />
      <h1 className="mt-6 font-display text-2xl">{c.title}</h1>
      <p className="mt-2 text-sm text-paper/70">{c.intro}</p>
      <p className="mt-4 font-mono text-xs text-paper/50" dir="ltr">{d.number} · {d.order.reference}</p>
      <div className="mt-4 overflow-x-auto"><table className="w-full border-collapse text-sm">
        <thead><tr className="text-start text-xs text-paper/50"><th className="p-2 text-start">{c.ref}</th><th className="p-2 text-start">{c.qty}</th><th className="p-2 text-start">{c.unit}</th><th className="p-2 text-start">{c.subtotal}</th></tr></thead>
        <tbody>
          {d.order.items.map((l, i) => (
            <tr key={i} className="border-t border-paper/10">
              <td className="p-2"><span className="font-mono text-xs" dir="ltr">{l.productCode}</span> · {l.productName}</td>
              <td className="p-2">{l.quantity}</td>
              <td className="p-2">{l.unitPrice} {d.order.currency}</td>
              <td className="p-2">{lineTotal(l.unitPrice, l.quantity)} {d.order.currency}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <p className="mt-3 text-end text-lg font-semibold">{c.total} : {d.amount ?? fallbackTotal} {d.currency ?? d.order.currency}</p>
      {d.validUntil && <p className="text-end text-xs text-paper/50">{c.valid} {d.validUntil}</p>}

      {already ? (
        <p className="mt-6 border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{decidedAt ? c.already : c.success}</p>
      ) : expired ? (
        <p className="mt-6 border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">{c.expired}</p>
      ) : (
        <form className="mt-6 grid gap-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <label className="text-xs text-paper/60">{c.name}
            <input required minLength={2} maxLength={160} disabled={action.isPending} value={name} onChange={(e) => setName(e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
          </label>
          <button type="submit" disabled={action.isPending || info.isFetching || name.trim().length < 2} className="btn btn--primary">{action.isPending ? c.sending : c.submit}</button>
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        </form>
      )}
    </main>
  );
}
