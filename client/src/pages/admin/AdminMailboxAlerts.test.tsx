import { renderToStaticMarkup } from "react-dom/server";
import { Router } from "wouter";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import AdminMailboxAlerts, { mailboxNoticeStatus } from "./AdminMailboxAlerts";
import { mailboxAlertDetails } from "./alert-detail";

const fixture = vi.hoisted(() => ({
  locale: "fr" as (typeof LOCALES)[number],
  soundSupported: true,
  notices: {
    data: undefined as { generation: number; info: number; contact: number } | null | undefined,
    isError: false,
    fetchStatus: "idle" as "idle" | "fetching" | "paused",
    isFetching: false,
    refetch: vi.fn(),
  },
  playSound: vi.fn(),
  unlockSound: vi.fn(),
}));

vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: fixture.locale }) }));
vi.mock("@/_core/trpc", () => ({ trpc: { mailbox: { inboxNotices: { useQuery: () => fixture.notices } } } }));
vi.mock("./mailbox-alerts-sound", () => ({
  supportsMailboxSound: () => fixture.soundSupported, mailboxSoundReady: () => false,
  unlockMailboxSound: fixture.unlockSound, playMailboxSound: fixture.playSound,
}));

function render() {
  return renderToStaticMarkup(<Router ssrPath="/admin"><AdminMailboxAlerts adminId="test-admin" /></Router>);
}
const sample = { generation: 123, info: 50, contact: 10 };

beforeEach(() => {
  fixture.locale = "fr";
  fixture.soundSupported = true;
  fixture.notices.data = undefined;
  fixture.notices.isError = false;
  fixture.notices.fetchStatus = "idle";
  fixture.notices.isFetching = false;
  vi.clearAllMocks();
});

describe("authorized Mailbox notification disclosure", () => {
  test("one accessible bell before the first baseline; never says no unread just because loading", () => {
    fixture.notices.data = sample;
    const html = render();
    expect(html.match(/aria-label="Notifications Mailbox"/g)).toHaveLength(1);
    const description = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(description).toBeTruthy();
    expect(html).toContain(`id="${description}"`);
    expect(html).toContain("Vérification des notifications…");
    expect(html).not.toContain("Aucune alerte non lue");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("Activer le son");
    expect(html).toContain("Tester le son dans cet onglet");
    expect(html).toContain('href="/admin/communication"');
    expect(html).not.toContain("Marquer les alertes comme lues");
    expect(fixture.playSound).not.toHaveBeenCalled();
    expect(fixture.unlockSound).not.toHaveBeenCalled();
  });

  test("unconfigured stays visible, includes settings and retry, does not claim inbox is empty", () => {
    fixture.notices.data = null;
    const html = render();
    expect(html.match(/aria-label="Notifications Mailbox"/g)).toHaveLength(1);
    expect(html).toContain("pas configurées");
    expect(html).toContain("Réessayer la vérification");
    expect(html).toContain('href="/admin/integrations"');
    expect(html).not.toContain("Aucune alerte non lue");
    expect(fixture.notices.refetch).not.toHaveBeenCalled();
  });

  test.each(["error", "paused"])("failure state %s suppresses stale badge and offers a retry", failure => {
    fixture.notices.data = sample;
    if (failure === "error") fixture.notices.isError = true;
    else fixture.notices.fetchStatus = "paused";
    const html = render();
    expect(html).toContain('aria-label="Notifications Mailbox"');
    expect(html).toContain("Impossible de vérifier");
    expect(html).toContain("Réessayer la vérification");
    expect(html).not.toContain("Marquer les alertes comme lues");
    expect(html).not.toContain("min-w-5 rounded-full bg-brand");
    expect(html).not.toContain("Aucune alerte non lue");
    expect(html).not.toContain('href="/admin/integrations"');
  });

  test("all six locales retain a visible independent summary and logical narrow-screen panel edges", () => {
    const names = new Set<string>();
    for (const locale of LOCALES) {
      fixture.locale = locale;
      fixture.soundSupported = false;
      fixture.notices.data = null;
      const html = render();
      const summary = html.match(/<summary[^>]+aria-label="([^"]+)"/);
      expect(summary?.[1]).toBeTruthy();
      names.add(summary![1]);
      expect(html).toContain("absolute start-3 end-3 top-full");
      expect(html).toContain("max-h-[min(70dvh,26rem)]");
      expect(html).toContain("sm:start-auto sm:end-[-3rem]");
      expect(html).not.toContain('aria-pressed=');
    }
    expect(names.size).toBe(6);
  });
});

