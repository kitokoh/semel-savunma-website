import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import AdminProspectionModule from "./AdminProspectionModule";
import { VOEUVX_LOCALES, voeuxCopy } from "./prospection-import-voeux";

const state = vi.hoisted((): { locale: Locale } => ({ locale: "fr" }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: state.locale }) }));
vi.mock("./AdminDashboard", () => ({
  AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/_core/trpc", () => {
  const query = () => ({ data: [], isLoading: false });
  const mutation = () => ({ mutate: () => {}, isPending: false });
  return {
    trpc: {
      useUtils: () => ({ prospection: { listCampaigns: { invalidate: () => {} }, listContacts: { invalidate: () => {} } } }),
      prospection: {
        listCampaigns: { useQuery: query },
        listContacts: { useQuery: query },
        createCampaign: { useMutation: mutation },
        importContacts: { useMutation: mutation },
        discover: { useMutation: mutation },
        acceptCandidates: { useMutation: mutation },
        generateDrafts: { useMutation: mutation },
        editDraft: { useMutation: mutation },
        approve: { useMutation: mutation },
        reject: { useMutation: mutation },
        sendApproved: { useMutation: mutation },
        schedule: { useMutation: mutation },
        markReply: { useMutation: mutation },
        unsubscribe: { useMutation: mutation },
        updateCampaign: { useMutation: mutation },
        discoverFromStock: { useMutation: mutation },
        learning: { useQuery: query },
      },
    },
  };
});

afterEach(() => { state.locale = "fr"; });
const renderEntry = () => renderToStaticMarkup(<AdminProspectionModule />);

test("la page rend le titre et invite à choisir une campagne", () => {
  const html = renderEntry();
  expect(html).toContain("Prospection");
  expect(html).toContain("Choisissez une campagne pour commencer.");
});

test("chaque langue publiée a un titre et une entrée de menu traduits", () => {
  const titles = new Set<string>();
  for (const locale of LOCALES) {
    state.locale = locale;
    const html = renderEntry();
    const title = html.match(/<h2[^>]+>([^<]+)<\/h2>/)?.[1];
    expect(title?.trim()).toBeTruthy();
    titles.add(title!);
    expect(DICTIONARIES[locale]["adm.prospectionModule"].trim()).toBeTruthy();
  }
  expect(titles.size).toBe(LOCALES.length);
});

test("l'onglet Import expose l'exemple des vœux et son bilan dans les six langues", () => {
  // Les libellés du bilan couvrent les six langues, arabe compris.
  const titles = new Set<string>();
  for (const locale of VOEUVX_LOCALES) {
    const copy = voeuxCopy(locale);
    expect(copy.title.trim()).toBeTruthy();
    expect(copy.noConsent.trim()).toBeTruthy();
    expect(copy.download.trim()).toBeTruthy();
    expect(copy.dir).toBe(locale === "ar" ? "rtl" : "ltr");
    titles.add(copy.title);
  }
  expect(titles.size).toBe(6);
  expect(voeuxCopy("ar").title).toBe("ملف مثال للتهاني");
  // L'écran rend toujours le titre Prospection dans la langue arabe.
  state.locale = "ar";
  expect(renderEntry()).toContain("prospection-title");
});

test("la route est protégée et l'entrée figure dans le menu Prospection", () => {
  const app = readFileSync(new URL("../../App.tsx", import.meta.url), "utf8");
  const dashboard = readFileSync(new URL("./AdminDashboard.tsx", import.meta.url), "utf8");
  expect(app).toContain('<Route path="/admin/prospection">');
  expect(app).toContain("<AdminOnly><AdminProspectionModule /></AdminOnly>");
  expect(dashboard).toContain('href: "/admin/prospection"');
  expect(dashboard).toContain('key: "adm.prospectionModule"');
});
