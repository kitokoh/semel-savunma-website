import { InitialQuotePdf } from "@/components/InitialQuotePdf";
import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, localeTagOf, pickLocalized } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { AccountShell } from "./ClientDashboard";
import { ProductQuickView } from "@/components/ProductQuickView";
import { ProductVisual } from "@/components/ProductVisual";

/**
 * Dossiers commerciaux du client : demandes de prix, offres, proformas et
 * commandes réunis dans une seule liste lisible. Chaque ligne montre la
 * référence, l'image, la quantité, le statut et les documents utiles.
 * Lecture seule : aucune règle de prix ni aucun modèle de données n'est modifié.
 */

type KindFilter = "all" | "request" | "offer" | "order";

type ProductLite = {
  code: string;
  stockCode?: string | null;
  nsn?: string | null;
  imageKey?: string | null;
  category?: string | null;
} & Record<string, unknown>;

type OrderDoc = { id: string; title?: string | null; fileName?: string | null; url?: string | null };
type OrderRow = {
  id: string;
  reference: string;
  status: string;
  createdAt: string | Date;
  items: { id: string; productCode: string; productName: string; quantity: number }[];
  documents?: OrderDoc[];
};

type QuoteRow = {
  initialProforma?: string | null;
  id: string;
  reference: string;
  createdAt: string | Date;
  status: string;
  productCode?: string | null;
  quantity?: number | string | null;
  items?: { productCode: string; name?: string | null; quantity: number | string | null }[];
  quotationUnitPrice?: string | null;
  quotationCurrency?: string | null;
  quotationValidUntil?: string | null;
  quotationSentAt?: string | Date | null;
  expired?: boolean;
};

type CustomerOrderDoc = {
  id: string;
  kind: string;
  number: string;
  amount?: string | number | null;
  currency?: string | null;
  validUntil?: string | null;
  acceptedAt?: string | Date | null;
  signedAt?: string | Date | null;
  hasPdf?: boolean;
};
type CustomerOrderRow = {
  id: string;
  reference: string;
  status: string;
  currency: string;
  createdAt: string | Date;
  items: { productCode: string; productName: string; quantity: number; unitPrice: string }[];
  documents?: CustomerOrderDoc[];
};

type CommercialDossierRow = {
  id: string;
  reference: string;
  status: string;
  currency: string;
  createdAt: string | Date;
  lines: { id: string; productCode: string; productName: string; quantity: number }[];
  offers?: {
    id: string; revision: number; number: string; status: string; currency: string;
    total?: string | number | null; validUntil?: string | null;
    acceptedAt?: string | Date | null; declinedAt?: string | Date | null;
    lines?: { productCode: string; unitPrice: string }[];
  }[];
  order?: { id: string; reference: string; status: string } | null;
};

type Line = {
  code: string;
  name: string;
  /** Noms des six langues + NSN : sert uniquement à la recherche. */
  aliases?: string[];
  quantity: number | string;
  imageKey?: string | null;
  category?: string | null;
  unitPrice?: string | null;
  currency?: string | null;
};

type DocChip = { key: string; quoteId?: string; label: string; detail?: string; href?: string; downloadId?: string; fileName?: string };
type FilterItem = { key: KindFilter; labelKey: "cli.dossierAll" | "cli.dossierRequests" | "cli.dossierOffers" | "cli.dossierOrders" };

type Dossier = {
  key: string;
  reference: string;
  createdAt: string | Date;
  status: string;
  kind: Exclude<KindFilter, "all">;
  kindKey: "cli.kindRequest" | "cli.kindOffer" | "cli.kindProforma" | "cli.kindOrder";
  href?: string;
  lines: Line[];
  docs: DocChip[];
  orderOfferHref?: string;
  reviewOffer?: boolean;
  /** Révision active du dossier commercial (la dernière publiée). */
  activeRevision?: number;
  detailHref?: string;
};

const FILTERS: FilterItem[] = [
  { key: "all", labelKey: "cli.dossierAll" },
  { key: "request", labelKey: "cli.dossierRequests" },
  { key: "offer", labelKey: "cli.dossierOffers" },
  { key: "order", labelKey: "cli.dossierOrders" },
];

/**
 * Révision active d'un dossier dans la liste : la dernière publiée, jamais un
 * brouillon. Un dossier qui porte une commande garde l'offre acceptée.
 */
