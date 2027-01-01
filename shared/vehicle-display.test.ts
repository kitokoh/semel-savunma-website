import { describe, expect, it } from "vitest";
import {
  HERO_SLOTS_KEY,
  HERO_TILES,
  VEHICLES,
  defaultDisplay,
  heroLayout,
  heroMediaAddress,
  heroSlotsSchema,
  heroTiles,
  parseDisplay,
  parseSlots,
  serializeSlots,
  slotIsSet,
  slotOf,
} from "./vehicle-display";

// Recette du lot DN · Hero (contenu du site). Données fictives uniquement :
// des identifiants de véhicules du catalogue et des adresses d'exemple.
//
// Ce que ces tests prouvent, sans navigateur ni base :
// 1. « 3D seule » remplace bien le premier Hero (la bannière disparaît) ;
// 2. « Classique » restitue le rendu d'origine, à l'identique ;
// 3. les choix de cartes restent indépendants, et survivent à un aller-retour
//    d'enregistrement puis de relecture (rechargement) ;
// 4. une valeur historique de `showcase.vehicles` continue de se lire.

describe("hero — mode général", () => {
  it("3D seule remplace le premier Hero : la bannière disparaît", () => {
    const hero = { mode: "interactive" as const, featured: "m60" as const, enabled: [] };
    const layout = heroLayout(hero);
    expect(layout.explorer).toBe(true);
    expect(layout.replacesHero).toBe(true);
    expect(layout.classic).toBe(false);
    expect(layout.switchButton).toBe(false);
    expect(layout.stacked).toBe(false);
  });

  it("Classique restitue le rendu d'origine, sans véhicule ni bascule", () => {
    const hero = { mode: "classic" as const, featured: "m60" as const, enabled: [] };
    const layout = heroLayout(hero);
    expect(layout.explorer).toBe(false);
    expect(layout.replacesHero).toBe(false);
    expect(layout.classic).toBe(true);
    expect(layout.switchButton).toBe(false);
    expect(layout.stacked).toBe(false);
    expect(layout.media).toBeNull();
    expect(layout.featured.id).toBe("m60");
  });

  it("bascule et deux sections gardent la bannière, chacune à sa manière", () => {
    const both = heroLayout({ mode: "both", featured: "leo", enabled: [] });
    expect(both.classic).toBe(true);
    expect(both.switchButton).toBe(true);
    expect(both.explorer).toBe(true);
    expect(both.stacked).toBe(false);

    const stacked = heroLayout({ mode: "stacked", featured: "leo", enabled: [] });
    expect(stacked.classic).toBe(true);
    expect(stacked.stacked).toBe(true);
    expect(stacked.switchButton).toBe(false);
    expect(stacked.explorer).toBe(false);
  });

  it("une ancienne valeur de showcase.vehicles garde son rendu", () => {
    const legacy = JSON.stringify({ mode: "interactive", featured: "m113", enabled: ["m113"] });
    expect(parseDisplay(legacy)).toEqual({ mode: "interactive", featured: "m113", enabled: ["m113"] });
    expect(parseSlots(undefined)).toEqual({});
    // Une valeur abîmée retombe sur la présentation classique, jamais sur un écran vide.
    expect(parseDisplay("bad json")).toEqual(defaultDisplay);
    expect(parseSlots("bad json")).toEqual({});
  });
});

