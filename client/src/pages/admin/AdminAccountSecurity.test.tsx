import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Router } from "wouter";
import type { ReactNode } from "react";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import AdminAccountMenu from "./AdminAccountMenu";
import AdminAccountSecurity from "./AdminAccountSecurity";

const state = vi.hoisted(() => ({
  locale: "fr" as Locale,
  changePasswordMutation: vi.fn(),
}));
vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return { useI18n: () => ({
    locale: state.locale,
    t: (key: keyof typeof DICTIONARIES.fr) => DICTIONARIES[state.locale][key],
    setLocale: vi.fn(),
  }) };
});
vi.mock("@/_core/trpc", () => {
  const inert = () => ({ isPending: false, mutateAsync: vi.fn(), mutate: vi.fn(), reset: vi.fn() });
  return {
    trpc: {
      auth: { changePassword: { useMutation: (options: unknown) => {
        state.changePasswordMutation(options);
        return { isPending: false, mutateAsync: vi.fn(), reset: vi.fn() };
      } } },
      emailChange: {
        request: { useMutation: inert },
        confirm: { useMutation: inert },
        status: { useQuery: () => ({ data: null, isLoading: false }) },
      },
    },
  };
});

const admin = { name: "Synthetic account", email: "office@example.invalid", role: "admin" };
const props = { onLogout: async () => {}, onCookies: () => {}, onSecurity: () => {} };
const renderMenu = (content: ReactNode) => renderToStaticMarkup(<Router hook={() => ["/admin/mailbox", () => {}]}>{content}</Router>);

test("the account menu preserves existing controls in six languages and exposes the security action only to admins", () => {
  for (const locale of LOCALES) {
    state.locale = locale;
    const d = DICTIONARIES[locale];
    const authorized = renderMenu(<AdminAccountMenu user={admin} {...props} />);
    const denied = renderMenu(<AdminAccountMenu user={{ ...admin, role: "user" }} {...props} />);
    for (const html of [authorized, denied]) {
      expect(html).toContain(d["footer.cookies"]);
      expect(html).toContain(d["lang.label"]);
      expect(html).toContain(d["nav.logout"]);
      expect(html).not.toContain("/hesabim/profil");
    }
    expect(authorized).toContain(d["profile.change"]);
    expect(denied).not.toContain(d["profile.change"]);
    expect(renderMenu(<AdminAccountMenu user={admin} onLogout={props.onLogout} onCookies={props.onCookies} />))
      .not.toContain(d["profile.change"]);
  }
});

test("native dialog displays read-only self identity and contains only two protected password input fields", () => {
  for (const locale of LOCALES) {
    state.locale = locale;
    const d = DICTIONARIES[locale];
    const html = renderToStaticMarkup(<AdminAccountSecurity name={admin.name} email={admin.email} onDismiss={() => {}} />);
    const title = html.match(/<dialog aria-labelledby="([^"]+)"/)?.[1];
    expect(title).toBeTruthy();
    expect(html).toContain('id="' + title + '"');
    expect(html).toContain(d["profile.title"]);
    expect(html).toContain(d["cms.close"]);
    expect(html).toContain(admin.email);
    expect(html).toContain('type="password"');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).toContain('autoComplete="new-password"');
    expect(html).toContain('minLength="8"');
    expect(html).toContain('method="post"');
    // Deux champs de mot de passe protégés + trois champs du changement
    // d'adresse (nouvelle adresse, confirmation, mot de passe actuel).
    expect(html.match(/<input /g)).toHaveLength(5);
    expect(html).not.toMatch(/passwordHash|<a |mailto:|resetToken|userId=/);
  }
  expect(state.changePasswordMutation).toHaveBeenLastCalledWith({ gcTime: 0 });
});
