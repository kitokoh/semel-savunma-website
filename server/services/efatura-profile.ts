// ── Profil UBL-TR et règle de taxe explicites (issue #151) ───────────────────
// Aucune valeur fiscale n'est devinée : le profil GİB, le type de facture et
// la règle de TVA viennent de la configuration validée par le comptable.
// L'émission de production reste indisponible tant que `productionApproved`
// n'est pas explicitement vrai.

export const EFATURA_PROFILES = ["EARSIVFATURA", "TICARIFATURA", "TEMELFATURA"] as const;
export type EfaturaProfileId = (typeof EFATURA_PROFILES)[number];

export const INVOICE_TYPES = ["SATIS", "IADE", "TEVKIFAT", "ISTISNA"] as const;
export type InvoiceTypeCode = (typeof INVOICE_TYPES)[number];

export type TaxRule = {
  /** Taux de TVA en pourcentage, ex. 20 pour %20. Jamais déduit automatiquement. */
  rate: number;
  /** true si les prix unitaires sont déjà TTC. */
  included: boolean;
  /** Code d'exonération (ex. 301) si la vente est exonérée ; vide sinon. */
  exemptionCode: string;
};

export type EfaturaProfile = {
  providerName: string;
  profileId: EfaturaProfileId;
  invoiceTypeCode: InvoiceTypeCode;
  taxRule: TaxRule;
  /** Validation explicite du comptable + intégrateur avant toute émission réelle. */
  productionApproved: boolean;
};

export type ProfileProblem =
  | "provider_missing"
  | "profile_invalid"
  | "invoice_type_invalid"
  | "tax_rate_invalid"
  | "exemption_code_invalid"
  | "production_not_approved";

export function parseProfile(settings: Record<string, string>): { profile: EfaturaProfile; problems: ProfileProblem[] } {
  const problems: ProfileProblem[] = [];
  const providerName = (settings.providerName ?? "").trim();
  if (!providerName) problems.push("provider_missing");
  const profileId = (settings.profileId ?? "").trim() as EfaturaProfileId;
  if (!EFATURA_PROFILES.includes(profileId)) problems.push("profile_invalid");
  const invoiceTypeCode = (settings.invoiceTypeCode ?? "SATIS").trim() as InvoiceTypeCode;
  if (!INVOICE_TYPES.includes(invoiceTypeCode)) problems.push("invoice_type_invalid");
  const rawRate = (settings.taxRate ?? "").trim();
  const rate = Number(rawRate);
  if (rawRate === "" || !Number.isFinite(rate) || rate < 0 || rate > 100) problems.push("tax_rate_invalid");
  const exemptionCode = (settings.exemptionCode ?? "").trim();
  if (exemptionCode && !/^\d{3}$/.test(exemptionCode)) problems.push("exemption_code_invalid");
  const productionApproved = settings.productionApproved === "true";
  if (!productionApproved) problems.push("production_not_approved");
  return {
    profile: {
      providerName,
      profileId,
      invoiceTypeCode,
      taxRule: { rate: Number.isFinite(rate) ? rate : 0, included: settings.taxIncluded === "true", exemptionCode },
      productionApproved,
    },
    problems,
  };
}

export type InvoiceValidationInput = {
  invoiceNumber: string;
  issueDate: string;
  currency: string;
  customerName: string;
  customerEmail: string;
  customerTaxId?: string | null;
  customerAddress?: string | null;
  customerCountry?: string | null;
  lines: { productCode: string; productName: string; quantity: number; unitPrice: string }[];
};

export type InvoiceProblem =
  | "invoice_number_missing"
  | "issue_date_invalid"
  | "currency_invalid"
  | "customer_name_missing"
  | "customer_email_invalid"
  | "customer_tax_id_invalid"
  | "customer_address_missing"
  | "lines_missing"
  | "line_invalid";

/** VKN = 10 chiffres, TCKN = 11 chiffres. */
export function isValidTaxId(value: string): boolean {
  return /^\d{10}$/.test(value) || /^\d{11}$/.test(value);
}

export function validateInvoice(input: InvoiceValidationInput): InvoiceProblem[] {
  const problems: InvoiceProblem[] = [];
  if (!input.invoiceNumber.trim()) problems.push("invoice_number_missing");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.issueDate)) problems.push("issue_date_invalid");
  if (!/^[A-Z]{3}$/.test(input.currency)) problems.push("currency_invalid");
  if (!input.customerName.trim()) problems.push("customer_name_missing");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.customerEmail)) problems.push("customer_email_invalid");
  if (input.customerTaxId && !isValidTaxId(input.customerTaxId.trim())) problems.push("customer_tax_id_invalid");
  if (!input.customerAddress?.trim()) problems.push("customer_address_missing");
  if (!input.lines.length) problems.push("lines_missing");
  for (const line of input.lines) {
    const qty = Number(line.quantity);
    const price = Number(line.unitPrice);
    if (!line.productCode.trim() || !line.productName.trim() || !Number.isFinite(qty) || qty <= 0
      || !Number.isFinite(price) || price < 0) {
      problems.push("line_invalid");
      break;
    }
  }
  return problems;
}

export type TaxTotals = {
  lineExtension: number;
  taxTotal: number;
  taxInclusive: number;
  payable: number;
  rate: number;
};

/** Calcule les totaux uniquement depuis la règle de taxe configurée. */
export function computeTotals(
  lines: { quantity: number; unitPrice: string }[],
  taxRule: TaxRule,
): TaxTotals {
  const gross = lines.reduce((sum, l) => sum + (Number(l.unitPrice) || 0) * Math.max(1, Math.trunc(l.quantity)), 0);
  const rate = taxRule.rate;
  if (taxRule.included) {
    const net = gross / (1 + rate / 100);
    return {
      lineExtension: round2(net),
      taxTotal: round2(gross - net),
      taxInclusive: round2(gross),
      payable: round2(gross),
      rate,
    };
  }
  const tax = gross * (rate / 100);
  return {
    lineExtension: round2(gross),
    taxTotal: round2(tax),
    taxInclusive: round2(gross + tax),
    payable: round2(gross + tax),
    rate,
  };
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** UUID de facture distinct du numéro commercial (exigence GİB). */
export function invoiceUuid(): string {
  return crypto.randomUUID();
}
