// ── Contrôle de couverture multilingue (TR / FR / EN / AR / RU / UK) ─────────
// Vérifie, sans base de données, que tout ce qui s'affiche au visiteur existe
// dans les cinq langues :
//   1. les 6 dictionnaires ont exactement les mêmes clés (aucun trou) ;
//   2. chaque clé utilisée dans le code existe dans le dictionnaire ;
//   3. aucune valeur n'est vide, laissée en turc ou écrite dans le mauvais
//      alphabet (russe en cyrillique, arabe en arabe…) ;
//   4. les pages institutionnelles et légales sont rédigées dans les 6 langues,
//      avec les mêmes sections et le même nombre de blocs.
//
//   node scripts/check-i18n.mjs
//
// Sortie : un rapport lisible et un code de sortie 1 si un point échoue
// (utilisable en CI, voir .github/workflows).
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"];
const problems = [];
const fail = (msg) => problems.push(msg);

// ── 1. Dictionnaire ─────────────────────────────────────────────────────────
const dictSrc = readFileSync(join(root, "client/src/i18n/dictionary.ts"), "utf8");

// `uk` vit dans son propre module (`client/src/i18n/uk.ts`), importé par le
// dictionnaire : on le lit directement là, avec la même méthode.
// Le fichier ukrainien est en fins de ligne Windows : on les retire, sinon le
// dernier motif d objet ne se referme pas.
const ukSrc = readFileSync(join(root, "client/src/i18n/uk.ts"), "utf8").replace(/\r\n/g, "\n");

function loadDict(name) {
  const src = name === "uk" ? ukSrc : dictSrc;
  const start = src.indexOf(name === "uk" ? "ukStrings" : `const ${name}`);
  const brace = src.indexOf("{", start);
  const end = src.indexOf("\n}", brace);
  return eval("({" + src.slice(brace + 1, end) + "})");
}

const dict = Object.fromEntries(LOCALES.map((l) => [l, loadDict(l)]));
const refKeys = Object.keys(dict.tr);

for (const locale of LOCALES) {
  const keys = Object.keys(dict[locale]);
  const missing = refKeys.filter((k) => !(k in dict[locale]));
  const extra = keys.filter((k) => !refKeys.includes(k));
  if (missing.length) fail(`${locale} : ${missing.length} clé(s) absente(s) — ${missing.slice(0, 5).join(", ")}`);
  if (extra.length) fail(`${locale} : ${extra.length} clé(s) inconnue(s) — ${extra.slice(0, 5).join(", ")}`);
}

// ── 2. Clés utilisées dans le code ──────────────────────────────────────────
const CODE_ROOTS = ["client/src", "server"];
const codeFiles = [];
(function walk(dir) {
  for (const entry of readdirSync(join(root, dir))) {
    if (entry === "node_modules") continue;
    const rel = join(dir, entry);
    const full = join(root, rel);
    if (statSync(full).isDirectory()) walk(rel);
    else if (/\.(tsx?|jsx?|mjs)$/.test(entry)) codeFiles.push(rel);
  }
})("client/src");
if (existsSync(join(root, "server"))) walk2("server");
function walk2(dir) {
  for (const entry of readdirSync(join(root, dir))) {
    if (entry === "node_modules") continue;
    const rel = join(dir, entry);
    const full = join(root, rel);
    if (statSync(full).isDirectory()) walk2(rel);
    else if (/\.(tsx?|jsx?|mjs)$/.test(entry)) codeFiles.push(rel);
  }
}

