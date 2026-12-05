// ── Générateur du manifeste de contenu ───────────────────────────────────────
// Scanne les pages publiques pour savoir où chaque clé de traduction apparaît,
// et écrit `client/src/i18n/content-manifest.ts` (page + section + libellé).
//
//   pnpm content:manifest
//
// À relancer après avoir ajouté des clés au dictionnaire : sans cela, la
// nouvelle clé n'apparaît pas dans l'éditeur de contenu.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOCALES = ["fr", "en", "ar", "tr", "ru", "uk"];

function loadDict(name) {
  const src = readFileSync(join(root, "client/src/i18n/dictionary.ts"), "utf8");
  const start = src.indexOf(`const ${name}`);
  const brace = src.indexOf("{", start);
  const end = src.indexOf("\n};", brace);
  return eval("({" + src.slice(brace + 1, end) + "})");
}

const fr = loadDict("fr");

const PAGE_FILES = {
  home: ["client/src/pages/Home.tsx"],
  corporate: ["client/src/pages/Corporate.tsx"],
  capabilities: ["client/src/pages/Capabilities.tsx"],
  products: ["client/src/pages/Products.tsx"],
  contact: ["client/src/pages/Contact.tsx"],
};
const SHARED = ["client/src/components/SiteHeader.tsx", "client/src/components/SiteFooter.tsx"];

function keysIn(paths) {
  const ks = new Set();
  for (const p of paths) {
    const full = join(root, p);
    if (!existsSync(full)) continue;
    const s = readFileSync(full, "utf8");
    for (const m of s.matchAll(/\bt\(\s*"([^"]+)"/g)) ks.add(m[1]);
    for (const m of s.matchAll(/\bL\(\s*"([^"]+)"/g)) ks.add(m[1]);
    for (const m of s.matchAll(/key:\s*"([^"]+)"/g)) ks.add(m[1]);
  }
  return ks;
}

const assign = {};
for (const [page, paths] of Object.entries(PAGE_FILES)) {
  for (const k of keysIn(paths)) if (!assign[k]) assign[k] = page;
}
for (const k of keysIn(SHARED)) if (!assign[k]) assign[k] = "global";

const PREFIX_PAGE = [
  ["corpx.", "corporate"], ["corp.", "corporate"],
  ["capx.", "capabilities"],
  ["prod.", "products"], ["cat.", "products"],
  ["con.", "contact"],
  ["hero.", "home"], ["pos.", "home"], ["cap.", "home"], ["proc.", "home"], ["val.", "home"],
  ["tl.", "home"], ["plat.", "home"], ["cta.", "home"], ["trust.", "home"], ["stat.", "home"], ["home.", "home"],
  ["nav.", "global"], ["footer.", "global"], ["topbar.", "global"], ["common.", "global"], ["brand.", "global"],
  ["adm.", "admin"], ["cms.", "admin"], ["auth.", "admin"], ["acc.", "admin"], ["cli.", "admin"],
];
for (const k of Object.keys(fr)) {
  if (assign[k]) continue;
  const hit = PREFIX_PAGE.find(([pre]) => k.startsWith(pre));
  assign[k] = hit ? hit[1] : "global";
}

const label = (k) => {
  const v = fr[k].replace(/\n/g, " ").trim();
  return v.length > 70 ? v.slice(0, 70) + "…" : v;
};

let out = "// ── Manifeste du contenu éditable ────────────────────────────────────────────\n";
out += "// Généré à partir du dictionnaire : pour chaque clé, la page et la section où\n";
out += "// elle apparaît, plus un libellé lisible (le texte français) pour l'éditeur.\n";
out += "// Régénérer avec `pnpm content:manifest` après avoir ajouté des clés.\n";
out += "export type ContentMeta = { page: string; section: string; label: string };\n\n";
out += "export const CONTENT_MANIFEST: Record<string, ContentMeta> = {\n";
for (const k of Object.keys(fr)) {
  out += `  ${JSON.stringify(k)}: { page: ${JSON.stringify(assign[k])}, section: ${JSON.stringify(k.split(".")[0])}, label: ${JSON.stringify(label(k))} },\n`;
}
out += "};\n\n";
out += "export const CONTENT_PAGES = [\n";
for (const p of ["home", "corporate", "capabilities", "products", "contact", "global", "admin"]) {
  out += `  ${JSON.stringify(p)},\n`;
}
out += "] as const;\n";

writeFileSync(join(root, "client/src/i18n/content-manifest.ts"), out);
console.log(`manifeste: ${Object.keys(fr).length} clés`);
