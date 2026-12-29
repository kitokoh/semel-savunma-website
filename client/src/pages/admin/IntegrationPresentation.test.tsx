import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { DICTIONARIES, LOCALES } from "@/i18n/dictionary";
import AdminIntegrations from "./AdminIntegrations";
import { readFirebaseCredential } from "./firebaseCredential";
import { integrationTabFromKey, NotificationJumpLinks, resolveIntegrationTab } from "./IntegrationPresentation";

const fixtures = vi.hoisted(() => ({ push: { pending: false, error: false, data: undefined as undefined | { configured: boolean | null; sent: number; failed: number; detail?: string; blocked?: "multiple_devices" | null } }, search: "", locale: "fr", mutate: vi.fn(), statusLoading: false, sentryRead: vi.fn(), posthogRead: vi.fn() }));
vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return {
    useI18n: () => ({
      locale: fixtures.locale,
      t: (key: string) => (DICTIONARIES[fixtures.locale as keyof typeof DICTIONARIES] as Record<string, string>)[key] ?? key,
    }),
  };
});
vi.mock("wouter", () => ({ useLocation: () => ["/admin/integrations", vi.fn()], useSearch: () => fixtures.search }));
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: { id: "fixture-admin", role: "admin" } }) }));
vi.mock("./AdminDashboard", () => ({ AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock("./SentryMonitoringPanel", () => ({ default: () => <p>Technical errors fixture</p> }));
vi.mock("./PostHogHealthPanel", () => ({ default: () => <p>Service trends fixture</p> }));
vi.mock("./LocalMailDraftSettings", () => ({ default: () => <p>Local model settings fixture</p> }));
vi.mock("./MailDraftEditorialSettings", () => ({
  default: () => <p>Editorial settings fixture</p>,
  mailDraftTabCopy: () => ({ tab: "API IA", top: "Editorial guide fixture" }),
}));
vi.mock("./ProductionBackupPanel", () => ({
  default: () => <p>Backup panel fixture</p>,
  productionBackupTabLabel: () => "Sauvegardes",
}));
vi.mock("@/_core/trpc", () => {
  const mutation = { useMutation: () => ({ mutate: fixtures.mutate, isPending: false }) };
  return {
    trpc: {
      useUtils: () => ({}),
      campaignDraft: mutation,
      defensePartsTed: {
        status: { useQuery: () => ({ data: { state: "off", enabled: false, canManage: true, nextRunAt: null, lastRun: null } }) },
        history: { useQuery: () => ({ data: [] }) },
        opportunities: { useQuery: () => ({ data: [] }) },
        setEnabled: mutation,
      },
      operationsHealth: { status: { useQuery: () => ({ data: undefined, isError: false, isFetching: false, refetch: vi.fn() }) } },
      sentryMonitoring: { status: { useQuery: () => { fixtures.sentryRead(); return { isError: false }; } } },
      posthogMonitoring: { status: { useQuery: () => { fixtures.posthogRead(); return { isError: false }; } } },
      quotes: { deliveryStatus: { useQuery: () => ({ data: { configured: true }, isLoading: false }) } },
      integrations: {
        status: { useQuery: () => ({
          data: fixtures.statusLoading ? undefined : [{ provider: "firebase", configured: true }],
          isLoading: fixtures.statusLoading,
        }) },
        save: mutation, testEmail: mutation, testWhatsApp: mutation,
        testPush: { useMutation: () => ({
          mutate: fixtures.mutate,
          reset: vi.fn(),
          isPending: fixtures.push.pending,
          isError: fixtures.push.error,
          data: fixtures.push.data,
        }) },
      },
      cms: {
        adminSettings: { useQuery: () => ({ data: [], isLoading: false }) },
        saveSettings: mutation,
      },
      oauth: { providers: { useQuery: () => ({ data: [], isLoading: false }) }, save: mutation },
    },
  };
});

afterEach(() => {
  fixtures.search = "";
  fixtures.locale = "fr";
  fixtures.statusLoading = false;
  fixtures.push = { pending: false, error: false, data: undefined };
  fixtures.sentryRead.mockClear();
  fixtures.posthogRead.mockClear();
  expect(fixtures.mutate).not.toHaveBeenCalled();
});

test("the old Integration URLs resolve to their original tab and unknown values keep Notifications", () => {
  expect(resolveIntegrationTab("")).toBe("channels");
  expect(resolveIntegrationTab("tab=unknown")).toBe("channels");
  expect(resolveIntegrationTab("tab=ai-api")).toBe("ai-api");
  expect(resolveIntegrationTab("?tab=monitoring")).toBe("monitoring");
  expect(resolveIntegrationTab("?tab=login")).toBe("login");
  expect(resolveIntegrationTab("tab=backups&other=unchanged")).toBe("backups");
});

test("the API IA deep link opens both existing panels and exposes a single selected tab and panel", () => {
  fixtures.search = "tab=ai-api";
  const html = renderToStaticMarkup(<AdminIntegrations />);
  expect(html).toContain('id="integration-tab-ai-api" aria-controls="integration-panel-ai-api" aria-selected="true" tabindex="0"');
  expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
  expect(html).toContain('role="tabpanel" id="integration-panel-ai-api" aria-labelledby="integration-tab-ai-api"');
  expect(html).toContain("Local model settings fixture");
  expect(html).toContain("Editorial settings fixture");
  expect(html).not.toContain('id="integration-channel-firebase"');
});

test("Firebase file import rejects app configuration, unreadable files and oversized data", async () => {
  const text = vi.fn();
  expect(await readFirebaseCredential({ size: 8001, text })).toBeNull();
  expect(text).not.toHaveBeenCalled();
  text.mockRejectedValueOnce(new Error("read error"));
  expect(await readFirebaseCredential({ size: 90, text })).toBeNull();
  const raw = JSON.stringify({ type: "service_account", project_id: "demo",
    client_email: "demo@demo.iam.gserviceaccount.com",
    private_key: "-----BEGIN PRIVATE KEY-----\nZGVtbw==\n-----END PRIVATE KEY-----\n" });
  for (const invalid of ["{", "null", '{"project_info":{}}', raw.replace("service_account","authorized_user"), raw.replace("BEGIN", "INVALID")]) {
    expect(await readFirebaseCredential({ size: invalid.length, text: async () => invalid })).toBeNull();
  }
  expect(await readFirebaseCredential({ size: raw.length, text: async () => raw })).toBe(raw);
});

test("notifications present mobile and WhatsApp first, with real jump targets and literal status labels", () => {
  const html = renderToStaticMarkup(<AdminIntegrations />);
  expect(html).toContain('type="file" accept=".json,application/json"');
  expect(html.split('id="integration-channel-whatsapp"')[0]).not.toContain("<textarea");
  const ids = [...html.matchAll(/<section id="integration-channel-([^"]+)"/g)].map(match => match[1]);
  expect(ids).toEqual(["firebase", "whatsapp", "email", "resend"]);
  for (const id of ids.slice(0, -1)) {
    expect(html).toContain(`href="#integration-channel-${id}"`);
    expect(html).toContain(`aria-labelledby="integration-channel-${id}-title" tabindex="-1"`);
  }
  expect(html).toContain("Connecté");
  expect(html).toContain("À configurer");
  expect(html).toContain("xl:grid-cols-2");
  expect(html).toContain("grid-cols-2");
  expect(html).toContain("focus-visible:outline");
  const deferred = renderToStaticMarkup(<AdminIntegrations />);
  expect(deferred).not.toContain("Editorial settings fixture");
});

test.each(LOCALES)("Firebase test shows mixed counts without leaking service diagnostics in %s", (locale) => {
  fixtures.locale = locale;
  fixtures.push.data = { configured: true, sent: 3, failed: 2, detail: "private diagnostic" };
  const html = renderToStaticMarkup(<AdminIntegrations />);
  expect(html).toContain('role="status" aria-live="polite" aria-atomic="true"');
  expect(html).toContain(`>${(3).toLocaleString(locale)}</dd>`);
  expect(html).toContain(`>${(2).toLocaleString(locale)}</dd>`);
  expect(html).not.toContain("private diagnostic");
  expect(html).toContain({
    fr: "Envoi partiel", tr: "Kısmi gönderim", en: "Partial success",
    uk: "Частину запитів не надіслано", ru: "Часть запросов не отправлена", ar: "نجح الإرسال جزئيًا",
  }[locale]);
});

test("Firebase distinguishes a missing device, configuration, rejection and acceptance", () => {
  const render = (configured: boolean, sent: number, failed: number) => {
    fixtures.push.data = { configured, sent, failed, detail: "private diagnostic" };
    const html = renderToStaticMarkup(<AdminIntegrations />);
    expect(html).not.toContain("private diagnostic");
    return html;
  };
  expect(render(false, 0, 0)).toContain("Vérifiez la connexion Firebase");
  const empty = render(true, 0, 0);
  expect(empty).toContain("Aucun appareil Stock inscrit pour ce compte");
  expect(empty).toContain("même compte, autorisez les notifications Android");
  expect(render(true, 0, 3)).toContain("Échec de l’envoi");
  const accepted = render(true, 2, 0);
  expect(accepted).toContain("Demande acceptée par Firebase");
  expect(accepted).toContain("Vérifiez la réception sur le téléphone");
  expect(accepted).toContain("Uniquement avec un compte administrateur de recette et un téléphone Stock que vous contrôlez.");
});

test.each(LOCALES)("multiple Stock devices are blocked without showing delivery or provider configuration in %s", (locale) => {
  fixtures.locale = locale;
  fixtures.push.data = { configured: null, sent: 0, failed: 0, blocked: "multiple_devices", detail: "private diagnostic" };
  const html = renderToStaticMarkup(<AdminIntegrations />);
  expect(html).toContain({
    fr: "Plusieurs appareils Stock inscrits : test bloqué.",
    tr: "Birden fazla Stock cihazı kayıtlı: test engellendi.",
    en: "Multiple Stock devices registered: test blocked.",
    ar: "أجهزة Stock متعددة مسجّلة: تم إيقاف الاختبار.",
    ru: "Зарегистрировано несколько устройств Stock: проверка заблокирована.",
    uk: "Зареєстровано кілька пристроїв Stock: перевірку заблоковано.",
  }[locale]);
  expect(html).not.toContain("<dd");
  expect(html).not.toContain("private diagnostic");
  expect(fixtures.mutate).not.toHaveBeenCalled();
});

test("another attempt or a network error replaces the previous result and locks credential changes while sending", () => {
  fixtures.push.data = { configured: true, sent: 1, failed: 0 };
  fixtures.push.pending = true;
  const sending = renderToStaticMarkup(<AdminIntegrations />);
  expect(sending).toContain("Test en cours");
  expect(sending).not.toContain("Demande acceptée");
  expect(sending).toMatch(/type="file"[^>]*disabled/);
  expect(sending).toMatch(/<button[^>]+disabled[^>]*>Envoyer un test/);
  fixtures.push.pending = false;
  fixtures.push.error = true;
  const failed = renderToStaticMarkup(<AdminIntegrations />);
  expect(failed).toContain("Test impossible");
  expect(failed).not.toContain("Demande acceptée");
});

test("loading keeps existing routing reachable without dead quick links", () => {
  fixtures.statusLoading = true;
  const html = renderToStaticMarkup(<AdminIntegrations />);
  expect(html).toContain(DICTIONARIES.fr["adm.loading"]);
  expect(html).toContain('id="integration-channel-email"');
  expect(html).not.toContain('href="#integration-channel-firebase"');
});

test("tab arrow navigation wraps correctly in both text directions and supports Home/End", () => {
  expect(integrationTabFromKey("channels", "ArrowLeft", false)).toBe("efatura");
  expect(integrationTabFromKey("channels", "ArrowRight", true)).toBe("efatura");
  expect(integrationTabFromKey("channels", "ArrowLeft", true)).toBe("login");
  expect(integrationTabFromKey("backups", "Home", false)).toBe("channels");
  expect(integrationTabFromKey("login", "End", true)).toBe("efatura");
  expect(integrationTabFromKey("login", "Tab", true)).toBeUndefined();
});

test("backup and login keep their legacy tab views, with native focusable login disclosures", () => {
  fixtures.search = "tab=backups";
  expect(renderToStaticMarkup(<AdminIntegrations />)).toContain("Backup panel fixture");
  fixtures.search = "tab=login";
  const html = renderToStaticMarkup(<AdminIntegrations />);
  expect(html).toContain("Google");
  expect(html).toContain('aria-expanded="false"');
  expect(html).not.toContain('id="integration-channel-email"');
});

test("quick access has a localized landmark and three unchanged targets in all six languages", () => {
  for (const locale of LOCALES) {
    const html = renderToStaticMarkup(<NotificationJumpLinks locale={locale} labels={{ firebase: "Mobile", whatsapp: "WhatsApp", email: "VDS" }} />);
    expect(html.match(/aria-label="[^"]+"/g)).toHaveLength(1);
    expect(html).not.toContain(`aria-label="${locale}"`);
    expect(html.match(/href="#integration-channel-/g)).toHaveLength(3);
  }
});


test("the canonical Monitoring tab alone mounts both read-only status panels", () => {
  for (const search of ["", "?tab=ai-api", "?tab=login", "?tab=backups"]) {
    fixtures.search = search;
    const html = renderToStaticMarkup(<AdminIntegrations />);
    expect(html).not.toContain("Technical errors fixture");
    expect(html).not.toContain("Service trends fixture");
  }
  expect(fixtures.sentryRead).not.toHaveBeenCalled();
  expect(fixtures.posthogRead).not.toHaveBeenCalled();
  fixtures.search = "?tab=monitoring";
  const html = renderToStaticMarkup(<AdminIntegrations />);
  expect(html).toContain("Supervision");
  expect(html).toContain('id="integration-tab-monitoring" aria-controls="integration-panel-monitoring" aria-selected="true" tabindex="0"');
  expect(html).toContain("Technical errors fixture");
  expect(html).toContain("Service trends fixture");
  expect(html).not.toContain("Local model settings fixture");
  expect(html).not.toContain('id="integration-channel-firebase"');
  expect(fixtures.sentryRead).toHaveBeenCalledOnce();
  expect(fixtures.posthogRead).toHaveBeenCalledOnce();
});

test("the defense watch tab is reachable and the agriculture tab is gone", () => {
  expect(resolveIntegrationTab("?tab=defense")).toBe("defense");
  expect(resolveIntegrationTab("?tab=agriculture")).toBe("channels");
  fixtures.search = "tab=defense";
  const html = renderToStaticMarkup(<AdminIntegrations />);
  expect(html).toContain('id="integration-tab-defense" aria-controls="integration-panel-defense" aria-selected="true"');
  expect(html).not.toContain('id="integration-tab-agriculture"');
});

