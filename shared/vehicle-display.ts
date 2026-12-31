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
