import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { Link } from "wouter";

export default function ClientFavorites() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.products.favorites.useQuery();
  const toggle = trpc.products.toggleFavorite.useMutation({
    onSuccess: () => {
      utils.products.favorites.invalidate();
      utils.products.favoriteIds.invalidate();
    },
  });

  if (list.isLoading) return <Spinner label={t("adm.loading")} />;
  const rows = list.data ?? [];

  return (
    <div className="wrap py-10">
      <h1 className="display text-ink">{t("fav.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("fav.hint")}</p>

      {rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={t("fav.empty")} hint={t("fav.emptyHint")} action={<Link href="/urunler" className="btn btn--primary">{t("nav.products")}</Link>} />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((p) => (
            <div key={p.id} className="border border-hairline bg-white p-4">
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-brand">{p.code}</p>
              <p className="mt-1 font-display text-base font-semibold text-ink">
                {p.nameTr || p.nameFr || p.nameEn || p.code}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{p.platform}</p>
              <div className="mt-3 flex items-center justify-between">
                <Link href={`/urun/${p.code}`} className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-brand hover:underline">
                  {t("acc.detail")} →
                </Link>
                <button
                  type="button"
                  onClick={() => toggle.mutate({ productId: p.id, on: false })}
                  className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground hover:text-destructive"
                >
                  {t("fav.remove")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