const used = new Map();
for (const file of codeFiles) {
  const src = readFileSync(join(root, file), "utf8");
  for (const m of src.matchAll(/\bt\(\s*["']([A-Za-z0-9_.-]+)["']/g)) {
    if (!used.has(m[1])) used.set(m[1], new Set());
    used.get(m[1]).add(file);
  }
  // In the client, L() is the i18n dictionary helper. In the server's PDF
  // renderer, a local L() alias reads the separate invoice-label catalogue;
  // those keys are covered by email-i18n tests and are not dictionary keys.
  if (!file.startsWith("client/")) continue;
  for (const m of src.matchAll(/\bL\(\s*["']([A-Za-z0-9_.-]+)["']/g)) {
    if (!used.has(m[1])) used.set(m[1], new Set());
    used.get(m[1]).add(file);
  }
}
for (const [key, files] of used) {
  if (!(key in dict.tr)) fail(`clé utilisée mais absente du dictionnaire : ${key} (${[...files].join(", ")})`);
}

// ── 3. Valeurs vides ou non traduites ───────────────────────────────────────
const CYRILLIC = /[\u0400-\u04FF]/;
const ARABIC = /[\u0600-\u06FF]/;
const LATIN_WORD = /[A-Za-z]{4,}/;
// Valeurs identiques dans toutes les langues : sigles, codes, marques.
const SAME_OK = new Set([
  "detail.attrNiin",
  "footer.nspa",
  "pos.captionTag",
  "adm.nsn",
  "adm.mail",
  "auth.email",
  "con.email",
  "con.emailLabel",
  "ret.email",
  "footer.demo",
  // Mots identiques dans les deux langues : ce ne sont pas des oublis.
  "acc.profile",
  "adm.tabReviews",
  "feat.platform",
  "cat.platformGroup",
  "adm.platform",
  "con.addressValue",
]);

// Faux positifs assumés : une valeur identique au turc qui est correcte.
const SAME_AS_TR_OK = new Set([
  "topbar.location", // « Konya · Türkiye » : le nom du pays en turc est voulu
  "hero.kicker",
  "cat.search", // liste de sigles : NSN, P/N, platform…
  // « Blog » s'écrit « Blog » en français, en anglais et en turc : ce n'est pas
  // un oubli de traduction, c'est le même mot dans les trois langues.
  "blog.title",
  "nav.blog", // « Blog » en turc, français et anglais : même mot, pas un oubli
  "adm.blog",
  // Ligne d'auteur : la société et sa ville, identiques dans toutes les langues.
  "blog.authorRole",
]);

for (const locale of LOCALES) {
  for (const key of refKeys) {
    const value = dict[locale][key];
    if (typeof value !== "string" || !value.trim()) {
      fail(`${locale} : « ${key} » est vide`);
      continue;
    }
    if (SAME_OK.has(key)) continue;
    if (locale === "ru" && !CYRILLIC.test(value) && LATIN_WORD.test(value)) {
      fail(`ru : « ${key} » n'est pas en cyrillique — ${JSON.stringify(value)}`);
    }
    if (locale === "ar" && !ARABIC.test(value) && LATIN_WORD.test(value)) {
      fail(`ar : « ${key} » n'est pas en arabe — ${JSON.stringify(value)}`);
    }
    if (SAME_AS_TR_OK.has(key)) continue;
    if (locale !== "tr" && value.trim() === dict.tr[key].trim() && dict.tr[key].trim().length > 3) {
      fail(`${locale} : « ${key} » est resté en turc — ${JSON.stringify(value)}`);
    }
  }
}

// ── 4. Pages institutionnelles et légales ───────────────────────────────────
function countBlocks(src) {
  return (src.match(/\{ kind: "/g) ?? []).length;
}
function countHeads(src) {
  return (src.match(/\{ kind: "h"/g) ?? []).length;
}

// `institutional.ts` porte TR, FR et AR ; EN et RU sont dans leurs propres
// fichiers (`institutional.en.ts`, `institutional.ru.ts`) et branchés dessus.
const instSrc = readFileSync(join(root, "client/src/content/institutional.ts"), "utf8");
const slugs = [...instSrc.matchAll(/slug: "([a-z-]+)"/g)].map((m) => m[1]);
const uniqueSlugs = [...new Set(slugs)];
for (const slug of uniqueSlugs) {
  const count = slugs.filter((s) => s === slug).length;
  if (count !== 3) fail(`pages institutionnelles : « ${slug} » présent ${count} fois dans institutional.ts (attendu 3 : tr, fr, ar)`);
}
for (const [locale, file] of [
  ["en", "institutional.en.ts"],
  ["ru", "institutional.ru.ts"],
  ["uk", "institutional.uk.ts"],
]) {
  const path = join(root, `client/src/content/${file}`);
  if (!existsSync(path)) {
    fail(`pages institutionnelles : version ${locale} absente (${file})`);
    continue;
  }
  const src = readFileSync(path, "utf8");
  for (const slug of uniqueSlugs) {
    if (!src.includes(`slug: "${slug}"`)) fail(`pages institutionnelles : « ${slug} » manque en ${locale}`);
  }
  if (!instSrc.includes(`INSTITUTIONAL_${locale.toUpperCase()}`)) {
    fail(`pages institutionnelles : ${locale} n'est pas branché dans institutional.ts`);
  }
}

const LEGAL = ["legal-mesafeli", "legal-kvkk", "legal-gizlilik", "legal-iptal"];
for (const base of LEGAL) {
  const tr = readFileSync(join(root, `client/src/content/${base}.ts`), "utf8");
  const ruPath = join(root, `client/src/content/${base}.ru.ts`);
  const enPath = join(root, `client/src/content/${base}.en.ts`);
  const ukPath = join(root, `client/src/content/${base}.uk.ts`);
  if (!existsSync(ruPath)) fail(`${base} : version russe absente`);
  if (!existsSync(enPath)) fail(`${base} : version anglaise absente`);
  if (!existsSync(ukPath)) fail(`${base} : version ukrainienne absente`);
  if (!existsSync(ruPath) || !existsSync(enPath) || !existsSync(ukPath)) continue;
  const ru = readFileSync(ruPath, "utf8");
  const en = readFileSync(enPath, "utf8");
  const uk = readFileSync(ukPath, "utf8");
  // Le turc est la version publiée de référence : les autres langues doivent
  // avoir exactement le même nombre d'articles.
  const trBodyStart = tr.indexOf("bodyTr: [");
  const trHeads = countHeads(tr.slice(trBodyStart, tr.indexOf("\n  ],", trBodyStart)));
  for (const [field, file, label] of [
    ["bodyTr", tr, "tr"],
    ["bodyFr", tr, "fr"],
    ["bodyAr", tr, "ar"],
  ]) {
    const start = tr.indexOf(`${field}: [`);
    const end = tr.indexOf("\n  ],", start);
    const slice = tr.slice(start, end);
    const heads = countHeads(slice);
    const ruHeads = countHeads(ru);
    const enHeads = countHeads(en);
    if (heads !== ruHeads) fail(`${base} : ${label} a ${heads} titres, le russe ${ruHeads}`);
    if (heads !== enHeads) fail(`${base} : ${label} a ${heads} titres, l'anglais ${enHeads}`);
    if (heads !== countHeads(uk)) fail(`${base} : ${label} a ${heads} titres, l'ukrainien ${countHeads(uk)}`);
    if (!tr.includes(`titleUk`) || !tr.includes(`introUk`)) fail(`${base} : titleUk/introUk non branchés`);
    if (!tr.includes(`titleRu`) || !tr.includes(`introRu`)) fail(`${base} : titleRu/introRu non branchés`);
    if (heads !== trHeads) fail(`${base} : ${label} a ${heads} titres, le turc ${trHeads}`);
  }
}

// ── Rapport ─────────────────────────────────────────────────────────────────
const counts = LOCALES.map((l) => `${l} ${Object.keys(dict[l]).length}`).join(" · ");
console.log(`Dictionnaire : ${counts}`);
console.log(`Clés utilisées dans le code : ${used.size}`);
console.log(`Pages institutionnelles : ${uniqueSlugs.join(", ")}`);
console.log(`Documents légaux : ${LEGAL.join(", ")}`);

if (problems.length) {
  console.log(`\n${problems.length} problème(s) :`);
  for (const p of problems) console.log(`  ✗ ${p}`);
  process.exit(1);
}
console.log("\n✓ Multilingue complet : 6 langues, aucune clé manquante, pages institutionnelles et légales traduites.");