function activeOffer<T extends { revision: number; status: string }>(offers: T[] | undefined, hasOrder: boolean): T | undefined {
  const published = (offers ?? []).filter((offer) => offer.status !== "draft");
  if (!published.length) return undefined;
  const ordered = [...published].sort((a, b) => b.revision - a.revision);
  if (hasOrder) {
    const accepted = ordered.find((offer) => offer.status === "accepted");
    if (accepted) return accepted;
  }
  return ordered[0];
}

function cleanDetail(parts: Array<string | null | undefined>): string | undefined {
  const text = parts.filter((part): part is string => Boolean(part && part.trim())).join(" · ");
  return text || undefined;
}

function downloadBase64(base64: string, name: string) {
  if (typeof document === "undefined") return;
  const raw = base64.includes(",") ? base64.split(",")[1] ?? "" : base64;
  if (!raw) return;
  const bytes = Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ClientDossiers() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [filter, setFilter] = useState<KindFilter>(() => {
    if (typeof window === "undefined") return "all";
    const value = new URLSearchParams(window.location.search).get("type");
    return FILTERS.some((item) => item.key === value) ? value as KindFilter : "all";
  });
  const contextQuery = filter === "all" ? "" : `?type=${encodeURIComponent(filter)}`;
  function chooseFilter(next: KindFilter) {
    setFilter(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next === "all") url.searchParams.delete("type");
    else url.searchParams.set("type", next);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }
  const [query, setQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("q") ?? "";
  });
  const [productCode, setProductCode] = useState<string | null>(null);
  const orders = trpc.orders.mine.useQuery();
  const requests = trpc.quotes.mineByEmail.useQuery(
    { email: user?.email ?? "" },
    { enabled: Boolean(user?.email), refetchInterval: 30000 },
  );
  const customerOrders = trpc.customerOrders.mine.useQuery();
  const commercialDossiers = trpc.commercialFlow.mine.useQuery();

  const listOf = <T,>(data: unknown): T[] => (Array.isArray(data) ? data as T[] : []);
  const orderRows = listOf<OrderRow>(orders.data);
  const quoteRows = listOf<QuoteRow>(requests.data);
  const customerRows = listOf<CustomerOrderRow>(customerOrders.data);
  const commercialRows = listOf<CommercialDossierRow>(commercialDossiers.data);

  const codes = [
    ...new Set([
      ...orderRows.flatMap((order) => order.items.map((item) => item.productCode)),
      ...quoteRows.flatMap((quote) => (quote.items ?? []).map((item) => item.productCode)),
      ...customerRows.flatMap((row) => row.items.map((item) => item.productCode)),
      ...commercialRows.flatMap((row) => row.lines.map((item) => item.productCode)),
    ].filter((code): code is string => Boolean(code))),
  ].slice(0, 60);
  const products = trpc.products.byCodes.useQuery(
    { codes },
    { enabled: codes.length > 0, staleTime: 5 * 60_000 },
  );
  const productsByCode = new Map<string, ProductLite>();
  for (const product of (products.data ?? []) as unknown as ProductLite[]) {
    for (const key of [product.code, product.stockCode, product.nsn]) {
      if (typeof key === "string" && key.trim()) productsByCode.set(key.toLowerCase(), product);
    }
  }
  const findProduct = (code: string) => productsByCode.get(code.toLowerCase());
  /** Tous les noms connus de la fiche (6 langues) + le NSN : la recherche
   *  doit trouver un produit dans la langue du visiteur, pas seulement en turc. */
  const searchAliases = (code: string) => {
    const product = findProduct(code);
    if (!product) return [] as string[];
    const names = ["Tr", "Fr", "En", "Ar", "Ru", "Uk"]
      .map((suffix) => (product as Record<string, unknown>)[`name${suffix}`])
      .filter((value): value is string => typeof value === "string" && value.trim() !== "");
    const nsn = typeof product.nsn === "string" && product.nsn.trim() ? [product.nsn] : [];
    return [...names, ...nsn];
  };
  const productName = (code: string, fallback: string | null | undefined) => {
    const product = findProduct(code);
    const localized = product ? pickLocalized(product, "name", locale) : "";
    return localized || fallback || code;
  };

  const dossiers: Dossier[] = [];

  for (const order of orderRows) {
    dossiers.push({
      key: `order:${order.id}`,
      reference: order.reference,
      createdAt: order.createdAt,
      status: order.status,
      kind: "order",
      kindKey: "cli.kindOrder",
      href: `/hesabim/siparisler/${order.id}`,
      lines: order.items.map((item) => {
        const product = findProduct(item.productCode);
        return {
          code: item.productCode,
          name: productName(item.productCode, item.productName),
          aliases: searchAliases(item.productCode),
          quantity: item.quantity,
          imageKey: product?.imageKey,
          category: product?.category,
        };
      }),
      docs: (order.documents ?? [])
        .filter((doc) => Boolean(doc.url))
        .map((doc) => ({
          key: doc.id,
          label: doc.title || doc.fileName || t("cli.documents"),
          href: doc.url ?? undefined,
        })),
    });
  }

  for (const quote of quoteRows) {
    const items = quote.items?.length
      ? quote.items
      : quote.productCode
        ? [{ productCode: quote.productCode, name: null, quantity: quote.quantity ?? 0, aliases: searchAliases(quote.productCode) }]
        : [];
    const hasOffer = quote.quotationUnitPrice != null;
    const docs: DocChip[] = [];
    if (quote.initialProforma) {
      docs.push({key: quote.id + "-r1", label: t("cli.kindProforma"), quoteId: quote.id});
    }
    if (hasOffer) {
      docs.push({
        key: `${quote.id}-offer`,
        label: t("cli.kindOffer"),
        detail: cleanDetail([
          `${quote.quotationUnitPrice} ${quote.quotationCurrency ?? ""}`.trim(),
          quote.quotationValidUntil ? `${t("cli.until")} ${quote.quotationValidUntil}` : null,
          quote.expired ? t("cli.expired") : null,
        ]),
      });
    }
    dossiers.push({
      key: `request:${quote.id}`,
      reference: quote.reference,
      createdAt: quote.createdAt,
      status: quote.status,
      kind: hasOffer ? "offer" : "request",
      kindKey: hasOffer ? "cli.kindOffer" : "cli.kindRequest",
      href: "/hesabim/talepler",
      orderOfferHref: hasOffer && !quote.expired && quote.productCode ? `/hesabim/yeni-siparis?offer=${quote.id}` : undefined,
      lines: items.map((item) => {
        const product = findProduct(item.productCode);
        return {
          code: item.productCode,
          name: productName(item.productCode, item.name),
          aliases: searchAliases(item.productCode),
          quantity: item.quantity ?? 0,
          imageKey: product?.imageKey,
          category: product?.category,
        };
      }),
      docs,
    });
  }

  for (const row of customerRows) {
    const isProforma = ["proforma_sent", "proforma_signed", "invoiced"].includes(row.status);
    const docs: DocChip[] = (row.documents ?? []).map((doc) => {
      const states: string[] = [];
      if (doc.acceptedAt) states.push(t("cli.offerAccepted"));
      if (doc.signedAt) states.push(t("cli.proformaSigned"));
      const label =
        doc.kind === "proforma"
          ? t("cli.kindProforma")
          : doc.kind === "invoice"
            ? t("cli.kindInvoice")
            : t("cli.kindOffer");
      return {
        key: doc.id,
        label,
        detail: cleanDetail([
          doc.number,
          doc.amount != null ? `${doc.amount} ${doc.currency ?? row.currency}` : null,
          doc.validUntil ? `${t("cli.until")} ${doc.validUntil}` : null,
          states.length ? states.join(" / ") : null,
        ]),
        downloadId: doc.hasPdf ? doc.id : undefined,
        fileName: `${doc.number || "document"}.pdf`,
      };
    });
    dossiers.push({
      key: `customer:${row.id}`,
      reference: row.reference,
      createdAt: row.createdAt,
      status: row.status,
      kind: row.status === "invoiced" ? "order" : "offer",
      kindKey: isProforma ? "cli.kindProforma" : "cli.kindOffer",
      lines: row.items.map((item) => {
        const product = findProduct(item.productCode);
        return {
          code: item.productCode,
          name: productName(item.productCode, item.productName),
          aliases: searchAliases(item.productCode),
          quantity: item.quantity,
          imageKey: product?.imageKey,
          category: product?.category,
          unitPrice: item.unitPrice,
          currency: row.currency,
        };
      }),
      docs,
    });
  }

  for (const row of commercialRows) {
    const latestOffer = activeOffer(row.offers, Boolean(row.order));
    const docs: DocChip[] = (row.offers ?? []).map((offer) => ({
      key: offer.id,
      label: `${t("cli.kindOffer")} R${offer.revision}`,
      detail: cleanDetail([
        offer.number,
        offer.total != null ? `${offer.total} ${offer.currency ?? row.currency}` : null,
        offer.validUntil ? `${t("cli.until")} ${offer.validUntil}` : null,
        offer.acceptedAt ? t("cli.offerAccepted") : offer.declinedAt ? t("cf.offerDeclined") : null,
      ]),
    }));
    dossiers.push({
      key: `commercial:${row.id}`,
      reference: row.reference,
      createdAt: row.createdAt,
      status: row.order?.status ?? latestOffer?.status ?? row.status,
      kind: row.order ? "order" : latestOffer ? "offer" : "request",
      kindKey: row.order ? "cli.kindOrder" : latestOffer ? "cli.kindOffer" : "cli.kindRequest",
      reviewOffer: !row.order && row.status !== "revision_requested" && latestOffer?.status === "published",
      activeRevision: latestOffer?.revision,
      detailHref: `/hesabim/dossiers/${row.id}${contextQuery}`,
      lines: row.lines.map((line) => {
        const product = findProduct(line.productCode);
        return {
          code: line.productCode,
          name: productName(line.productCode, line.productName),
          aliases: searchAliases(line.productCode),
          quantity: line.quantity,
          imageKey: product?.imageKey,
          category: product?.category,
          unitPrice: latestOffer?.lines?.find((l) => l.productCode === line.productCode)?.unitPrice ?? null,
          currency: row.currency,
        };
      }),
      docs,
    });
  }

  dossiers.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const counts: Record<KindFilter, number> = {
    all: dossiers.length,
    request: dossiers.filter((d) => d.kind === "request").length,
    offer: dossiers.filter((d) => d.kind === "offer").length,
    order: dossiers.filter((d) => d.kind === "order").length,
  };
  const normalizedQuery = query.trim().toLowerCase();
  const visible = dossiers.filter((d) => {
    if (filter !== "all" && d.kind !== filter) return false;
    if (!normalizedQuery) return true;
    // NSN de la fiche produit, référence et nom : les trois se cherchent, dans
    // toutes les langues où le nom est renseigné (un client ukrainien cherche
    // « фільтр », pas « filtre »).
    const hay = [
      d.reference,
      ...d.lines.flatMap((l) => [l.code, l.name, ...(l.aliases ?? [])]),
    ].join(" ").toLowerCase();
    return hay.includes(normalizedQuery);
  });

  const isLoading = orders.isLoading || requests.isLoading || customerOrders.isLoading || commercialDossiers.isLoading;
  const isError = orders.isError || requests.isError || customerOrders.isError || commercialDossiers.isError;

  async function downloadDoc(doc: DocChip) {
    if (!doc.downloadId) return;
    try {
      const res = await utils.customerOrders.myDocumentPdf.fetch({ documentId: doc.downloadId });
      if (res?.pdf) downloadBase64(res.pdf, doc.fileName ?? "document.pdf");
    } catch {
      /* Le bouton reste utilisable après un échec réseau. */
    }
  }

  return (
    <AccountShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{t("acc.title")}</p>
          <h2 className="font-display text-xl font-semibold text-ink">{t("acc.dossiers")}</h2>
        </div>
        <Link href="/hesabim/yeni-siparis?quote=1" className="btn btn--primary btn--sm">
          {t("nav.quote")} <span className="arw">→</span>
        </Link>
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("acc.dossiers")}>
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              onClick={() => chooseFilter(item.key)}
              className={`btn btn--sm ${filter === item.key ? "btn--primary" : "btn--ghost text-ink"}`}
            >
              {t(item.labelKey)} · {counts[item.key]}
            </button>
          ))}
        </div>
        <label className="block text-xs text-muted-foreground sm:min-w-64">
          <span className="sr-only">{t("adm.search")}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("adm.search")}
            aria-label={t("adm.search")}
            className="input w-full"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
      </div>

      {isLoading && (
        <div role="status" aria-busy="true">
          <Spinner label={t("acc.loading")} />
        </div>
      )}

      {isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>{t("adm.error")}</span>
          <button
            type="button"
            onClick={() => {
              void orders.refetch();
              void requests.refetch();
              void customerOrders.refetch();
              void commercialDossiers.refetch();
            }}
            className="btn btn--ghost btn--sm text-ink"
          >
            {t("adm.retry")}
          </button>
        </div>
      )}

      {!isLoading && !isError && dossiers.length === 0 && (
        <EmptyState
          title={t("cli.dossierEmpty")}
          hint={t("acc.noOrdersHint")}
          action={
            <Link href="/urunler" className="btn btn--primary btn--sm">
              {t("acc.browse")} <span className="arw">→</span>
            </Link>
          }
        />
      )}

      {!isLoading && !isError && dossiers.length > 0 && visible.length === 0 && (
        <EmptyState
          title={t("adm.noResults")}
          hint={t("adm.search")}
        />
      )}

      {visible.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-2">
          {visible.map((dossier) => {
            const totalQty = dossier.lines.reduce((n, line) => n + (Number(line.quantity) || 0), 0);
            return (
              <article key={dossier.key} className="overflow-hidden rounded-xl border border-hairline bg-white shadow-sm">
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline bg-paper-2 px-4 py-4 sm:px-5">
                  <div className="min-w-0">
                    <p className="eyebrow">{t(dossier.kindKey)}</p>
                    <h3 className="mt-1 font-mono text-sm font-semibold text-ink" dir="ltr">{dossier.reference}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <time dateTime={Number.isFinite(new Date(dossier.createdAt).getTime()) ? new Date(dossier.createdAt).toISOString() : undefined}>
                        {new Date(dossier.createdAt).toLocaleDateString(localeTagOf(locale), { dateStyle: "medium" })}
                      </time>
                      {" · "}{dossier.lines.length} {t("acc.items")} · {totalQty} {t("acc.qty")}
                      {dossier.activeRevision != null && (
                        <> · {t("cf.activeRevision")} <span dir="ltr" className="font-mono">R{dossier.activeRevision}</span></>
                      )}
                    </p>
                  </div>
                  <StatusPill status={dossier.status} />
                </header>

                {dossier.lines.length > 0 && (
                  <ul className="divide-y divide-hairline" aria-label={t("nav.products")}>
                    {dossier.lines.map((line, index) => (
                      <li key={`${line.code}:${index}`} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-hairline bg-paper-2">
                          <ProductVisual
                            src={line.imageKey ?? undefined}
                            alt={line.name}
                            category={line.category ?? "mecanique"}
                            code={line.code}
                            photoPendingLabel={t("cat.photoPending")}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setProductCode(line.code)}
                          aria-haspopup="dialog"
                          className="group min-w-0 flex-1 rounded-md text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        >
                          <span className="block line-clamp-2 text-sm font-medium leading-snug text-ink group-hover:text-brand">{line.name}</span>
                          <span className="mt-1 block truncate font-mono text-[0.625rem] text-muted-foreground" dir="ltr">{line.code}</span>
                        </button>
                        <div className="shrink-0 text-end">
                          <span className="block rounded-md bg-paper-2 px-2.5 py-1 font-mono text-xs font-semibold text-ink">× {line.quantity}</span>
                          {line.unitPrice && (
                            <span className="mt-1 block font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                              {line.unitPrice} {line.currency}
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-4 py-3 sm:px-5">
                  <div className="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-2 sm:basis-auto">
                    <span className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-muted-foreground">{t("cli.documents")}</span>
                    {dossier.docs.length === 0 && <span className="text-xs text-muted-foreground">{t("cli.noDocuments")}</span>}
                    {dossier.docs.map((doc) =>
                      doc.href ? (
                        <a
                          key={doc.key}
                          href={doc.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="break-all rounded-md border border-hairline px-2 py-1 text-xs text-brand hover:border-brand"
                        >
                          {doc.label}{doc.detail ? ` · ${doc.detail}` : ""} <span aria-hidden="true">↗</span>
                        </a>
                      ) : doc.quoteId ? (
                        <InitialQuotePdf key={doc.key} quoteId={doc.quoteId} />
                      ) : doc.downloadId ? (
                        <button
                          key={doc.key}
                          type="button"
                          onClick={() => void downloadDoc(doc)}
                          className="break-all rounded-md border border-hairline px-2 py-1 text-xs text-brand hover:border-brand"
                        >
                          {doc.label}{doc.detail ? ` · ${doc.detail}` : ""} · {t("cli.downloadPdf")}
                        </button>
                      ) : (
                        <span key={doc.key} className="break-all rounded-md border border-hairline px-2 py-1 text-xs text-ink">
                          {doc.label}{doc.detail ? ` · ${doc.detail}` : ""}
                        </span>
                      ),
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {dossier.orderOfferHref && (
                      <Link href={dossier.orderOfferHref} className="btn btn--primary btn--sm">
                        {t("cli.orderOffer")} <span className="arw">→</span>
                      </Link>
                    )}
                    {dossier.detailHref && (
                      <Link href={dossier.detailHref} className={dossier.reviewOffer ? "btn btn--primary btn--sm" : "btn btn--ghost btn--sm text-ink"}>
                        {t("acc.detail")} <span className="arw">→</span>
                      </Link>
                    )}
                    {dossier.href && (
                      <Link href={dossier.href} className="btn btn--ghost btn--sm text-ink">
                        {t("acc.detail")} <span className="arw">→</span>
                      </Link>
                    )}
                  </div>
                </footer>
              </article>
            );
          })}
        </div>
      )}

      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AccountShell>
  );
}