test("query status distinguishes known zero, unfetched signal, disconnected stale data, and resumed baseline", () => {
  expect(mailboxNoticeStatus(fixture.notices)).toBe("pending");
  expect(mailboxNoticeStatus({ ...fixture.notices, data: sample })).toBe("pending");
  const zero = { generation: 123, info: 0, contact: 0 };
  expect(mailboxNoticeStatus({ ...fixture.notices, data: zero }, zero)).toBe("ready");
  expect(mailboxNoticeStatus({ ...fixture.notices, data: sample, isError: true }, sample)).toBe("disconnected");
  expect(mailboxNoticeStatus({ ...fixture.notices, data: sample, fetchStatus: "paused" }, sample)).toBe("disconnected");
  expect(mailboxNoticeStatus({ ...fixture.notices, data: sample }, sample)).toBe("ready");
});

describe("détail utile des alertes Mailbox", () => {
  test("zéro alerte : le détail reste lisible et ne promet aucun lien de boîte", () => {
    const zero = { generation: 123, info: 0, contact: 0 };
    expect(mailboxAlertDetails(zero)).toEqual([]);
    expect(render()).not.toContain("Détail de l’alerte");
  });

  test("35 alertes : origine, sujet autorisé, date, statut, lien précis et aperçu", () => {
    fixture.notices.data = { generation: 123, info: 30, contact: 5 };
    const html = render();
    for (const text of [
      "Détail de l’alerte", "Origine", "Boîte Mailbox · compteur du serveur", "Sujet autorisé",
      "Relevé des boîtes Info et Contact", "Date", "Statut", "Non lue", "Lien précis",
      "Aperçu avant ouverture", "Compteurs non lus : Info 30, Contact 5.",
      "Ouvrir la boîte info", "Ouvrir la boîte contact",
    ]) expect(html).toContain(text);
    expect(html).toContain("/admin/communication?tab=mailbox&amp;account=info");
    expect(html).toContain("/admin/communication?tab=mailbox&amp;account=contact");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("<form");
  });

  test("une seule boîte non lue ne propose que son propre lien (séparation des comptes)", () => {
    fixture.notices.data = { generation: 123, info: 0, contact: 4 };
    const html = render();
    expect(html).toContain("Ouvrir la boîte contact");
    expect(html).not.toContain("account=info");
    expect(html).not.toContain("Ouvrir la boîte info");
  });

  test("changement de compte : chaque compte garde son propre relevé et son propre lien", () => {
    fixture.notices.data = { generation: 123, info: 2, contact: 0 };
    const first = render();
    expect(first).toContain("Compteurs non lus : Info 2, Contact 0.");
    fixture.notices.data = { generation: 124, info: 0, contact: 9 };
    const second = render();
    expect(second).toContain("Compteurs non lus : Info 0, Contact 9.");
    expect(second).not.toContain("account=info");
    expect(second).toContain("account=contact");
    expect(first).not.toBe(second);
  });

  test("erreur réseau : aucun détail, aucun lien de boîte, seulement le réessai", () => {
    fixture.notices.data = sample;
    fixture.notices.isError = true;
    const html = render();
    expect(html).toContain("Impossible de vérifier les nouvelles notifications");
    expect(html).toContain("Réessayer la vérification");
    expect(html).not.toContain("Détail de l’alerte");
    expect(html).not.toContain("tab=mailbox&amp;account=");
    expect(html).not.toContain("Aperçu avant ouverture");
  });

  test("les six langues gardent un détail et un aperçu propres à chacune", () => {
    const details = new Set<string>();
    const previews = new Set<string>();
    for (const locale of LOCALES) {
      fixture.locale = locale;
      fixture.notices.data = { generation: 123, info: 3, contact: 0 };
      const html = render();
      const label = /aria-expanded="false"[^>]*>(.*?)<\/button>/s.exec(html)?.[1] ?? "";
      details.add(label.replace(/<[^>]+>/g, ""));
      previews.add(/Unread counters: Info 3|Compteurs non lus : Info 3|Okunmamış sayaçlar: Info 3|العدّادات غير المقروءة: Info 3|Непрочитанные счётчики: Info 3|Непрочитані лічильники: Info 3/.exec(html)?.[0] ?? "");
    }
    expect(details.size).toBe(6);
    expect(previews.size).toBe(6);
  });

  test("le panneau ne déborde pas aux deux largeurs demandées", () => {
    fixture.notices.data = { generation: 123, info: 3, contact: 0 };
    const html = render();
    expect(html).toContain("absolute start-3 end-3 top-full");
    expect(html).toContain("max-h-[min(70dvh,26rem)]");
    expect(html).toContain("sm:start-auto sm:end-[-3rem]");
  });
});