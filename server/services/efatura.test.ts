import { afterEach, describe, expect, it, vi } from "vitest";
import { buildUblTr, type EfaturaConfig, type EfaturaInvoiceInput } from "./efatura";

const cfg: EfaturaConfig = {
  endpoint: "https://entegrator.example/api",
  apiKey: "secret",
  companyVkn: "1234567890",
  companyName: "SEMEL SAVUNMA",
  companyTaxOffice: "Kadıköy",
  companyAddress: "Rue 1",
  companyCity: "Istanbul",
  testMode: true,
  authMode: "bearer",
  issuePath: "/invoices",
  profile: {
    providerName: "Entegratör Test",
    profileId: "EARSIVFATURA",
    invoiceTypeCode: "SATIS",
    taxRule: { rate: 20, included: false, exemptionCode: "" },
    productionApproved: true,
  },
  profileProblems: [],
};

const input: EfaturaInvoiceInput = {
  invoiceNumber: "FAC-2026-ABC123",
  issueDate: "2026-12-25",
  currency: "EUR",
  customerName: "Jean Dupont",
  customerEmail: "jean@example.com",
  customerCompany: "ACME",
  customerAddress: "12 rue de l'Exemple, Paris",
  customerCountry: "FR",
  customerTaxId: "9876543210",
  lines: [
    { productCode: "P-1", productName: "Filtre", quantity: 2, unitPrice: "10.50" },
    { productCode: "P-2", productName: "Joint", quantity: 1, unitPrice: "5.00" },
  ],
};

describe("buildUblTr", () => {
  it("produit un UBL-TR avec les totaux et le VKN", () => {
    const xml = buildUblTr(input, cfg);
    expect(xml).toContain("<cbc:ID>FAC-2026-ABC123</cbc:ID>");
    expect(xml).toContain("1234567890");
    expect(xml).toContain("26.00");
    expect(xml).toContain("Filtre");
    expect(xml).toContain("EUR");
  });

  it("applique la règle de TVA configurée et un UUID distinct du numéro", () => {
    const xml = buildUblTr(input, cfg, "11111111-2222-3333-4444-555555555555");
    expect(xml).toContain("<cbc:UUID>11111111-2222-3333-4444-555555555555</cbc:UUID>");
    expect(xml).not.toContain("<cbc:UUID>FAC-2026-ABC123</cbc:UUID>");
    expect(xml).toContain("<cbc:TaxAmount currencyID=\"EUR\">5.20</cbc:TaxAmount>");
    expect(xml).toContain("<cbc:TaxInclusiveAmount currencyID=\"EUR\">31.20</cbc:TaxInclusiveAmount>");
    expect(xml).toContain("<cbc:Percent>20.00</cbc:Percent>");
  });

  it("utilise le profil et le type de facture configurés", () => {
    const xml = buildUblTr(input, { ...cfg, profile: { ...cfg.profile, profileId: "TICARIFATURA", invoiceTypeCode: "IADE" } });
    expect(xml).toContain("<cbc:ProfileID>TICARIFATURA</cbc:ProfileID>");
    expect(xml).toContain("<cbc:InvoiceTypeCode>IADE</cbc:InvoiceTypeCode>");
  });

  it("échappe les caractères spéciaux", () => {
    const xml = buildUblTr({ ...input, customerCompany: null, customerName: "A & B <test>" }, cfg);
    expect(xml).toContain("A &amp; B &lt;test&gt;");
  });
});

describe("issueEfatura (adaptateur mocké)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("refuse sans configuration", async () => {
    vi.resetModules();
    vi.doMock("./integration-settings", () => ({
      readIntegration: async () => ({ provider: "efatura", settings: {}, secret: null, updatedAt: null }),
    }));
    const mod = await import("./efatura");
    const res = await mod.issueEfatura(input);
    expect(res.ok).toBe(false);
  });

  it("accepte seulement une réponse avec UUID et statut accepté", async () => {
    vi.resetModules();
    vi.doMock("./integration-settings", () => ({
      readIntegration: async () => ({
        provider: "efatura",
        settings: { endpoint: cfg.endpoint, companyVkn: cfg.companyVkn, issuePath: "/invoices", authMode: "bearer",
          providerName: "Entegratör Test", profileId: "EARSIVFATURA", invoiceTypeCode: "SATIS",
          taxRate: "20", productionApproved: "true" },
        secret: "secret",
        updatedAt: new Date(),
      }),
    }));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ uuid: "abc-123", status: "accepted" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const mod = await import("./efatura");
    const res = await mod.issueEfatura(input);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.uuid).toBe("abc-123");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("échoue si le fournisseur ne renvoie pas d'UUID", async () => {
    vi.resetModules();
    vi.doMock("./integration-settings", () => ({
      readIntegration: async () => ({
        provider: "efatura",
        settings: { endpoint: cfg.endpoint, companyVkn: cfg.companyVkn, issuePath: "/invoices",
          providerName: "Entegratör Test", profileId: "EARSIVFATURA", invoiceTypeCode: "SATIS",
          taxRate: "20", productionApproved: "true" },
        secret: "secret",
        updatedAt: new Date(),
      }),
    }));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "accepted" }), { status: 200 })));
    const mod = await import("./efatura");
    const res = await mod.issueEfatura(input);
    expect(res.ok).toBe(false);
  });

  it("échoue sur un refus HTTP", async () => {
    vi.resetModules();
    vi.doMock("./integration-settings", () => ({
      readIntegration: async () => ({
        provider: "efatura",
        settings: { endpoint: cfg.endpoint, companyVkn: cfg.companyVkn, issuePath: "/invoices",
          providerName: "Entegratör Test", profileId: "EARSIVFATURA", invoiceTypeCode: "SATIS",
          taxRate: "20", productionApproved: "true" },
        secret: "secret",
        updatedAt: new Date(),
      }),
    }));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "VKN invalide" }), { status: 400 })));
    const mod = await import("./efatura");
    const res = await mod.issueEfatura(input);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain("VKN invalide");
  });
});
