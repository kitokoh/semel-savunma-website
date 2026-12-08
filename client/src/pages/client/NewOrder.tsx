import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { Spinner } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";
import { clearBasket, getBasket, removeFromBasket, setQuantity, type BasketLine } from "@/lib/basket";

export default function NewOrder() {
  const { t, locale } = useI18n();
  const [, navigate] = useLocation();
  void navigate;
  const products = trpc.products.list.useQuery();
  const create = trpc.orders.create.useMutation();
  const utils = trpc.useUtils();

  const [lines, setLines] = useState<BasketLine[]>([]);
  const [term, setTerm] = useState("");
  const [note, setNote] = useState("");
  const [created, setCreated] = useState<{ id: string; reference: string } | null>(null);

  useEffect(() => {
    setLines(getBasket());
    const sync = () => setLines(getBasket());
    window.addEventListener("semel:basket", sync);
    return () => window.removeEventListener("semel:basket", sync);
  }, []);

  const byId = useMemo(() => new Map((products.data ?? []).map((p) => [p.id, p])), [products.data]);

  const available = useMemo(() => {
    const rows = products.data ?? [];
    const q = term.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((p) =>
      [p.code, p.nsn, p.platform, p.nameFr, p.nameTr, p.nameAr].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [products.data, term]);

  const selected = lines.filter((l) => byId.has(l.productId));

  function add(productId: string) {
    const next = [...lines];
    const found = next.find((l) => l.productId === productId);
    if (found) found.quantity += 1;
    else next.push({ productId, quantity: 1 });
    setLines(next);
    window.localStorage.setItem("semel.basket", JSON.stringify(next));
    window.dispatchEvent(new Event("semel:basket"));
  }

  function submit() {
    if (selected.length === 0) return;
    create.mutate(
      { items: selected.map((l) => ({ productId: l.productId, quantity: l.quantity })), customerNote: note.trim() || null },
      {
        onSuccess: (order) => {
          clearBasket();
          setLines([]);
          setCreated({ id: order.id, reference: order.reference });
          utils.orders.mine.invalidate();
        },
      },
    );
  }

  if (created) {
    return (
      <AccountShell>
        <div className="border border-brand/40 bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border border-brand text-brand">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m5 13 4 4L19 7" />
            </svg>
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink">{t("acc.orderCreated")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{t("acc.orderCreatedBody")}</p>
          <p className="mx-auto mt-3 max-w-md border-s-2 border-brand bg-paper-2 px-3 py-2 text-start text-[0.6875rem] leading-relaxed text-ink">
            {t("acc.noPayment")}
          </p>
          <p className="mt-4 font-mono text-sm font-medium text-brand" dir="ltr">
            {created.reference}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={`/hesabim/siparisler/${created.id}`} className="btn btn--primary btn--sm">
              {t("acc.seeOrder")} <span className="arw">→</span>
            </Link>
            <Link href="/hesabim/siparisler" className="btn btn--ghost btn--sm text-ink">
              {t("acc.orders")}
            </Link>
          </div>
        </div>
      </AccountShell>
    );
  }

  return (
    <AccountShell>
      <div className="mb-5">
        <h2 className="font-display text-xl font-semibold text-ink">{t("acc.newOrderTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("acc.newOrderSub")}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* picker */}
        <div className="border border-hairline bg-white">
          <div className="border-b border-hairline p-4">
            <label htmlFor="pick" className="mb-1.5 block font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
              {t("acc.pick")}
            </label>
            <input
              id="pick"
              type="search"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder={t("acc.searchPh")}
              className="input"
              autoComplete="off"
            />
          </div>

          {products.isLoading && <div className="p-4"><Spinner label={t("acc.loading")} /></div>}

          {products.isError && (
            <div className="m-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              <span>{t("adm.error")}</span>
              <button type="button" onClick={() => void products.refetch()} className="btn btn--ghost btn--sm text-ink">
                {t("adm.retry")}
              </button>
            </div>
          )}

          <ul className="max-h-[28rem] divide-y divide-hairline overflow-y-auto">
            {available.map((p) => {
              const inBasket = lines.some((l) => l.productId === p.id);
              return (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{pickLocalized(p, "name", locale)}</p>
                    <p className="font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                      {p.code} · {p.platform}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => add(p.id)}
                    className={inBasket ? "btn btn--dark btn--sm" : "btn btn--ghost btn--sm text-ink"}
                  >
                    {inBasket ? t("acc.added") : t("acc.add")}
                  </button>
                </li>
              );
            })}
            {products.isSuccess && available.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-muted-foreground">{t("cat.empty")}</li>
            )}
          </ul>
        </div>

        {/* basket */}
        <div className="space-y-4">
          <div className="border border-hairline bg-white">
            <h3 className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">
              <span>{t("acc.basket")}</span>
              {selected.length > 0 && (
                <span className="text-muted-foreground">
                  {selected.length} {t("adm.results")} ·{" "}
                  {selected.reduce((n, l) => n + l.quantity, 0)} {t("acc.qty")}
                </span>
              )}
            </h3>

            {selected.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium text-ink">{t("acc.basketEmpty")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("acc.basketEmptyHint")}</p>
              </div>
            ) : (
              <ul className="divide-y divide-hairline">
                {selected.map((l) => {
                  const p = byId.get(l.productId)!;
                  return (
                    <li key={l.productId} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">{pickLocalized(p, "name", locale)}</p>
                          <p className="font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                            {p.code}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            removeFromBasket(l.productId);
                            setLines(getBasket());
                          }}
                          aria-label={t("acc.remove")}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          ×
                        </button>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <label className="font-mono text-[0.625rem] uppercase text-muted-foreground" htmlFor={`q-${l.productId}`}>
                          {t("acc.qty")}
                        </label>
                        <input
                          id={`q-${l.productId}`}
                          type="number"
                          min={1}
                          max={9999}
                          value={l.quantity}
                          onChange={(e) => {
                            setQuantity(l.productId, Number(e.target.value));
                            setLines(getBasket());
                          }}
                          className="input w-20 py-1 text-sm"
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border border-hairline bg-white p-4">
            <label htmlFor="note" className="mb-1.5 block font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
              {t("acc.noteLabel")}
            </label>
            <textarea
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("acc.notePh")}
              className="textarea min-h-[5rem]"
            />

            {create.isError && (
              <p className="mt-3 border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {create.error.message || t("acc.orderError")}
              </p>
            )}

            <button
              type="button"
              onClick={submit}
              disabled={selected.length === 0 || create.isPending}
              className="btn btn--primary mt-3 w-full"
            >
              {create.isPending ? t("acc.submitting") : t("acc.submitOrder")} <span className="arw">→</span>
            </button>

            <p className="mt-3 border-s-2 border-brand bg-paper-2 px-3 py-2 text-[0.6875rem] leading-relaxed text-ink">
              {t("acc.noPayment")}
            </p>
          </div>
        </div>
      </div>
    </AccountShell>
  );
}
