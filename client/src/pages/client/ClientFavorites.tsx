import { MagnifiedPhoto } from "@/components/MagnifiedPhoto";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { Link } from "wouter";
import { AccountShell } from "./ClientDashboard";
import { cn } from "@/lib/utils";

/**
 * `/hesabim/favoriler` — références mises de côté.
 *
 * La page vit dans la coquille du compte client comme les autres écrans de
 * l'espace client : même navigation, même largeur, même retour.
 */
export default function ClientFavorites() {
  const { t, locale } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.products.favorites.useQuery();
  const toggle = trpc.products.toggleFavorite.useMutation({
    onSuccess: () => {
      void utils.products.favorites.invalidate();
      void utils.products.favoriteIds.invalidate();
    },
  });

  const rows = list.data ?? [];

  return (
    <AccountShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">{t("fav.title")}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("fav.hint")}</p>
        </div>
        {list.isSuccess && rows.length > 0 && (
          <span className="font-mono text-[0.6875rem] text-muted-foreground">
            {rows.length} {t("adm.results")}
          </span>
        )}
      </div>

      {list.isLoading && <Spinner label={t("acc.loading")} />}

      {list.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void list.refetch()} className="btn btn--ghost btn--sm text-ink">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {list.isSuccess && rows.length === 0 && (
        <EmptyState
          title={t("fav.empty")}
          hint={t("fav.emptyHint")}
          action={
            <Link href="/urunler" className="btn btn--primary btn--sm">
              {t("nav.products")} <span className="arw">→</span>
            </Link>
          }
        />
      )}

      {rows.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((p) => (
            <div
              key={p.id}
              className={cn(
                "flex flex-col border border-hairline bg-white transition-colors",
                toggle.isPending && toggle.variables?.productId === p.id && "opacity-60",
              )}
            >
              <div className="flex h-32 items-center justify-center border-b border-hairline bg-paper-2 p-2">
                {p.imageKey ? (
                  <MagnifiedPhoto src={p.imageKey} alt={pickLocalized(p, "name", locale)} className="h-full w-full cursor-zoom-in object-contain" loading="lazy" />
                ) : (
                  <span className="font-mono text-[0.5625rem] uppercase text-muted-foreground">—</span>
                )}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-brand" dir="ltr">
                  {p.code}
                </p>
                <p className="mt-1 line-clamp-2 font-display text-base font-semibold text-ink">
                  {pickLocalized(p, "name", locale)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{p.platform}</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                  <Link
                    href={`/urun/${p.code}`}
                    className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-brand hover:underline"
                  >
                    {t("acc.detail")} →
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggle.mutate({ productId: p.id, on: false })}
                    disabled={toggle.isPending}
                    className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-destructive disabled:opacity-40"
                  >
                    {t("fav.remove")}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AccountShell>
  );
}
