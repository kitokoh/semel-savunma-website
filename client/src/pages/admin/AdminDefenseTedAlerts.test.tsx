import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { DefenseTedAlertBell } from "./AdminDefenseTedAlerts";

vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: "fr" }) }));
vi.mock("wouter", () => ({ Link: ({ children }: { children: ReactNode }) => <span>{children}</span> }));

test("la cloche affiche le texte français et le lien vers la veille", () => {
  const html = renderToStaticMarkup(
    <DefenseTedAlertBell adminId="adm-1" signal={{ count: 3, latest: 1 }} markSeen={() => {}} />,
  );
  expect(html).toContain("Alertes TED");
  expect(html).toContain("pièces détachées de défense");
  expect(html).toContain("Nouveaux avis TED à examiner : 3");
});
