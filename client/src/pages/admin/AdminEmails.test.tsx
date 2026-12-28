import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import { buildEmailPreview } from "../../../../server/services/email-preview";
import { Router } from "wouter";
import AdminEmails from "./AdminEmails";

const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  failed: false,
  settings: { configured: true, enabled: true, recipient: "office@example.invalid" },
}));
vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ locale: model.locale, t: (k: keyof typeof DICTIONARIES.fr) => DICTIONARIES[model.locale][k] }),
}));
vi.mock("@/_core/trpc", () => ({ trpc: {
  admin: { emailPreview: { useQuery: () => ({ data: buildEmailPreview(), isSuccess: true }) } },
  quotes: { deliveryStatus: { useQuery: () => ({ data: model.settings, isError: model.failed }) } },
} }));
vi.mock("./AdminDashboard", () => ({ AdminShell: ({children}: {children: ReactNode}) => children }));
vi.mock("@/components/ui-kit", () => ({ EmptyState: () => null, Spinner: () => null }));

it.each(LOCALES)("previews six languages and reflects current quote routing in %s", locale => {
  model.locale = locale;
  const labels = DICTIONARIES[locale];
  model.failed = false;
  model.settings.configured = model.settings.enabled = true;
  const render = () => renderToStaticMarkup(<Router ssrPath="/admin/emails"><AdminEmails /></Router>);
  const html = render();
  expect(html).toContain(model.settings.recipient);
  expect(html).toContain("Українська");
  expect(html).toContain('lang="ar" dir="rtl"');
  expect(html).toContain('aria-pressed="true" lang="' + locale + '"');
  expect(html.match(/<section\b/g)).toHaveLength(6);
  expect(html + labels["ret.deliveryNote"]).not.toMatch(/resend|undefined/i);
  model.settings.enabled = false;
  expect(render()).toContain(labels["adm.quoteAlertsOff"]);
  expect(render()).not.toContain(model.settings.recipient);
  model.settings.configured = false;
  expect(render()).toContain(labels["adm.emailConfigVdsOff"]);
  model.failed = true;
  expect(render()).toContain(labels["adm.retry"]);
  expect(render()).not.toContain(labels["adm.emailConfigVdsOff"]);
});