describe("hero — choix par emplacement", () => {
  const base = { mode: "classic" as const, featured: "m60" as const, enabled: [] };

  it("le bloc production suit le mode général tant qu'il n'est pas réglé", () => {
    expect(slotOf(base, undefined, "production").showcase).toBe(false);
    expect(slotOf({ ...base, mode: "interactive" }, undefined, "production").showcase).toBe(true);
  });

  it("3D seule sur le bloc production peut être éteinte sans changer le mode", () => {
    const slots = { production: { showcase: false } };
    const layout = heroLayout({ ...base, mode: "interactive" }, slots);
    expect(layout.explorer).toBe(false);
    expect(layout.replacesHero).toBe(false);
    expect(layout.classic).toBe(true);
  });

  it("les six tuiles de plateforme se règlent indépendamment", () => {
    const slots = {
      tiles: {
        m113: { showcase: true },
        m60: { showcase: true, media: { kind: "image" as const, url: "/images/exemple-m60.jpg", alt: "Exemple" } },
        m88: { showcase: false },
      },
    };
    const tiles = heroTiles(base, slots);
    expect(tiles.map(t => t.id)).toEqual(HERO_TILES.map(t => t.id));
    expect(tiles.find(t => t.id === "m113")).toMatchObject({ showcase: true, media: null });
    expect(tiles.find(t => t.id === "m60")).toMatchObject({
      showcase: true,
      media: { kind: "image", url: "/images/exemple-m60.jpg", alt: "Exemple" },
    });
    expect(tiles.find(t => t.id === "m88")?.showcase).toBe(false);
    // Les tuiles non réglées retombent sur `enabled`.
    expect(tiles.find(t => t.id === "hmmwv")?.showcase).toBe(false);
  });

  it("un choix de carte survit à l'enregistrement puis au rechargement", () => {
    const slots = {
      production: { showcase: true, media: { kind: "video" as const, url: "https://exemple.test/hero.mp4", poster: "/images/poster.jpg" } },
      tiles: { m939: { showcase: true } },
    };
    const saved = serializeSlots(slots);
    expect(saved).toContain("m939");
    const reread = parseSlots(saved);
    expect(reread).toEqual(slots);
    // Et le rendu relu est le même qu'avant l'enregistrement.
    expect(heroTiles(base, reread)).toEqual(heroTiles(base, slots));
    expect(heroLayout(base, reread)).toEqual(heroLayout(base, slots));
  });

  it("une tuile seule peut porter un média sans véhicule interactif", () => {
    const slots = { tiles: { m109: { media: { kind: "image" as const, url: "/images/exemple-m109.jpg" } } } };
    const tile = heroTiles(base, slots).find(t => t.id === "m109");
    expect(tile?.showcase).toBe(false);
    expect(tile?.media?.url).toBe("/images/exemple-m109.jpg");
    expect(slotIsSet(slots.tiles.m109)).toBe(true);
    expect(slotIsSet(undefined)).toBe(false);
  });

  it("refuse les adresses de média exécutables et les clés inconnues", () => {
    expect(heroMediaAddress("/images/exemple.jpg")).toBe(true);
    expect(heroMediaAddress("https://exemple.test/a.jpg")).toBe(true);
    expect(heroMediaAddress("javascript:alert(1)")).toBe(false);
    expect(heroMediaAddress("data:text/html,<script>")).toBe(false);
    expect(heroMediaAddress("//exemple.test/a.jpg")).toBe(false);
    expect(heroSlotsSchema.safeParse({ tiles: { m113: { media: { kind: "image", url: "javascript:alert(1)" } } } }).success).toBe(false);
    expect(heroSlotsSchema.safeParse({ tiles: { inconnu: { showcase: true } } }).success).toBe(false);
    expect(heroSlotsSchema.safeParse({ production: { showcase: true, extra: 1 } }).success).toBe(false);
    // Et la lecture d'un contenu abîmé ne casse pas l'écran : elle retombe sur « hérité ».
    expect(parseSlots(JSON.stringify({ tiles: { inconnu: { showcase: true } } }))).toEqual({});
  });

  it("le réglage des emplacements est facultatif et nommé", () => {
    expect(HERO_SLOTS_KEY).toBe("showcase.hero.slots");
    expect(VEHICLES.length).toBeGreaterThanOrEqual(HERO_TILES.length);
    expect(serializeSlots({})).toBe("{}");
    expect(parseSlots(serializeSlots({}))).toEqual({});
  });
});
