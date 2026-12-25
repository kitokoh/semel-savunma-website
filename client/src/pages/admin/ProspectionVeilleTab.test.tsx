import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import type { Locale } from "@/i18n/dictionary";
import { VEILLE_CATEGORY_IDS, ProspectionVeilleContent } from "./ProspectionVeilleTab";

const ROWS = VEILLE_CATEGORY_IDS.map((category, i) => ({
  key: "k" + i, category, label: "Lien " + i, url: "https://example.org/" + i,
  description: "desc", visits: i, lastVisitAt: i ? "2026-12-20T10:00:00Z" : null, byUser: [],
}));

test("rend les six catégories, les liens cliquables et le formulaire d'ajout", () => {
  const html = renderToStaticMarkup(
    <ProspectionVeilleContent
      locale={"fr" as Locale}
      links={ROWS}
      history={[{ id: "v1", linkKey: "k0", userLabel: "Alice", visitedAt: "2026-12-20T10:00:00Z" }]}
      onVisit={() => {}}
      onAdd={() => {}}
    />,
  );
  for (const category of ["Commerce international et statistiques", "Appels d&#x27;offres et march\u00e9s publics", "Salons et foires", "Veille d\u00e9fense et industrie", "Organismes publiant des appels d&#x27;offres", "Autres outils utiles"]) {
    expect(html).toContain(category);
  }
  expect(html).toContain('href="https://example.org/0"');
  expect(html).toContain('target="_blank"');
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).toContain("Ajouter un lien");
  expect(html).toContain("Historique des visites");
  expect(html).toContain("Alice");
});

test("l'historique vide affiche un message et la page sans onAdd n'affiche pas le formulaire", () => {
  const html = renderToStaticMarkup(
    <ProspectionVeilleContent locale={"fr" as Locale} links={ROWS} history={[]} onVisit={() => {}} />,
  );
  expect(html).toContain("Aucune visite enregistr");
  expect(html).not.toContain("Ajouter un lien");
});
