// ── Intégration e-Fatura (GİB) ────────────────────────────────────────────────
// Émission d'une facture électronique turque via un prestataire agréé (entegratör).
// Aucun fournisseur n'est imposé : l'adaptateur est un client REST configurable
// depuis l'espace d'intégration (URL, identifiants chiffrés, VKN, mode test/prod).
// La facture n'est marquée « émise » que si le fournisseur répond par un succès
// explicite (UUID GİB + statut accepté). Toute autre réponse est une erreur.

import { readIntegration, type IntegrationProvider } from "./integration-settings";

export type EfaturaConfig = {
  endpoint: string;
  apiKey: string | null;
  companyVkn: string;
  companyName: string;
  companyTaxOffice: string;
  companyAddress: string;
  companyCity: string;
  testMode: boolean;
  /** "basic" (clé en Basic auth) | "bearer" (Authorization: Bearer) | "header" (X-Api-Key) */
  authMode: "basic" | "bearer" | "header";
  /** Chemin relatif de l'endpoint d'émission (défaut /invoices). */
  issuePath: string;
};

export type EfaturaInvoiceLine = {
  productCode: string;
  productName: string;
  quantity: number;
  unitPrice: string;
};

export type EfaturaInvoiceInput = {
  /** Numéro de facture interne (unique). */
  invoiceNumber: string;
  issueDate: string; // yyyy-mm-dd
  currency: string;
  customerName: string;
  customerEmail: string;
  customerCompany?: string | null;
  customerAddress?: string | null;
  customerCountry?: string | null;
  customerTaxId?: string | null;
  customerTaxOffice?: string | null;
  lines: EfaturaInvoiceLine[];
  note?: string | null;
};

export type EfaturaResult =
  | { ok: true; uuid: string; status: string; raw: unknown }
  | { ok: false; error: string; raw?: unknown };

const PROVIDER: IntegrationProvider = "efatura";

export async function readEfaturaConfig(): Promise<EfaturaConfig | null> {
  const row = await readIntegration(PROVIDER, { tolerateInvalidSecret: true });
  const s = row.settings ?? {};
  const endpoint = (s.endpoint ?? "").trim();
  if (!endpoint) return null;
  return {
    endpoint,
    apiKey: row.secret,
    companyVkn: (s.companyVkn ?? "").trim(),
    companyName: (s.companyName ?? "SEMEL SAVUNMA").trim(),
    companyTaxOffice: (s.companyTaxOffice ?? "").trim(),
    companyAddress: (s.companyAddress ?? "").trim(),
    companyCity: (s.companyCity ?? "").trim(),
    testMode: s.testMode === "true",
    authMode: (s.authMode as EfaturaConfig["authMode"]) || "bearer",
    issuePath: (s.issuePath ?? "/invoices").trim() || "/invoices",
  };
}

export async function efaturaStatus() {
  const cfg = await readEfaturaConfig();
  return {
    configured: Boolean(cfg && cfg.apiKey && cfg.companyVkn),
    endpoint: cfg?.endpoint ?? "",
    companyVkn: cfg?.companyVkn ?? "",
    testMode: cfg?.testMode ?? false,
  };
}

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function money(value: string): string {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : "0.00";
}

/**
 * Construit un document UBL-TR (Invoice) minimal conforme au profil GİB.
 * Les totaux sont calculés ici ; la TVA est laissée à 0 % (vente à l'export /
 * hors champ) et doit être ajustée par le comptable si le régime change.
 */
