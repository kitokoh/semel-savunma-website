import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import SentryMonitoringPanel, { type SentryMonitoringPanelProps } from "./SentryMonitoringPanel";

const fixture = vi.hoisted(() => ({ locale: "fr" }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: fixture.locale }) }));

const handlers = { saveDsn: vi.fn(), clear: vi.fn(), setEnabled: vi.fn(), preview: vi.fn(), sendSynthetic: vi.fn() };
const base = { canManage: true, configured: false, runtimeAllowed: false, armed: false, enabled: false, dailyCap: 30 };
function render(status?: SentryMonitoringPanelProps["status"]) {
  return renderToStaticMarkup(<SentryMonitoringPanel {...handlers} status={status} />);
}

test("server-off UI masks DSN, distinguishes local preview and blocks delivery buttons", () => {
  const html = render(base);
  expect(html).toContain("Envoi bloqué par la configuration du serveur.");
  expect(html).toContain('type="password"');
  expect(html).not.toContain("private.example.test");
  expect(html).toMatch(/<button[^>]* disabled=""[^>]*>Activer l’envoi<\/button>/);
  expect(html).toMatch(/<button(?![^>]*disabled)[^>]*>Aperçu local<\/button>/);
  expect(html).toMatch(/<button[^>]* disabled=""[^>]*>Envoyer un signal fictif/);
  expect(handlers.sendSynthetic).not.toHaveBeenCalled();
});

test("ordinary admins only see privacy explanation; an armed config can be turned off even when server egress is blocked", () => {
  const restricted = render({ ...base, canManage: false });
  expect(restricted).toContain("Réservé au super-administrateur.");
  expect(restricted).not.toContain('type="password"');
  expect(restricted).not.toContain("Envoyer un signal fictif");
  const owner = render({ ...base, configured: true, armed: true });
  expect(owner).toMatch(/<button(?![^>]*disabled)[^>]*>Désactiver l’envoi<\/button>/);
});
