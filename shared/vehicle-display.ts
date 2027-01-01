import { z } from "zod";

// Catalog slugs, not translated names, identify the actual product groups.
export const VEHICLES = [
  { id: "m60", name: "M60 / M48", slug: "m48a5-m60-molf", shape: "tank" },
  { id: "m113", name: "M113", slug: "m113-a1-a2-a3-m577-a2-m901", shape: "carrier" },
  { id: "m88", name: "M88", slug: "m88a1-a2", shape: "recovery" },
  { id: "hmmwv", name: "HMMWV", slug: "hmmve", shape: "utility" },
  { id: "m939", name: "M939 / 5-TON", slug: "5-ton", shape: "truck" },
  { id: "m109", name: "M109 / M110", slug: "m109-a1-a2-m110-a1-a2", shape: "artillery" },
  { id: "leo", name: "Leopard 1A5", slug: "leo1a5", shape: "tank" },
  { id: "m1", name: "Abrams M1A2", slug: "abrams-m1a2", shape: "tank" },
  { id: "m2", name: "Bradley M2A2", slug: "bradly-m2a2", shape: "carrier" },
  { id: "m1117", name: "M1117", slug: "m-1117-serisi", shape: "utility" },
  { id: "m911", name: "M911", slug: "m-911-serisi", shape: "truck" },
  { id: "mrap", name: "MRAP", slug: "mrap-matv-ksa", shape: "utility" },
] as const;

export type Vehicle = typeof VEHICLES[number];
const vehicle = z.enum(VEHICLES.map(v => v.id));
export const DISPLAY_KEY = "showcase.vehicles";
export const displaySchema = z.strictObject({
  mode: z.enum(["classic", "interactive", "both", "stacked"]),
  renderer: z.enum(["diagram", "studio"]).optional(),
  featured: vehicle,
  enabled: z.array(vehicle).max(VEHICLES.length).refine(ids => new Set(ids).size === ids.length),
});
export type Display = z.infer<typeof displaySchema>;
export const defaultDisplay: Display = { mode: "classic", featured: "m60", enabled: [] };

export function parseDisplay(raw?: string): Display {
  if (!raw || raw.length > 2048) return defaultDisplay;
  try {
    const value = displaySchema.safeParse(JSON.parse(raw));
    return value.success ? value.data : defaultDisplay;
  } catch {
    return defaultDisplay;
  }
}

// ── Contenu du site · Hero ───────────────────────────────────────────────────
//
// La présentation du véhicule quitte « Réglages » pour l'onglet « Hero » de
// /admin/contenu. `showcase.vehicles` reste la référence, avec exactement le
// schéma historique ; les choix par emplacement — le bloc production et chacune
// des six tuiles de plateforme — vivent dans un réglage distinct et facultatif
// (`showcase.hero.slots`). Un emplacement sans choix retombe sur ce que le mode
// général commandait : une configuration existante ne change pas de rendu.

/** Les tuiles de plateforme de l'accueil, dans l'ordre où elles sont rendues. */
export const HERO_TILES = [
  { id: "m113", name: "M113" },
  { id: "m60", name: "M60 / M48" },
  { id: "m88", name: "M88" },
  { id: "hmmwv", name: "HMMWV" },
  { id: "m939", name: "M939 / 5-TON" },
  { id: "m109", name: "M109 / M110" },
] as const;
export type HeroTile = typeof HERO_TILES[number]["id"];

export const HERO_SLOTS_KEY = "showcase.hero.slots";

export const HERO_MEDIA_KINDS = ["image", "video"] as const;
export type HeroMediaKind = typeof HERO_MEDIA_KINDS[number];

/** Adresse de média acceptée : http(s) absolu ou chemin interne, jamais un schéma exécutable. */
export function heroMediaAddress(value: string): boolean {
  return /^(?:https?:\/\/|\/(?!\/))/.test(value.trim());
}

const mediaUrl = z.string().trim().min(1).max(600).refine(heroMediaAddress, { message: "Adresse de média invalide" });

export const heroMediaSchema = z.strictObject({
  kind: z.enum(HERO_MEDIA_KINDS),
  url: mediaUrl,
  alt: z.string().max(200).optional(),
  poster: mediaUrl.optional(),
});
export type HeroMedia = z.infer<typeof heroMediaSchema>;

export const heroSlotSchema = z.strictObject({
  showcase: z.boolean().optional(),
  media: heroMediaSchema.nullable().optional(),
});
export type HeroSlot = z.infer<typeof heroSlotSchema>;

