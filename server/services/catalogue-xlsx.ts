import type { SeoIssue } from "../../shared/catalogue-audit";
import { seoIssueLabel } from "../../shared/catalogue-audit";
import { buildTableXlsx } from "./xlsx";

/** Export interne des tarifs (#186) : jamais destiné au public. */
export type PriceListRow = {
  code: string;
  nsn?: string | null;
  name: string;
  minOrderQty?: number | null;
  /** Quantité minimale propre à la ligne de prix (#186) ; prime sur le minimum produit. */
  minQty?: number | null;
  amount: string;
  currency: string;
  sampleAmount?: string | null;
  publicVisible: boolean;
  validFrom: string;
  validUntil?: string | null;
  note?: string | null;
};

function numericOrText(value: string): number | string {
  return /^\d{1,12}(?:\.\d{1,2})?$/.test(value.trim()) ? Number(value) : value;
}

export const INTERNAL_PRICE_LIST_WARNING = "DOCUMENT INTERNE — Tarifs fournisseurs confidentiels — Ne pas diffuser";

export function buildPriceListXlsx(rows: readonly PriceListRow[]): Buffer {
  return buildTableXlsx({
    sheetName: "Tarifs internes",
    title: INTERNAL_PRICE_LIST_WARNING,
    headers: [
      "Référence",
      "NSN",
      "Désignation",
      "Qté min.",
      "Devise",
      "Prix unitaire",
      "Prix échantillon",
      "Visible publiquement",
      "Début de validité",
      "Fin de validité",
      "Note interne",
    ],
    widths: [20, 22, 44, 10, 10, 14, 16, 20, 16, 16, 44],
    rows: rows.map((row) => [
      row.code,
      row.nsn ?? "",
      row.name,
      row.minQty ?? row.minOrderQty ?? 1,
      row.currency,
      numericOrText(row.amount),
      row.sampleAmount ? numericOrText(row.sampleAmount) : "",
      row.publicVisible ? "OUI" : "non",
      row.validFrom,
      row.validUntil ?? "",
      row.note ?? "",
    ]),
  });
}

/** Rapport SEO interne (#156) : fiches actives et champs manquants. */
export type SeoAuditExportRow = {
  code: string;
  nsn?: string | null;
  partNumber?: string | null;
  nameFr?: string | null;
  issues: readonly SeoIssue[];
};

export function buildSeoAuditXlsx(report: {
  totalActive: number;
  items: readonly SeoAuditExportRow[];
}): Buffer {
  return buildTableXlsx({
    sheetName: "Audit SEO",
    title: `RAPPORT SEO INTERNE — ${report.totalActive} fiches actives contrôlées — ${report.items.length} fiches avec champ manquant`,
    headers: ["Code", "NSN", "P/N", "Désignation (FR)", "Champs manquants"],
    widths: [20, 22, 24, 50, 46],
    rows: report.items.map((item) => [
      item.code,
      item.nsn ?? "",
      item.partNumber ?? "",
      item.nameFr ?? "",
      item.issues.map(seoIssueLabel).join(", "),
    ]),
  });
}

function stamp(generatedAt: string): string {
  return generatedAt.replace(/[^0-9]/g, "").slice(0, 12);
}

export function priceListFilename(generatedAt: string): string {
  return `semel-tarifs-internes-${stamp(generatedAt) || "export"}.xlsx`;
}

export function seoAuditFilename(generatedAt: string): string {
  return `semel-audit-seo-${stamp(generatedAt) || "export"}.xlsx`;
}
