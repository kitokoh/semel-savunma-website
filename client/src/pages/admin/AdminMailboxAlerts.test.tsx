import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Router } from "wouter";
import AdminMailboxAlerts from "./AdminMailboxAlerts";

vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: "fr" }) }));
vi.mock("@/_core/trpc", () => ({ trpc: { mailbox: { inboxNotices: {
  useQuery: () => ({ data: { generation: 123, info: 50, contact: 10 } }),
} } } }));
vi.mock("./mailbox-alerts-sound", () => ({
  supportsMailboxSound: () => true, mailboxSoundReady: () => false,
  unlockMailboxSound: vi.fn(), playMailboxSound: vi.fn(),
}));

test("renders an accessible admin mailbox bell in a quiet, unarmed state", () => {
  const html = renderToStaticMarkup(<Router ssrPath="/admin"><AdminMailboxAlerts adminId="test-admin" /></Router>);
  expect(html).toContain('aria-label="Notifications"');
  expect(html).toContain('aria-live="polite"');
  expect(html).toContain('aria-pressed="false"');
  expect(html).toContain("Activer le son");
  expect(html).toContain('href="/admin/mailbox"');
  expect(html).not.toContain("Nouveaux e-mails");
});
