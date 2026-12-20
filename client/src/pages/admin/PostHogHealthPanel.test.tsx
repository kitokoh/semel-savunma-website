import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import PostHogHealthPanel, { canEnablePostHogHealth } from "./PostHogHealthPanel";

const fixture = vi.hoisted(() => ({locale:"fr"}));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => fixture }));
const configured = { permitted:true, configured:true, enabled:false, region:"eu", revision:"b26eaed2-3a08-488a-8b43-298241de8430", canManage:true, last:null } as const;
const props = { refresh:vi.fn(), configure:vi.fn(), setEnabled:vi.fn() };
afterEach(() => { fixture.locale="fr"; vi.clearAllMocks(); });

test("new/default state shows no activation action when the server gate is off", () => {
  const html=renderToStaticMarkup(<PostHogHealthPanel {...props} status={{...configured,permitted:false,configured:false}}/>);
  expect(html).toContain("En attente de configuration serveur");
  expect(html).toContain("Enregistrer sans activer");
  expect(html).not.toContain("Activer l’envoi du pouls");
  expect(html).not.toContain("title=\"Unauthorized");
  expect(props.configure).not.toHaveBeenCalled();
  expect(props.setEnabled).not.toHaveBeenCalled();
});

test("admin can inspect status, but only super-admin gets a secret input and off/on controls", () => {
  const html=renderToStaticMarkup(<PostHogHealthPanel {...props} status={{...configured,enabled:true,canManage:false}}/>);
  expect(html).toContain("Activé");
  expect(html).not.toContain('type="password"');
  expect(html).not.toContain("Désactiver l’envoi");
  expect(html).not.toContain("Activer l’envoi du pouls");
});

test("activation is disabled until both required choices, valid setup and a saved configuration", () => {
  expect(canEnablePostHogHealth(configured,false,false,true)).toBe(false);
  expect(canEnablePostHogHealth(configured,false,true,false)).toBe(false);
  expect(canEnablePostHogHealth(configured,true,true,true)).toBe(false);
  expect(canEnablePostHogHealth({...configured,permitted:false},false,true,true)).toBe(false);
  expect(canEnablePostHogHealth({...configured,canManage:false},false,true,true)).toBe(false);
  expect(canEnablePostHogHealth(configured,false,true,true)).toBe(true);
  const html=renderToStaticMarkup(<PostHogHealthPanel {...props} status={configured}/>);
  expect(html).toContain("du serveur");
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Activer l’envoi du pouls/);
  expect(html).not.toContain("phc_fixture_");
});

test("existing results are described as unverified HTTP acceptance, all six locales render, no implicit action", () => {
  for (const locale of LOCALES) {
    fixture.locale=locale;
    const html=renderToStaticMarkup(<PostHogHealthPanel {...props} status={{...configured,enabled:true,
      last:{at:"2026-12-20T09:00:00Z",result:"http_accepted"}}}/>);
    expect(html).toContain('dateTime="2026-12-20T09:00:00Z"');
    expect(html).toContain("PostHog");
    expect(html).toContain("HTTP");
  }
  expect(props.refresh).not.toHaveBeenCalled();
  expect(props.configure).not.toHaveBeenCalled();
});
