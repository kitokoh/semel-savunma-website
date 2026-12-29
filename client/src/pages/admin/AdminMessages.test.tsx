import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { Router } from "wouter";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import AdminMessages from "./AdminMessages";

const state = vi.hoisted(() => ({
  locale: "fr" as Locale,
  reviewUrl: "https://g.page/r/semel-test/review" as string | undefined,
  reviews: [
    {
      id: "rev-1",
      productCode: "P-100",
      productName: "Pièce Test",
      authorName: "Client Historique",
      email: "client@example.test",
      rating: 4,
      body: "Ancien avis conservé.",
      status: "hidden",
      createdAt: "2026-01-10T10:00:00.000Z",
    },
    {
      id: "rev-2",
      productCode: "P-200",
      productName: "Pièce Ancienne",
      authorName: "Client Legacy",
      email: "legacy@example.test",
      rating: 5,
      body: "Avis anciennement publié.",
      status: "published",
      createdAt: "2026-01-11T10:00:00.000Z",
    },
  ],
}));

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ locale: state.locale, t: (k: keyof typeof DICTIONARIES.fr) => DICTIONARIES[state.locale][k] }),
}));
vi.mock("./AdminDashboard", () => ({ AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock("@/components/ui-kit", () => ({ EmptyState: () => null, Spinner: () => null, StatusPill: () => null }));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ admin: { analytics: { invalidate: vi.fn() } } }),
    cms: {
      publicSettings: {
        useQuery: () => ({
          data: state.reviewUrl ? { "reviews.googleUrl": state.reviewUrl } : {},
          isSuccess: true,
        }),
      },
    },
    admin: {
      reviews: { useQuery: () => ({ data: state.reviews, isSuccess: true, isLoading: false, isError: false, refetch: vi.fn() }) },
      transfers: { useQuery: () => ({ data: [], isSuccess: true, isLoading: false, isError: false, refetch: vi.fn() }) },
      newsletter: { useQuery: () => ({ data: [], isSuccess: true, isLoading: false, isError: false, refetch: vi.fn() }) },
      setReviewStatus: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
      setTransferStatus: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    },
  },
}));

beforeEach(() => {
  state.locale = "fr";
  state.reviewUrl = "https://g.page/r/semel-test/review";
});

test("renders unified workspace nav, verified Google invitation, and read-only historical archive without publish button", () => {
  const html = renderToStaticMarkup(<Router ssrPath="/admin/communication?tab=channels"><AdminMessages /></Router>);
  expect(html).toContain('href="/admin/communication"');
  expect(html).toContain('aria-current="page"');
  expect(html).toContain("Invitations aux avis externes");
  expect(html).toContain("https://g.page/r/semel-test/review");
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).toContain("Copier l\u2019invitation");
  expect(html).toContain("Archives historiques");
  expect(html).toContain("Archiver (masquer)");
  expect(html).not.toContain(DICTIONARIES.fr["adm.publish"]);
});

test("rejects unverified external review URLs and links to Settings", () => {
  state.reviewUrl = "https://evil.example/fake-review";
  const html = renderToStaticMarkup(<Router ssrPath="/admin/communication?tab=channels"><AdminMessages /></Router>);
  expect(html).not.toContain("evil.example");
  expect(html).toContain('href="/admin/reglages"');
  expect(html).not.toContain("Copier l\u2019invitation");
});

test("renders review invitations in all 6 locales", () => {
  for (const locale of LOCALES) {
    state.locale = locale;
    const html = renderToStaticMarkup(<Router ssrPath="/admin/communication?tab=channels"><AdminMessages /></Router>);
    expect(html).toContain('id="review-invites-heading"');
    expect(html).toContain("https://g.page/r/semel-test/review");
  }
});
