import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ProductZoom } from "./ProductZoom";

const labels = {
  title: "Examiner le visuel produit",
  close: "Fermer le zoom",
  zoomIn: "Zoom avant",
  zoomOut: "Zoom arrière",
  reset: "Réinitialiser",
  hint: "Glissez pour déplacer, molette pour zoomer, double-clic pour agrandir",
  zoomHint: "Cliquez pour agrandir",
};

const render = (src: string | null) =>
  renderToStaticMarkup(
    <ProductZoom src={src} alt="Pièce" category="mecanique" code="STK" labels={labels} />,
  );

test("le visuel porte une loupe au survol : le cadre est un bouton de zoom", () => {
  const html = render("/test.png");
  // Le bouton ouvre la visionneuse et porte le libellé de la loupe.
  expect(html).toContain('aria-label="Examiner le visuel produit"');
  expect(html).toContain("cursor-zoom-in");
  // L'indice « Cliquez pour agrandir » est là, comme sur la fiche d'origine.
  expect(html).toContain("Cliquez pour agrandir");
  // La photo est rendue dans son cadre commun.
  expect(html).toContain('src="/test.png"');
  expect(html).toContain("data-magnifiable");
  expect(html).toContain('aria-haspopup="dialog"');
});

test("sans photo, le cadre de secours s'affiche et il n'y a pas de loupe", () => {
  const html = render(null);
  expect(html).toContain("Pièce");
  expect(html).not.toContain("product-lens");
  expect(html).not.toContain("data-magnifiable");
  expect(html).not.toContain("<button");
  expect(html).not.toContain("Cliquez pour agrandir");
});
