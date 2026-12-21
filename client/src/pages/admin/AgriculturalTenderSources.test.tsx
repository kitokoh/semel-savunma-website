import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import AgriculturalTenderSources from "./AgriculturalTenderSources";

const officialLinks = [
  "https://www.inrae.fr/achats",
  "https://www.gov.uk/government/organisations/department-for-environment-food-rural-affairs/about/procurement",
  "https://nda.gov.za/index.php/tenders/current-tenders",
  "https://arc.agric.za/Pages/Tenders.aspx",
  "https://kilimo.go.ke/tenders-for-state-department-for-agriculture/",
  "https://iica.int/es/bidss/",
  "https://www.fpacbc.usda.gov/about/doing-business-us",
  "https://www.indap.gob.cl/compras-publicas",
  "https://www.philmech.gov.ph/?page=bidding",
  "https://www.fao.org/unfao/procurement/en",
  "https://www.boamp.fr/pages/donnees-ouvertes-et-api/",
  "https://www.gov.uk/government/publications/open-contracting",
  "https://canadabuys.canada.ca/en/procurement-and-contracting-data",
];

test("every language exposes the same ten regional sources and three separate general portals", () => {
  const headings = new Set<string>();
  for (const locale of LOCALES) {
    const html = renderToStaticMarkup(<AgriculturalTenderSources locale={locale} />);
    expect(html).toContain("TED");
    expect([...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1])).toEqual(officialLinks);
    expect(html.match(/<h5\b/g)).toHaveLength(5);
    expect(html.match(/target="_blank" rel="noopener noreferrer"/g)).toHaveLength(officialLinks.length);
    expect(html).not.toMatch(/<form|<input|<button|mailto:|tel:|<script|<img/);
    headings.add(html.match(/<h4[^>]+>([^<]+)<\/h4>/)?.[1] ?? "");
  }
  expect(headings.size).toBe(6);
});

test("manual sources are visibly not connected or monitored and make no tender-level eligibility assumption", () => {
  const html = renderToStaticMarkup(<AgriculturalTenderSources locale="fr" />);
  expect(html).toContain("Consultation manuelle · non connectée");
  expect(html).toContain("aucun résultat n’est importé");
  expect(html).toContain("Vérifiez la catégorie, la date limite et les conditions d’éligibilité");
  expect(html).toContain("ne déclenchent aucune alerte");
  expect(html).toContain("<details");
  expect(html).toContain("Portails généraux · consultation manuelle");
  expect(html).toContain("Ces portails ne sont pas limités à l’agriculture.");
});
