import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { SigningImages } from "@/components/SigningImages";
import { companyFields, documentCopy, requestCopy, tradeDocTypes, docTypeCopy, perTypeCopy, perTypeAutoCopy, type Signer, type TradeProfile } from "@shared/documentCopy";

export function DocumentSettings() {
  const { locale, t } = useI18n();
  const l = documentCopy(locale);
  const permissions = trpc.admin.privileges.useQuery();
  const company = trpc.commercialFlow.tradeCompany.useQuery(undefined, {
    enabled: !!permissions.data?.superAdmin,
  });
  const own = trpc.commercialFlow.mySigner.useQuery(undefined, { gcTime: 0, staleTime: 0 });
  const utils = trpc.useUtils();
  const [local, setLocal] = useState<Signer>();
  const [trade, setTrade] = useState<TradeProfile>();
  const [busy, setBusy] = useState(false);
  const me = local ?? own.data;
  const firm = trade ?? company.data;
  const save = trpc.commercialFlow.saveMySigner.useMutation({
    onSuccess: () => {
      void utils.commercialFlow.signingDefaults.invalidate();
      void own.refetch();
      setLocal(undefined);
    },
  });
  const saveTrade = trpc.commercialFlow.saveTradeCompany.useMutation({
    onSuccess: () => {
      void company.refetch();
      setTrade(undefined);
    },
  });
  const labels = {
    ...l,
    email: "E-mail",
    ncage: "NCAGE",
    iban: "IBAN",
    swift: "SWIFT / BIC",
    incoterm: "Incoterm",
  };
  const input = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950";
  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-slate-900">
      <h3 className="font-display text-lg font-semibold">{l.title}</h3>
      {own.isError && <p role="alert">{t("adm.error")}</p>}
      {me && (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(me);
          }}
        >
          <h4 className="font-semibold">{l.mine}</h4>
          <p className="text-sm text-slate-600">{l.privacy}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["name", "position"] as const).map((k) => (
              <label className="grid gap-1 text-xs" key={k}>
                {l[k]}
                <input
                  className={input}
                  maxLength={k === "name" ? 90 : 80}
                  value={me[k]}
                  onChange={(e) => setLocal({ ...me, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <SigningImages
            value={{ signature: me.signature, stamp: me.stamp }}
            onChange={(v) => setLocal((prev) => ({ ...(prev ?? me), ...v }))}
            onBusy={setBusy}
          />
          <p className="text-sm font-semibold">{l.automatic}</p>
          <div className="flex flex-wrap gap-4">
            {(["signature", "stamp", "request"] as const).map((k) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={me.defaults[k]}
                  onChange={(e) => setLocal({ ...me, defaults: { ...me.defaults, [k]: e.target.checked } })}
                />
                {k === "request" ? requestCopy[locale] : l[k]}
              </label>
            ))}
          </div>
          <p className="text-sm font-semibold">{perTypeCopy[locale]}</p>
          <div className="grid gap-2">
            {tradeDocTypes.map((type) => {
              const override = me.byType?.[type];
              const effective = override ?? me.defaults;
              return (
                <div key={type} className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <span className="min-w-44 text-sm font-medium">{docTypeCopy[type][locale]}</span>
                  {(["signature", "stamp", "request"] as const).map((k) => (
                    <label key={k} className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={effective[k]}
                        onChange={(e) => setLocal({ ...me, byType: { ...me.byType, [type]: { ...effective, [k]: e.target.checked } } })}
                      />
                      {k === "request" ? requestCopy[locale] : l[k]}
                    </label>
                  ))}
                  {override && (
                    <button
                      type="button"
                      className="text-xs text-slate-500 underline"
                      onClick={() => {
                        const next = { ...me.byType };
                        delete next[type];
                        setLocal({ ...me, byType: next });
                      }}
                    >
                      {perTypeAutoCopy[locale]}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <button className="btn btn--primary btn--sm" disabled={busy || save.isPending}>
              {l.save}
            </button>
            <span role="status">{save.isError ? t("adm.error") : save.isSuccess && !local ? l.saved : ""}</span>
          </div>
        </form>
      )}
      {company.isError && <p role="alert">{t("adm.error")}</p>}
      {permissions.data?.superAdmin && firm && (
        <details className="mt-5 border-t border-slate-300 pt-4">
          <summary className="cursor-pointer font-semibold">Semel Savunma · {l.title}</summary>
          <form
            className="mt-4 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              saveTrade.mutate(firm);
            }}
          >
            <div className="sm:col-span-2">
              <SigningImages logo value={{stamp:firm.logo}} onChange={v=>setTrade(prev=>({...prev??firm,logo:v.stamp}))} onBusy={setBusy}/>
            </div>
            {companyFields.map((k) => (
              <label key={k} className="grid gap-1 text-xs">
                {labels[k]}
                {k === "notes" ? (
                  <textarea
                    className={input}
                    value={firm[k]}
                    maxLength={750}
                    onChange={(e) => setTrade({ ...firm, [k]: e.target.value })}
                  />
                ) : (
                  <input
                    className={input}
                    required={["country", "legalName", "address", "email"].includes(k)}
                    type={k === "email" ? "email" : "text"}
                    value={firm[k]}
                    onChange={(e) => setTrade({ ...firm, [k]: e.target.value })}
                  />
                )}
              </label>
            ))}
            <div className="flex items-center gap-3">
              <button disabled={busy||saveTrade.isPending} className="btn btn--primary btn--sm">
                {l.save}
              </button>
              <span role="status">
                {saveTrade.isError ? t("adm.error") : saveTrade.isSuccess && !trade ? l.saved : ""}
              </span>
            </div>
          </form>
        </details>
      )}
    </section>
  );
}
