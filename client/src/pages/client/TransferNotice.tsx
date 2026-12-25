import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, localeTagOf } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";

/**
 * `/hesabim/havale-bildirim` — formulaire « Havale Bildirim Formu » du site
 * d'origine. Le client connecté rattache son virement à une de ses commandes ;
 * l'administration retrouve la notification dans /admin/messages.
 */
export default function TransferNotice() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const orders = trpc.orders.mine.useQuery();

  const rows = orders.data ?? [];
  const [orderId, setOrderId] = useState("");
  const [payerName, setPayerName] = useState(user?.name ?? "");
  const [amount, setAmount] = useState("");
  const [bank, setBank] = useState("");
  const [transferDate, setTransferDate] = useState("");
  const [note, setNote] = useState("");
  const [doneReference, setDoneReference] = useState<string | null>(null);

  const submit = trpc.orders.transferNotice.useMutation({
    onSuccess: (row) => {
      setDoneReference(row.orderReference);
      setAmount("");
      setBank("");
      setTransferDate("");
      setNote("");
    },
  });

  const selectedOrder = orderId || rows[0]?.id || "";

  return (
    <AccountShell>
      <div className="max-w-3xl">
        <p className="eyebrow mb-2">{t("trf.eyebrow")}</p>
        <h2 className="font-display text-2xl font-semibold text-ink">{t("trf.title")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("trf.lead")}</p>

        {orders.isLoading && <Spinner label={t("acc.loading")} />}

        {orders.isSuccess && rows.length === 0 && (
          <div className="mt-6">
            <EmptyState
              title={t("trf.empty")}
              hint={t("trf.helpBody")}
              action={
                <Link href="/hesabim/yeni-siparis?quote=1" className="btn btn--primary btn--sm">
                  {t("detail.requestQuote")} <span className="arw">→</span>
                </Link>
              }
            />
          </div>
        )}

        {rows.length > 0 && (
          <form
            className="mt-6 grid gap-4 border border-hairline bg-white p-6 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit.mutate({
                orderId: selectedOrder,
                payerName,
                amount,
                bank: bank || null,
                transferDate: transferDate || null,
                note: note || null,
              });
            }}
          >
            <label className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-muted-foreground sm:col-span-2">
              {t("trf.order")}
              <select
                value={selectedOrder}
                onChange={(e) => setOrderId(e.target.value)}
                className="input mt-1"
                required
              >
                {rows.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.reference} · {new Date(o.createdAt).toLocaleDateString(localeTagOf(locale), { dateStyle: "medium" })}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {t("trf.payer")}
              <input
                required
                minLength={2}
                maxLength={160}
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                className="input mt-1"
              />
            </label>

            <label className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {t("trf.amount")}
              <input
                required
                maxLength={60}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="TRY / EUR / USD"
                className="input mt-1"
                dir="ltr"
              />
            </label>

            <label className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {t("trf.bank")}
              <input
                maxLength={120}
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                className="input mt-1"
              />
            </label>

            <label className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {t("trf.date")}
              <input
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                className="input mt-1"
                dir="ltr"
              />
            </label>

            <label className="text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-muted-foreground sm:col-span-2">
              {t("trf.note")}
              <textarea
                rows={3}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="input mt-1"
              />
            </label>

            <div className="sm:col-span-2">
              <button type="submit" className="btn btn--primary" disabled={submit.isPending}>
                {t("trf.submit")} <span className="arw">→</span>
              </button>
              <p className="mt-3 text-[0.6875rem] leading-snug text-muted-foreground" role="status">
                {submit.isError
                  ? submit.error.message
                  : doneReference
                    ? `${t("trf.ok")} ${doneReference}`
                    : t("trf.helpBody")}
              </p>
            </div>
          </form>
        )}
      </div>
    </AccountShell>
  );
}
