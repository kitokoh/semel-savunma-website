import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import { cn } from "@/lib/utils";

/**
 * Parité avec le site fournisseur kkairis.com.
 *
 * Compare ce que kkairis publie à notre catalogue (`products.kkairisComparer`,
 * lecture seule) puis propose, pour chaque produit absent, la fiche pré-remplie
 * (`products.kkairisBrouillon`) et son ajout au catalogue (`products.create`).
 * Aucune écriture n'a lieu sans le clic « Ajouter ».
 */
export default function AdminKkairis() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const [limite, setLimite] = useState(0);
  const [selection, setSelection] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [ajoutes, setAjoutes] = useState<string[]>([]);

  const comparaison = trpc.products.kkairisComparer.useQuery(
    { limite },
    { retry: false, staleTime: 0, gcTime: 0 },
  );
  const brouillon = trpc.products.kkairisBrouillon.useQuery(
    { url: selection ?? "" },
    { enabled: Boolean(selection), retry: false },
  );
  const create = trpc.products.create.useMutation({
    onSuccess: (row) => {
      setMsg({ ok: true, text: t("adm.kkairisAdded").replace("{code}", row?.code ?? "") });
      setAjoutes((a) => [...a, selection ?? ""]);
      setSelection(null);
      void utils.products.kkairisComparer.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message }),
  });

  const r = comparaison.data;
  const b = brouillon.data?.brouillon;

  async function ajouter() {
    if (!b) return;
    setMsg(null);
    await create.mutateAsync({
      code: b.code,
      nsn: b.nsn,
      partNumber: b.partNumber,
      stockCode: b.stockCode,
      category: b.category as "mecanique",
      platform: b.platform,
      categorySlugs: b.categorySlugs,
      nameTr: b.nameTr,
      nameFr: b.nameFr,
      nameEn: b.nameEn,
      nameAr: b.nameAr,
    });
  }

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("adm.kkairisTitle")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/50">{t("adm.kkairisSub")}</p>
        </div>
        <div className="flex items-end gap-2">
          <label className="field mb-0">
            <span className="text-paper/50">{t("adm.kkairisLimit")}</span>
            <input
              type="number"
              min={0}
              max={5000}
              value={limite}
              onChange={(e) => setLimite(Math.max(0, Number(e.target.value) || 0))}
              className="input w-28 border-paper/25 bg-ink/50 text-paper"
            />
          </label>
          <button
            type="button"
            onClick={() => void comparaison.refetch()}
            disabled={comparaison.isFetching}
            className="btn btn--primary btn--sm"
          >
            {comparaison.isFetching ? t("adm.kkairisRunning") : t("adm.kkairisCompare")}
          </button>
        </div>
      </div>

      {msg && (
        <p
          className={cn(
            "mb-4 border px-3 py-2 text-sm",
            msg.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-destructive/40 bg-destructive/10 text-red-200",
          )}
        >
          {msg.text}
        </p>
      )}

      {comparaison.isFetching && <Spinner label={t("adm.kkairisRunning")} />}
      {comparaison.isError && (
        <p className="mb-4 border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-red-200">
          {comparaison.error.message}
        </p>
      )}
      {!comparaison.isFetching && !r && !comparaison.isError && (
        <EmptyState title={t("adm.kkairisTitle")} hint={t("adm.kkairisSub")} />
      )}

      {r && (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-4">
            {[
              { label: t("adm.kkairisTotal"), value: r.total },
              { label: t("adm.kkairisPresent"), value: r.presents },
              { label: t("adm.kkairisAbsent"), value: r.absents.length },
              { label: t("adm.kkairisIgnored"), value: r.ignorees },
            ].map((c) => (
              <div key={c.label} className="border border-paper/15 bg-steel px-3 py-2">
                <p className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">{c.label}</p>
                <p className="font-display text-2xl font-semibold text-paper">{c.value}</p>
              </div>
            ))}
          </div>

          {r.absents.length === 0 ? (
            <EmptyState title={t("adm.kkairisNone")} hint={t("adm.kkairisNoneHint")} />
          ) : (
            <div className="overflow-x-auto border border-paper/15 bg-steel">
              <table className="dtable text-paper">
                <thead>
                  <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                    <th>{t("adm.kkairisNsn")}</th>
                    <th>{t("adm.name")}</th>
                    <th>{t("adm.kkairisPartNumber")}</th>
                    <th>{t("adm.kkairisPlatform")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
                  {r.absents.map((p) => (
                    <tr key={p.url}>
                      <td className="whitespace-nowrap font-mono text-[0.75rem] text-brand" dir="ltr">
                        {p.nsn ?? "—"}
                      </td>
                      <td className="max-w-[24rem]">
                        <p className="truncate text-sm text-paper/85">{p.name}</p>
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[0.625rem] text-paper/45 underline"
                          dir="ltr"
                        >
                          kkairis.com
                        </a>
                      </td>
                      <td className="whitespace-nowrap font-mono text-[0.75rem] text-paper/70" dir="ltr">
                        {p.partNumber ?? "—"}
                      </td>
                      <td className="max-w-[16rem] truncate text-[0.75rem] text-paper/70">
                        {p.categories.join(" · ") || "—"}
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setMsg(null);
                            setSelection(p.url);
                          }}
                          className="btn btn--ghost btn--sm text-paper"
                        >
                          {t("adm.kkairisDraft")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {ajoutes.length > 0 && (
            <p className="mt-3 font-mono text-[0.75rem] text-paper/45">
              {t("adm.kkairisAddedCount")}: {ajoutes.length}
            </p>
          )}
        </>
      )}

      {selection && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4">
          <div className="mt-8 w-full max-w-2xl border border-paper/15 bg-steel p-5 text-paper shadow-xl">
            <h3 className="mb-4 font-display text-lg font-semibold">{t("adm.kkairisDraftTitle")}</h3>
            {brouillon.isFetching && <Spinner label={t("adm.loading")} />}
            {brouillon.isError && (
              <p role="alert" className="text-sm text-red-200">
                {brouillon.error.message}
              </p>
            )}
            {b && (
              <div className="space-y-3 text-sm">
                <p className="font-mono text-[0.75rem] text-paper/50" dir="ltr">
                  {selection}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    ["code", t("adm.kkairisCode"), b.code],
                    ["nsn", t("adm.kkairisNsn"), b.nsn ?? "—"],
                    ["partNumber", t("adm.kkairisPartNumber"), b.partNumber ?? "—"],
                    ["platform", t("adm.kkairisPlatform"), b.platform],
                    ["categorySlugs", t("adm.categories"), b.categorySlugs.join(", ")],
                  ].map(([k, label, value]) => (
                    <div key={k} className="field mb-0">
                      <span className="text-paper/50">{label}</span>
                      <span className="font-mono text-[0.75rem] text-paper/85" dir="ltr">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      ["nameTr", b.nameTr],
                      ["nameFr", b.nameFr],
                      ["nameEn", b.nameEn],
                      ["nameAr", b.nameAr],
                    ] as const
                  ).map(([k, value]) => (
                    <div key={k} className="field mb-0">
                      <span className="text-paper/50">{k}</span>
                      <span className="text-paper/85">{value}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-paper/45">{t("adm.kkairisDraftHint")}</p>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2 border-t border-paper/15 pt-4">
              <button
                type="button"
                onClick={() => setSelection(null)}
                disabled={create.isPending}
                className="btn btn--ghost btn--sm text-paper"
              >
                {t("adm.cancel")}
              </button>
              <button
                type="button"
                onClick={() => void ajouter()}
                disabled={!b || create.isPending}
                className="btn btn--primary btn--sm"
              >
                {create.isPending ? t("adm.saving") : t("adm.kkairisAdd")}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