export function buildUblTr(input: EfaturaInvoiceInput, cfg: EfaturaConfig): string {
  const lines = input.lines.map((line, index) => {
    const qty = Math.max(1, Math.trunc(line.quantity));
    const unit = Number(line.unitPrice) || 0;
    const total = unit * qty;
    return `    <cac:InvoiceLine>
      <cbc:ID>${index + 1}</cbc:ID>
      <cbc:InvoicedQuantity unitCode="C62">${qty}</cbc:InvoicedQuantity>
      <cbc:LineExtensionAmount currencyID="${esc(input.currency)}">${total.toFixed(2)}</cbc:LineExtensionAmount>
      <cac:Item>
        <cbc:Name>${esc(line.productName)}</cbc:Name>
        <cac:SellersItemIdentification><cbc:ID>${esc(line.productCode)}</cbc:ID></cac:SellersItemIdentification>
      </cac:Item>
      <cac:Price>
        <cbc:PriceAmount currencyID="${esc(input.currency)}">${money(line.unitPrice)}</cbc:PriceAmount>
      </cac:Price>
    </cac:InvoiceLine>`;
  }).join("\n");

  const total = input.lines.reduce((sum, l) => sum + (Number(l.unitPrice) || 0) * Math.max(1, Math.trunc(l.quantity)), 0);

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
  <cbc:ProfileID>EARSIVFATURA</cbc:ProfileID>
  <cbc:ID>${esc(input.invoiceNumber)}</cbc:ID>
  <cbc:CopyIndicator>false</cbc:CopyIndicator>
  <cbc:UUID>${esc(input.invoiceNumber)}</cbc:UUID>
  <cbc:IssueDate>${esc(input.issueDate)}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>SATIS</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${esc(input.currency)}</cbc:DocumentCurrencyCode>
  <cbc:LineCountNumeric>${input.lines.length}</cbc:LineCountNumeric>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification><cbc:ID schemeID="VKN">${esc(cfg.companyVkn)}</cbc:ID></cac:PartyIdentification>
      <cac:PartyName><cbc:Name>${esc(cfg.companyName)}</cbc:Name></cac:PartyName>
      <cac:PostalAddress>
        <cbc:StreetName>${esc(cfg.companyAddress)}</cbc:StreetName>
        <cbc:CityName>${esc(cfg.companyCity)}</cbc:CityName>
        <cac:Country><cbc:Name>Türkiye</cbc:Name></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cac:TaxScheme><cbc:Name>${esc(cfg.companyTaxOffice)}</cbc:Name></cac:TaxScheme>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification><cbc:ID schemeID="${input.customerTaxId ? "VKN" : "EMAIL"}">${esc(input.customerTaxId || input.customerEmail)}</cbc:ID></cac:PartyIdentification>
      <cac:PartyName><cbc:Name>${esc(input.customerCompany || input.customerName)}</cbc:Name></cac:PartyName>
      <cac:PostalAddress>
        <cbc:StreetName>${esc(input.customerAddress || "")}</cbc:StreetName>
        <cac:Country><cbc:Name>${esc(input.customerCountry || "Türkiye")}</cbc:Name></cac:Country>
      </cac:PostalAddress>
      <cac:Contact>
        <cbc:ElectronicMail>${esc(input.customerEmail)}</cbc:ElectronicMail>
      </cac:Contact>
      ${input.customerTaxOffice ? `<cac:PartyTaxScheme><cac:TaxScheme><cbc:Name>${esc(input.customerTaxOffice)}</cbc:Name></cac:TaxScheme></cac:PartyTaxScheme>` : ""}
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${esc(input.currency)}">0.00</cbc:TaxAmount>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${esc(input.currency)}">${total.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${esc(input.currency)}">${total.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${esc(input.currency)}">${total.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${esc(input.currency)}">${total.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${lines}
</Invoice>`;
}

function authHeaders(cfg: EfaturaConfig): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (!cfg.apiKey) return headers;
  if (cfg.authMode === "basic") headers.Authorization = "Basic " + Buffer.from(cfg.apiKey).toString("base64");
  else if (cfg.authMode === "header") headers["X-Api-Key"] = cfg.apiKey;
  else headers.Authorization = "Bearer " + cfg.apiKey;
  return headers;
}

/**
 * Émet la facture auprès du fournisseur configuré. Ne renvoie `ok: true` que si
 * la réponse HTTP est 2xx ET contient un identifiant (uuid/id) et un statut
 * d'acceptation. Toute autre réponse est une erreur explicite.
 */
export async function issueEfatura(input: EfaturaInvoiceInput): Promise<EfaturaResult> {
  const cfg = await readEfaturaConfig();
  if (!cfg) return { ok: false, error: "Intégration e-Fatura non configurée (endpoint manquant)." };
  if (!cfg.apiKey) return { ok: false, error: "Clé API e-Fatura manquante." };
  if (!cfg.companyVkn) return { ok: false, error: "VKN de l'entreprise manquant." };

  const xml = buildUblTr(input, cfg);
  const url = cfg.endpoint.replace(/\/$/, "") + (cfg.issuePath.startsWith("/") ? cfg.issuePath : "/" + cfg.issuePath);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: authHeaders(cfg),
      body: JSON.stringify({
        invoiceNumber: input.invoiceNumber,
        issueDate: input.issueDate,
        currency: input.currency,
        testMode: cfg.testMode,
        ublTr: xml,
        customer: {
          name: input.customerName,
          company: input.customerCompany ?? null,
          email: input.customerEmail,
          taxId: input.customerTaxId ?? null,
          taxOffice: input.customerTaxOffice ?? null,
          address: input.customerAddress ?? null,
          country: input.customerCountry ?? null,
        },
        lines: input.lines,
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    return { ok: false, error: "Fournisseur e-Fatura injoignable : " + (error instanceof Error ? error.message : "erreur réseau") };
  }

  let raw: unknown = null;
  try { raw = await response.json(); } catch { raw = null; }

  if (!response.ok) {
    const detail = raw && typeof raw === "object" && "message" in raw ? String((raw as { message: unknown }).message) : `HTTP ${response.status}`;
    return { ok: false, error: `Refus du fournisseur e-Fatura : ${detail}`, raw };
  }

  const body = (raw ?? {}) as Record<string, unknown>;
  const uuid = String(body.uuid ?? body.id ?? body.invoiceUuid ?? "").trim();
  const status = String(body.status ?? body.state ?? "").trim().toLowerCase();
  const accepted = ["accepted", "approved", "issued", "success", "ok", "created"].includes(status) || body.success === true;
  if (!uuid || !accepted) {
    return { ok: false, error: "Réponse du fournisseur e-Fatura incomplète (UUID ou statut d'acceptation absent).", raw };
  }
  return { ok: true, uuid, status: status || "accepted", raw };
}
