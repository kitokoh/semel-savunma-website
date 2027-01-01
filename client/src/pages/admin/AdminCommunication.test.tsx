import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Router } from "wouter";
import AdminCommunication from "./AdminCommunication";

vi.mock("./AdminDashboard", () => ({ AdminShell: ({children}: {children: React.ReactNode}) => <main>{children}</main> }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale:"fr", t: () => "Communication" }) }));
vi.mock("@/_core/trpc", () => {
  const inert = { useMutation: () => ({ mutate:vi.fn(), reset:vi.fn(), error:null }) };
  return { trpc: {
    useUtils: () => ({ communication: { overview: { invalidate:vi.fn() } } }),
    communication: { overview: { useQuery: () => ({ data:{ canManage:false, plans:[], history:[] } }) },
      simulate: inert, plan: inert, setPlanState: inert, probe: inert, planProbe: inert, setScheduler: inert },
    greetings: { overview: { useQuery: () => ({ data:{ canManage:false, recipients:{ eligible:[], excluded:[], deduplicated:0, duplicates:0 } } }) },
      testCapture: inert },
  } };
});

test("protected Communication page presents every section and a disabled dry-run for a read-only admin", () => {
  const html = renderToStaticMarkup(<Router ssrPath="/admin/communication"><AdminCommunication/></Router>);
  for (const text of ["Modèles","Procédures","Planning","Tests","Historique","sans envoi automatique",
    "Simuler (sans envoi)","Seul le super-administrateur","Test interne fictif"]) expect(html).toContain(text);
  expect(html).toContain('disabled=""');
  expect(html).not.toMatch(/type="email"/);
});
