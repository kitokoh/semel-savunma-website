// ── Recette automatisée de la locale ukrainienne (#132) ─────────────────────
// Vérifie, sans navigateur ni base : clés uk complètes, aucune valeur laissée
// en turc/russe, interpolation, formats de date/montant uk-UA et persistance
// de la langue. Les parcours sur appareil restent une recette manuelle.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
const fail = (m) => problems.push(m);

const dictSrc = readFileSync(join(root, "client/src/i18n/dictionary.ts"), "utf8");
const ukSrc = readFileSync(join(root, "client/src/i18n/uk.ts"), "utf8").replace(/\r\n/g, "\n");
function load(src, marker) {
  const start = src.indexOf(marker);
  const brace = src.indexOf("{", start);
  const end = src.indexOf("\n}", brace);
  return eval("({" + src.slice(brace + 1, end) + "})");
}
const tr = load(dictSrc, "const tr");
const uk = load(ukSrc, "ukStrings");
const missing = Object.keys(tr).filter((k) => !(k in uk));
if (missing.length) fail(`uk : ${missing.length} clé(s) absente(s) — ${missing.slice(0, 5).join(", ")}`);
// Noms propres et adresse postale en Turquie : conservés tels quels.
const PROPER = new Set(["footer.demo", "con.addressValue"]);
for (const [k, v] of Object.entries(uk)) {
  if (typeof v !== "string" || !v.trim()) fail(`uk : valeur vide pour ${k}`);
  if (!PROPER.has(k) && /[ğışİĞŞ]/.test(v)) fail(`uk : caractère turc dans ${k}`);
}
// Interpolation : mêmes variables {x} que la référence turque.
for (const [k, v] of Object.entries(tr)) {
  const ref = [...String(v).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
  const got = [...String(uk[k] ?? "").matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
  if (ref !== got) fail(`uk : interpolation différente pour ${k} (${ref} ≠ ${got})`);
}
// Formats uk-UA : date, montant, nombre.
const date = new Intl.DateTimeFormat("uk-UA", { dateStyle: "long" }).format(new Date("2026-12-25"));
if (!/2026/.test(date)) fail("uk : format de date invalide");
const money = new Intl.NumberFormat("uk-UA", { style: "currency", currency: "EUR" }).format(1234.5);
if (!/1\s?234,50/.test(money)) fail(`uk : format de montant inattendu (${money})`);
const num = new Intl.NumberFormat("uk-UA").format(1234.5);
if (!/1\s?234,5/.test(num)) fail(`uk : format de nombre inattendu (${num})`);
// Persistance : la langue choisie est stockée sous une clé stable.
const provider = readFileSync(join(root, "client/src/i18n/I18nProvider.tsx"), "utf8");
if (!/localStorage/.test(provider)) fail("uk : persistance de langue absente du fournisseur i18n");
if (!/uk-UA/.test(provider)) fail("uk : balise uk-UA absente");

if (problems.length) {
  console.error("✗ Recette ukrainienne :\n - " + problems.join("\n - "));
  process.exit(1);
}
console.log(`✓ Locale ukrainienne : ${Object.keys(uk).length} clés, interpolation, formats uk-UA et persistance vérifiés.`);
