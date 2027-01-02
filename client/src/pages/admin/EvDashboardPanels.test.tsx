import { renderToStaticMarkup } from "react-dom/server";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { EvDashboardSearch, EvIndicatorStrip, EvMailStatusPanel, EvReviewAction } from "./EvDashboardPanels";
import { EV_DASHBOARD_COPY, evCount, evDashboardCopy, evMailStatus, evReviewCount } from "./ev-dashboard-copy";

// Tableau de bord EV — tests ciblés du périmètre lot/ev-tableau.
const mock = vi.hoisted(() => ({
  locale: "fr",
  delivery: {
    data: undefined as { configured: boolean; recipient: string | null; enabled: boolean } | undefined,
    isLoading: true,
    isError: false,
    refetch: vi.fn(),
  },
}));

vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES, LOCALE_META } = await import("@/i18n/dictionary");
  return {
    useI18n: () => {
      const locale = mock.locale as keyof typeof DICTIONARIES;
      const dictionary = DICTIONARIES[locale] as Record<string, string>;
      return { locale, dir: LOCALE_META[locale].dir, t: (key: string) => dictionary[key] ?? key };
    },
  };
});
vi.mock("wouter", () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />,
}));
vi.mock("@/_core/trpc", () => ({
  trpc: { quotes: { deliveryStatus: { useQuery: () => mock.delivery } } },
}));

const copy = (locale: keyof typeof EV_DASHBOARD_COPY) => EV_DASHBOARD_COPY[locale];

afterEach(() => {
  mock.locale = "fr";
  mock.delivery = { data: undefined, isLoading: true, isError: false, refetch: vi.fn() };
});

describe("dictionnaire local du tableau de bord EV", () => {
  test("les six langues portent les mêmes clés, aucune valeur vide", () => {
    const reference = Object.keys(EV_DASHBOARD_COPY.fr).sort();
    for (const locale of LOCALES) {
      expect(Object.keys(EV_DASHBOARD_COPY[locale]).sort()).toEqual(reference);
      for (const [key, value] of Object.entries(EV_DASHBOARD_COPY[locale])) {
        expect(value.trim(), `${locale}.${key}`).toBeTruthy();
      }
    }
    expect(evDashboardCopy("fr")).toBe(EV_DASHBOARD_COPY.fr);
  });
});

describe("compteurs : jamais un zéro trompeur", () => {
  test("un échec de lecture reste un échec, même avec une valeur", () => {
    expect(evCount({ loading: false, error: true, value: 4 })).toEqual({ state: "error" });
    expect(evCount({ loading: true, error: false, value: 0 })).toEqual({ state: "loading" });
    expect(evCount({ loading: false, error: false, value: 7 })).toEqual({ state: "ready", value: 7 });
  });

  test("Examiner additionne demandes jamais lues et commandes à revoir", () => {
    expect(evReviewCount({ statsLoading: false, statsError: false, newQuotes: 2, submittedOrders: 1 })).toEqual({ state: "ready", value: 3 });
    expect(evReviewCount({ statsLoading: false, statsError: false, newQuotes: 0, submittedOrders: 0 })).toEqual({ state: "ready", value: 0 });
    expect(evReviewCount({ statsLoading: false, statsError: true, newQuotes: 2, submittedOrders: 1 })).toEqual({ state: "error" });
    expect(evReviewCount({ statsLoading: true, statsError: false, newQuotes: 0, submittedOrders: 0 })).toEqual({ state: "loading" });
  });

  test("état du courrier : la lecture dit configuration ou échec", () => {
    expect(evMailStatus({ loading: true, error: false })).toBe("loading");
    expect(evMailStatus({ loading: false, error: true, configured: true })).toBe("error");
    expect(evMailStatus({ loading: false, error: false, configured: true })).toBe("configured");
    expect(evMailStatus({ loading: false, error: false, configured: false })).toBe("notConfigured");
  });
});

