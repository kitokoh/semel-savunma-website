import { describe, expect, it } from "vitest";
import {
  extraireNsn,
  extraireNsnColle,
  lirePageProduit,
  nettoyerNom,
  slugifyPlateforme,
} from "./kkairis-parite";

// Extraits réels d'une page produit kkairis.com (relevés le 2026-12-21) :
// la fiche 2530-00-735-4233 et la fiche 1015-01-145-6332.
const PAGE_NORMALE = `
<meta property="og:description" content="NSN: 2530-00-735-4233 NSN FLAT: 2530007354233 Part Number: 8351694 Suitable for use with FDCV, M-109/M-110 (Kairis Parts is a Certified Supplier. Please place your order or ask for a quote.)" />
<meta property="og:image" content="https://kkairis.com/wp-content/uploads/2019/05/2530-00-735-4233.jpg" />
<h1 class="product_title entry-title">BODY, VALVE 2530-00-735-4233</h1>
<span class="posted_in">Category: <a href="https://kkairis.com/product-category/fdcv-m109-m110/" rel="tag">M109 A1, A2 / M110 A1, A2</a></span>
`;

const PAGE_MULTI = `
<meta property="og:description" content="ARMATURE AND BRAKE ASSEMBLY NSN: 1015-01-145-6332 NSN Flat: 1015011456332 Part Number: 5703513, 10934063, 7973701, 9338066, 5309-2, 5703513 Suitable for use with M48A5 MOLF, M48A5/M60A1, LEO1 A5" />
<meta property="og:image" content="https://kkairis.com/wp-content/uploads/2019/products1/Kkairis-Depot-NSN-1015-01-145-6332.jpg" />
<h1 class="product_title entry-title">ARMATURE AND BRAKE ASSEMBLY 1015-01-145-6332</h1>
<span class="sku">A10023</span>
<span class="posted_in">Categories: <a href="https://kkairis.com/product-category/leo-1a5/" rel="tag">LEO 1A5</a>, <a href="https://kkairis.com/product-category/m48a5-m60-molf/" rel="tag">M48A5 / M60 / MOLF</a></span>
`;

describe("lecture d'une page produit kkairis", () => {
  it("relève NSN, P/N, catégorie et photo de la fiche", () => {
    const p = lirePageProduit(PAGE_NORMALE, "https://kkairis.com/product/body-valve-2530-00-735-4233/");
    expect(p).not.toBeNull();
    expect(p!.nsn).toBe("2530-00-735-4233");
    expect(p!.partNumber).toBe("8351694");
    expect(p!.categories).toEqual(["M109 A1, A2 / M110 A1, A2"]);
    expect(p!.image).toBe("https://kkairis.com/wp-content/uploads/2019/05/2530-00-735-4233.jpg");
    expect(p!.name).toBe("BODY, VALVE");
  });

  it("garde toutes les catégories d'une fiche multi-plateformes et son SKU", () => {
    const p = lirePageProduit(PAGE_MULTI, "https://kkairis.com/product/armature-and-brake-assembly-nsn1015-01-145-6332/");
    expect(p!.categories).toEqual(["LEO 1A5", "M48A5 / M60 / MOLF"]);
    expect(p!.sku).toBe("A10023");
    expect(p!.partNumber).toContain("5703513");
  });

  it("ne prend pas les menus de navigation pour les catégories de la fiche", () => {
    const html = PAGE_NORMALE + `<nav><a href="https://kkairis.com/product-category/hummer/">Hummer</a></nav>`;
    const p = lirePageProduit(html, "https://kkairis.com/product/body-valve-2530-00-735-4233/");
    expect(p!.categories).toEqual(["M109 A1, A2 / M110 A1, A2"]);
  });

  it("renvoie null si la page ne porte ni titre ni nom", () => {
    expect(lirePageProduit("<html><body></body></html>", "https://kkairis.com/product/x/")).toBeNull();
  });
});

describe("NSN et libellés", () => {
  it("reconnaît le NSN OTAN et le NSN collé", () => {
    expect(extraireNsn("NSN: 2530-00-735-4233")).toBe("2530-00-735-4233");
    expect(extraireNsn("body-valve-2530-00-735-4233")).toBe("2530-00-735-4233");
    expect(extraireNsn("sans référence")).toBeNull();
    expect(extraireNsnColle("NSN Flat: 0021548406")).toBe("0021548406");
    expect(extraireNsnColle("nsn0005454906")).toBe("0005454906");
  });

  it("retire le suffixe du site et le NSN du libellé", () => {
    expect(nettoyerNom("BODY, VALVE 2530-00-735-4233 - Kairis military parts", "2530-00-735-4233")).toBe(
      "BODY, VALVE",
    );
    expect(nettoyerNom("ARMATURE AND BRAKE ASSEMBLY 1015-01-145-6332", "1015-01-145-6332")).toBe(
      "ARMATURE AND BRAKE ASSEMBLY",
    );
    expect(nettoyerNom("NSN: 6240-12-165-5766", "6240-12-165-5766")).toBe("6240-12-165-5766");
  });

  it("slugifie un libellé de plateforme kkairis", () => {
    expect(slugifyPlateforme("M109 A1, A2 / M110 A1, A2")).toBe("m109-a1-a2-m110-a1-a2");
    expect(slugifyPlateforme("M/S 290GDT")).toBe("m-s-290gdt");
    expect(slugifyPlateforme("Hummer / HMMWV")).toBe("hummer-hmmwv");
  });
});