const optionalTile = heroSlotSchema.optional();
const tilesShape = Object.fromEntries(
  HERO_TILES.map(t => [t.id, heroSlotSchema.optional()]),
) as Record<HeroTile, typeof optionalTile>;

export const heroSlotsSchema = z.strictObject({
  production: heroSlotSchema.optional(),
  tiles: z.strictObject(tilesShape).optional(),
});
export type HeroSlots = z.infer<typeof heroSlotsSchema>;

/** Ce que porte l'écran : la présentation historique + les choix par emplacement. */
export type Hero = Display & { slots?: HeroSlots };

export const defaultHero: Hero = { ...defaultDisplay };
export const defaultSlots: HeroSlots = {};

/** Valeur héritée d'un emplacement : ce que le mode général commande. */
export function inheritedSlot(hero: Display, slot: "production" | HeroTile): { showcase: boolean; media: HeroMedia | null } {
  if (slot === "production") {
    // Le bloc production porte le véhicule à la une : interactif quand le mode
    // interactif est actif, absent en mode classique.
    return { showcase: hero.mode === "interactive" || hero.mode === "both", media: null };
  }
  return { showcase: hero.enabled.includes(slot), media: null };
}

export function slotOf(hero: Display, slots: HeroSlots | undefined, slot: "production" | HeroTile) {
  const base = inheritedSlot(hero, slot);
  const chosen = slot === "production" ? slots?.production : slots?.tiles?.[slot];
  return {
    showcase: chosen?.showcase ?? base.showcase,
    media: chosen?.media ?? base.media,
  };
}

/**
 * Ce que l'accueil rend pour le premier Hero.
 * - `classic` : la bannière d'origine, rien d'autre.
 * - `interactive` : le véhicule remplace la bannière.
 * - `both` : la bannière reste, un bouton ouvre le véhicule.
 * - `stacked` : la bannière, puis le véhicule plus bas.
 */
export function heroLayout(hero: Display, slots?: HeroSlots) {
  const production = slotOf(hero, slots, "production");
  return {
    /** Le véhicule interactif remplace le premier Hero (la bannière disparaît). */
    replacesHero: production.showcase && hero.mode === "interactive",
    /** La bannière classique reste affichée. */
    classic: hero.mode !== "interactive" || !production.showcase,
    /** Un bouton permet d'ouvrir le véhicule depuis la bannière. */
    switchButton: hero.mode === "both" && production.showcase,
    /** Le bloc véhicule est repris plus bas dans la page. */
    stacked: hero.mode === "stacked",
    /** Le premier Hero rend le véhicule interactif (remplacement ou bascule). */
    explorer: production.showcase && (hero.mode === "interactive" || hero.mode === "both"),
    media: production.media,
    featured: VEHICLES.find(v => v.id === hero.featured) ?? VEHICLES[0],
  };
}

/** Les tuiles de plateforme telles que l'accueil doit les rendre. */
export function heroTiles(hero: Display, slots?: HeroSlots) {
  return HERO_TILES.map(tile => {
    const chosen = slotOf(hero, slots, tile.id);
    return { ...tile, showcase: chosen.showcase, media: chosen.media };
  });
}

/** Valeur par défaut d'un média neuf : image vide, à compléter dans l'écran. */
export const emptyHeroMedia: HeroMedia = { kind: "image", url: "" };

export function parseSlots(raw?: string): HeroSlots {
  if (!raw || raw.length > 4096) return defaultSlots;
  try {
    const value = heroSlotsSchema.safeParse(JSON.parse(raw));
    return value.success ? value.data : defaultSlots;
  } catch {
    return defaultSlots;
  }
}

export function serializeSlots(slots: HeroSlots): string {
  const clean: HeroSlots = {};
  if (slots.production && Object.keys(slots.production).length > 0) clean.production = slots.production;
  const tiles = Object.fromEntries(
    Object.entries(slots.tiles ?? {}).filter(([, value]) => value && Object.keys(value).length > 0),
  ) as NonNullable<HeroSlots["tiles"]>;
  if (Object.keys(tiles).length > 0) clean.tiles = tiles;
  return JSON.stringify(clean);
}

/** Vrai si l'emplacement porte un choix explicite (sinon il suit le mode général). */
export function slotIsSet(slot: HeroSlot | undefined): boolean {
  return !!slot && (slot.showcase !== undefined || !!slot.media);
}