describe("quatre indicateurs compacts", () => {
  test("chaque ligne porte son libellé traduit, son compteur et sa destination", () => {
    mock.locale = "fr";
    const html = renderToStaticMarkup(
      <EvIndicatorStrip
        locale="fr"
        items={[
          { key: "adm.newQuotes", label: "Demandes non lues", count: { state: "ready", value: 2 }, href: "/admin/talepler", accent: true },
          { key: "adm.ordersToReview", label: "commande(s) à examiner", count: { state: "ready", value: 0 }, href: "/admin/siparisler", accent: false },
          { key: "adm.openOrders", label: "Commandes ouvertes", count: { state: "loading" }, href: "/admin/siparisler", accent: false },
          { key: "adm.totalQuotes", label: "Demandes totales", count: { state: "error" }, href: "/admin/talepler", accent: false },
        ]}
      />,
    );
    expect(html.match(/href="\/admin\/(?:talepler|siparisler)"/g)).toHaveLength(4);
    expect(html).toContain('aria-label="Indicateurs du tableau de bord"');
    expect(html).toContain("Demandes non lues");
    expect(html).toContain(">2<");
    expect(html).toContain(copy("fr").reviewError);
    expect(html).toContain("animate-pulse");
    // Le compteur en échec et celui en chargement ne publient aucun chiffre.
    expect(html.match(/>\d+</g)).toEqual([">2<", ">0<"]);
  });

  test("l'état vide d'un indicateur n'est pas un chiffre", () => {
    const html = renderToStaticMarkup(
      <EvIndicatorStrip
        locale="fr"
        items={[{ key: "adm.openOrders", label: "Commandes ouvertes", count: { state: "ready", value: 0 }, href: "/admin/siparisler", accent: false }]}
      />,
    );
    expect(html).toContain(">0<");
  });
});

describe("cinquième action Examiner", () => {
  const base = { locale: "fr" as const, statsLoading: false, statsError: false };

  test("avec des commandes à revoir, elle mène aux commandes et porte le compteur", () => {
    const html = renderToStaticMarkup(<EvReviewAction {...base} newQuotes={2} submittedOrders={3} />);
    expect(html).toContain('href="/admin/siparisler"');
    expect(html).toContain("Examiner");
    expect(html).toContain(">5<");
    expect(html).not.toContain(copy("fr").reviewEmpty);
  });

  test("sans commande à revoir mais avec des demandes, elle mène aux demandes", () => {
    const html = renderToStaticMarkup(<EvReviewAction {...base} newQuotes={4} submittedOrders={0} />);
    expect(html).toContain('href="/admin/talepler"');
    expect(html).toContain(">4<");
  });

  test("compteur nul : état vide, aucune destination", () => {
    const html = renderToStaticMarkup(<EvReviewAction {...base} newQuotes={0} submittedOrders={0} />);
    expect(html).toContain(copy("fr").reviewEmpty);
    expect(html).not.toContain("href=");
  });

  test("échec de lecture : état d'échec, pas de destination ni de zéro", () => {
    const html = renderToStaticMarkup(<EvReviewAction {...base} statsError newQuotes={0} submittedOrders={0} />);
    expect(html).toContain(copy("fr").reviewError);
    expect(html).not.toContain("href=");
    expect(html).not.toContain(copy("fr").reviewEmpty);
  });

  test("chargement : ni zéro, ni destination", () => {
    const html = renderToStaticMarkup(<EvReviewAction {...base} statsLoading newQuotes={0} submittedOrders={0} />);
    expect(html).toContain(copy("fr").reviewPending);
    expect(html).not.toContain("href=");
  });
});

describe("état du courrier : panneau replié", () => {
  test("replié par défaut : le contenu n'est pas monté, aucune lecture demandée", () => {
    const html = renderToStaticMarkup(<EvMailStatusPanel locale="fr" />);
    expect(html).toContain("<details");
    expect(html).not.toMatch(/<details[^>]*\bopen\b/);
    expect(html).toContain(copy("fr").mailToggle);
    expect(html).not.toContain(copy("fr").mailConfigured);
    expect(html).not.toContain(copy("fr").mailNotConfigured);
  });

  test("la recherche en tête annonce son champ", () => {
    const html = renderToStaticMarkup(<EvDashboardSearch locale="fr" />);
    expect(html).toContain(copy("fr").searchTitle);
    expect(html).toContain(copy("fr").searchHint);
  });
});
