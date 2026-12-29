#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join, relative, extname } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ts = require("typescript");

const ROOT = process.argv.includes("--root")
  ? process.argv[process.argv.indexOf("--root") + 1]
  : process.cwd();
const OUT = process.argv.includes("--out")
  ? process.argv[process.argv.indexOf("--out") + 1]
  : null;

const LOCALES = ["fr", "en", "tr", "ar", "ru", "uk"];
const REFERENCE_ORDER = ["fr", "en", "tr"];
const INTERP = /\{(\w+)\}/g;

const gaps = [];
function addGap(interfaceName, file, path, kind, detail) {
  gaps.push({ interfaceName, file, path, kind, detail });
}

function lineOf(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text[i] === "\n") line++;
  return line;
}

function collectFiles(dir, exts) {
  const out = [];
  function walk(current) {
    let entries;
    try { entries = readdirSync(current); } catch { return; }
    for (const name of entries) {
      if (name === "node_modules" || name === ".git" || name === "build" || name === ".dart_tool") continue;
      const full = join(current, name);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (exts.includes(extname(full))) out.push(full);
    }
  }
  walk(dir);
  return out;
}

function interpSet(value) {
  const set = new Set();
  if (typeof value !== "string") return set;
  let m;
  INTERP.lastIndex = 0;
  while ((m = INTERP.exec(value)) !== null) set.add(m[1]);
  return set;
}

function compareValues(ref, uk, iface, file, path, refLocale) {
  if (ref && typeof ref === "object" && !Array.isArray(ref) && uk && typeof uk === "object" && !Array.isArray(uk)) {
    const refKeys = Object.keys(ref);
    const ukKeys = new Set(Object.keys(uk));
    for (const key of refKeys) {
      if (!ukKeys.has(key)) {
        addGap(iface, file, path, "cle_absente", `${refLocale} a la cle ${key}, uk non`);
      } else {
        compareValues(ref[key], uk[key], iface, file, `${path}.${key}`, refLocale);
      }
    }
    for (const key of ukKeys) {
      if (!refKeys.includes(key)) addGap(iface, file, path, "cle_en_trop", `uk a la cle ${key}, ${refLocale} non`);
    }
    return;
  }
  if (Array.isArray(ref) && Array.isArray(uk)) {
    if (ref.length !== uk.length) addGap(iface, file, path, "longueur_tableau", `${ref.length} vs ${uk.length}`);
    const n = Math.max(ref.length, uk.length);
    for (let i = 0; i < n; i++) {
      if (i >= uk.length) addGap(iface, file, path, "cle_absente", `index ${i}`);
      else compareValues(ref[i], uk[i], iface, file, `${path}[${i}]`, refLocale);
    }
    return;
  }
  if (typeof ref === "string" && typeof uk === "string") {
    if (uk.trim() === "") addGap(iface, file, path, "valeur_vide", "chaine vide");
    const a = interpSet(ref), b = interpSet(uk);
    if (a.size !== b.size || [...a].some((x) => !b.has(x))) {
      addGap(iface, file, path, "interpolation", `ref {${[...a].join(",")}} vs uk {${[...b].join(",")}}`);
    }
    const invariant = new Set(["Français", "English", "Türkçe", "Русский", "العربية", "Українська", "Code 128", "Code 39", "PDF", "WhatsApp", "Semel", "M113", "ltr", "rtl", "VKN / TCKN", "UUID GİB", "GİB UUID", "NSN", "e-Fatura", "GİB", "VKN / TCKN"]);
    if (path.endsWith(".dir") || path.endsWith(".taxId") || path.endsWith(".invoiceUuid") || path.endsWith(".nsnLabel") || path.endsWith(".tab")) invariant.add(uk.trim());
    if (uk === ref && /[A-Za-zÀ-ÿА-Яа-яІіЇїЄє]{3,}/.test(uk) && !invariant.has(uk.trim())) {
      addGap(iface, file, path, "identique_reference", "valeur identique a la reference (a verifier)");
    }
  }
}

function tokenizeTs(text) {
  const tokens = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (c === "/" && text[i + 1] === "/") {
      while (i < n && text[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < n && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") {
      const quote = c;
      let j = i + 1;
      let value = "";
      while (j < n) {
        if (text[j] === "\\") { value += text[j] + text[j + 1]; j += 2; continue; }
        if (text[j] === quote) break;
        value += text[j];
        j++;
      }
      const raw = text.slice(i, j + 1);
      tokens.push({ type: "string", value: unescapeDart(raw.slice(1, -1)), raw, index: i, line: lineOf(text, i) });
      i = j + 1;
      continue;
    }
    if (/[{}[\]:,;]/.test(c)) {
      tokens.push({ type: "punct", value: c, index: i, line: lineOf(text, i) });
      i++;
      continue;
    }
    if (/\s/.test(c)) { i++; continue; }
    let j = i;
    while (j < n && !/\s/.test(text[j]) && !/[{}[\]:,;]/.test(text[j]) && text[j] !== "'" && text[j] !== '"' && text[j] !== "`") j++;
    tokens.push({ type: "word", value: text.slice(i, j), index: i, line: lineOf(text, i) });
    i = j;
  }
  return tokens;
}

function analyzeTsFile(fullPath) {
  const rel = relative(ROOT, fullPath).replace(/\\/g, "/");
  const iface = classifyInterface(rel);
  const text = readFileSync(fullPath, "utf8");
  const tokens = tokenizeTs(text);
  const blocks = [];
  const stack = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === "punct" && (t.value === "{" || t.value === "[")) { stack.push(i); continue; }
    if (t.type === "punct" && (t.value === "}" || t.value === "]")) { stack.pop(); continue; }
    const isLocaleKey = (t.type === "string" || t.type === "word") && LOCALES.includes(t.value);
    if (isLocaleKey && i + 2 < tokens.length &&
        tokens[i + 1].type === "punct" && tokens[i + 1].value === ":" &&
        (tokens[i + 2].type === "punct" && (tokens[i + 2].value === "{" || tokens[i + 2].value === "["))) {
      const container = stack.length ? stack[stack.length - 1] : -1;
      blocks.push({ locale: t.value, container, tokenIndex: i, line: t.line });
    }
  }
  const byContainer = new Map();
  for (const b of blocks) {
    if (!byContainer.has(b.container)) byContainer.set(b.container, []);
    byContainer.get(b.container).push(b);
  }
  for (const [container, group] of byContainer) {
    const locales = group.map((g) => g.locale);
    if (!locales.includes("uk")) continue;
    const refLocale = REFERENCE_ORDER.find((l) => locales.includes(l));
    if (!refLocale) continue;
    const refBlock = group.find((g) => g.locale === refLocale);
    const ukBlock = group.find((g) => g.locale === "uk");
    const refParsed = parseDartValue(tokens, refBlock.tokenIndex + 2);
    const ukParsed = parseDartValue(tokens, ukBlock.tokenIndex + 2);
    if (refParsed.value !== undefined && ukParsed.value !== undefined) {
      compareValues(refParsed.value, ukParsed.value, iface, rel, `ligne ${ukBlock.line}`, refLocale);
    }
  }
}

function tokenizeDart(text) {
  const tokens = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (c === "/" && text[i + 1] === "/") {
      while (i < n && text[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < n && !(text[i] === "*" && text[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (c === "'" || c === '"') {
      const quote = c;
      let j = i + 1;
      let value = "";
      while (j < n) {
        if (text[j] === "\\") { value += text[j] + text[j + 1]; j += 2; continue; }
        if (text[j] === quote) break;
        value += text[j];
        j++;
      }
      const raw = text.slice(i, j + 1);
      tokens.push({ type: "string", value: unescapeDart(raw.slice(1, -1)), raw, index: i, line: lineOf(text, i) });
      i = j + 1;
      continue;
    }
    if (/[{}[\]:,]/.test(c)) {
      tokens.push({ type: "punct", value: c, index: i, line: lineOf(text, i) });
      i++;
      continue;
    }
    if (/\s/.test(c)) { i++; continue; }
    let j = i;
    while (j < n && !/\s/.test(text[j]) && !/[{}[\]:,]/.test(text[j]) && text[j] !== "'" && text[j] !== '"') j++;
    tokens.push({ type: "word", value: text.slice(i, j), index: i, line: lineOf(text, i) });
    i = j;
  }
  return tokens;
}

function unescapeDart(s) {
  return s.replace(/\\(.)/g, (_, ch) => {
    if (ch === "n") return "\n";
    if (ch === "t") return "\t";
    if (ch === "r") return "\r";
    return ch;
  });
}

function parseDartValue(tokens, start) {
  if (start >= tokens.length) return { value: undefined, end: start };
  const tok = tokens[start];
  if (tok.type === "string") return { value: tok.value, end: start + 1 };
  if (tok.type === "punct" && tok.value === "{") {
    const map = {};
    let i = start + 1;
    while (i < tokens.length && tokens[i].value !== "}") {
      let key;
      if (tokens[i].type === "string") { key = tokens[i].value; i++; }
      else if (tokens[i].type === "word") { key = tokens[i].value; i++; }
      else { i++; continue; }
      if (i < tokens.length && tokens[i].type === "punct" && tokens[i].value === ":") i++;
      const parsed = parseDartValue(tokens, i);
      if (parsed.value !== undefined) map[key] = parsed.value;
      i = parsed.end;
      if (i < tokens.length && tokens[i].type === "punct" && tokens[i].value === ",") i++;
    }
    return { value: map, end: i + 1 };
  }
  if (tok.type === "punct" && tok.value === "[") {
    const arr = [];
    let i = start + 1;
    while (i < tokens.length && tokens[i].value !== "]") {
      const parsed = parseDartValue(tokens, i);
      if (parsed.value !== undefined) arr.push(parsed.value);
      i = parsed.end;
      if (i < tokens.length && tokens[i].type === "punct" && tokens[i].value === ",") i++;
    }
    return { value: arr, end: i + 1 };
  }
  return { value: undefined, end: start + 1 };
}

function analyzeDartFile(fullPath) {
  const rel = relative(ROOT, fullPath).replace(/\\/g, "/");
  const iface = classifyInterface(rel);
  const text = readFileSync(fullPath, "utf8");
  const tokens = tokenizeDart(text);
  const blocks = [];
  const stack = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === "punct" && (t.value === "{" || t.value === "[")) { stack.push(i); continue; }
    if (t.type === "punct" && (t.value === "}" || t.value === "]")) { stack.pop(); continue; }
    const isLocaleKey = (t.type === "string" || t.type === "word") && LOCALES.includes(t.value);
    if (isLocaleKey && i + 2 < tokens.length &&
        tokens[i + 1].type === "punct" && tokens[i + 1].value === ":" &&
        (tokens[i + 2].type === "punct" && (tokens[i + 2].value === "{" || tokens[i + 2].value === "["))) {
      const container = stack.length ? stack[stack.length - 1] : -1;
      blocks.push({ locale: t.value, container, tokenIndex: i, line: t.line });
    }
  }
  const byContainer = new Map();
  for (const b of blocks) {
    if (!byContainer.has(b.container)) byContainer.set(b.container, []);
    byContainer.get(b.container).push(b);
  }
  for (const [container, group] of byContainer) {
    const locales = group.map((g) => g.locale);
    if (!locales.includes("uk")) continue;
    const refLocale = REFERENCE_ORDER.find((l) => locales.includes(l));
    if (!refLocale) continue;
    const refBlock = group.find((g) => g.locale === refLocale);
    const ukBlock = group.find((g) => g.locale === "uk");
    const refParsed = parseDartValue(tokens, refBlock.tokenIndex + 2);
    const ukParsed = parseDartValue(tokens, ukBlock.tokenIndex + 2);
    if (refParsed.value !== undefined && ukParsed.value !== undefined) {
      compareValues(refParsed.value, ukParsed.value, iface, rel, `ligne ${ukBlock.line}`, refLocale);
    }
  }
}

function classifyInterface(rel) {
  if (rel.startsWith("mobile/lib/client/")) return "Client (Flutter)";
  if (rel.startsWith("mobile/lib/")) return "Stock (Flutter)";
  if (rel.startsWith("client/src/pages/admin/") || rel.includes("/admin/")) return "Administration (web)";
  return "Vitrine (web)";
}

function safeRead(rel) {
  try { return readFileSync(join(ROOT, rel), "utf8"); } catch { return ""; }
}

const tsFiles = collectFiles(join(ROOT, "client/src"), [".ts", ".tsx"]);
const dartFiles = collectFiles(join(ROOT, "mobile/lib"), [".dart"]);

for (const f of tsFiles) analyzeTsFile(f);
for (const f of dartFiles) analyzeDartFile(f);

const staticChecks = [];
function check(label, ok, detail) {
  staticChecks.push({ label, ok, detail });
}

const i18n = safeRead("client/src/i18n/I18nProvider.tsx");
check("Persistance web de la langue (localStorage)", /localStorage/.test(i18n), "I18nProvider.tsx");
check("Tag de locale ukrainien uk-UA", /uk-UA/.test(i18n), "localeTag()");
const dict = safeRead("client/src/i18n/dictionary.ts") + safeRead("client/src/i18n/uk.ts");
check("Dictionnaire uk present", /ukStrings|export const uk/.test(dict), "uk.ts");
const mainDart = safeRead("mobile/lib/main.dart");
check("Persistance mobile de la langue (API locale)", /setLocalPreference\('locale'/.test(mainDart), "main.dart");
check("Locale uk dans AppStrings.supportedLocales", /'uk'/.test(safeRead("mobile/lib/app_strings.dart")), "app_strings.dart");
check("Libelle de langue ukrainien", /'uk': 'Українська'/.test(mainDart), "main.dart");
check("Formats web via Intl uk-UA", /uk-UA/.test(i18n), "localeTag()");

const byInterface = new Map();
for (const g of gaps) {
  if (!byInterface.has(g.interfaceName)) byInterface.set(g.interfaceName, []);
  byInterface.get(g.interfaceName).push(g);
}

const counts = {};
for (const iface of byInterface.keys()) counts[iface] = byInterface.get(iface).length;
const total = gaps.length;

let md = `# Parite ukrainienne — issue #132\n\n`;
md += `Date de controle : ${new Date().toISOString().slice(0, 10)}\n\n`;
md += `Methode : script \`scripts/qa-uk-parity.mjs\` (lecture seule). Il compare les cles et les interpolations \`{nom}\` entre la reference (fr/en/tr) et \`uk\` dans :\n`;
md += `- le dictionnaire web (\`client/src/i18n/dictionary.ts\`, \`client/src/i18n/uk.ts\`) ;\n`;
md += `- les objets \`COPY\` / maps de libelles dans les composants web (TS/TSX) ;\n`;
md += `- les maps de chaines Dart (\`mobile/lib/**/*.dart\`).\n\n`;
md += `## Synthese\n\n`;
md += `| Interface | Ecarts detectes |\n|---|---:|\n`;
for (const iface of ["Vitrine (web)", "Administration (web)", "Stock (Flutter)", "Client (Flutter)"]) {
  md += `| ${iface} | ${counts[iface] ?? 0} |\n`;
}
md += `| **Total** | **${total}** |\n\n`;

md += `## Controles statiques\n\n`;
for (const c of staticChecks) {
  md += `- ${c.ok ? "OK" : "A VERIFIER"} — ${c.label} (${c.detail})\n`;
}
md += `\n`;

md += `## Formats, persistance et captures\n\n`;
md += `- Dates et montants web : la locale \`uk\` est mappee sur \`uk-UA\` (voir \`I18nProvider.localeTag\`), donc \`Intl\` formate selon uk-UA. Verifie manuellement les ecrans sensibles (commandes, devis, factures).\n`;
md += `- Mobile : les formats de date sont fixes (jj/mm/aaaa) et les montants sont affiches tels quels ; pas de \`NumberFormat\`/\`DateFormat\` localise. A verifier si une mise en forme locale est souhaitee.\n`;
md += `- Persistance de la langue : web via \`localStorage\` ; mobile via preference locale \`locale\` (API). Les deux conservent \`uk\`.\n`;
md += `- Captures anonymisees a 360 px : non realisees dans cette tache (pas de navigateur pilote). A faire manuellement sur vitrine, administration, Stock et Client.\n\n`;

for (const iface of ["Vitrine (web)", "Administration (web)", "Stock (Flutter)", "Client (Flutter)"]) {
  md += `## ${iface}\n\n`;
  const list = byInterface.get(iface) || [];
  if (list.length === 0) {
    md += "Aucun ecart detecte.\n\n";
    continue;
  }
  const byFile = new Map();
  for (const g of list) {
    if (!byFile.has(g.file)) byFile.set(g.file, []);
    byFile.get(g.file).push(g);
  }
  for (const [file, items] of byFile) {
    md += `### ${file}\n\n`;
    const shown = items.slice(0, 80);
    for (const g of shown) {
      md += `- \`${g.path}\` — **${g.kind}** : ${g.detail}\n`;
    }
    if (items.length > shown.length) md += `- ... ${items.length - shown.length} ecart(s) supplementaire(s) dans ce fichier.\n`;
    md += `\n`;
  }
}

md += `## Limites\n\n`;
md += `- Le script ne traduit pas : il detecte les cles manquantes, les chaines vides, les differences d'interpolation et les valeurs identiques a la reference.\n`;
md += `- Les copies inline sans objet a cles de langue (texte libre) ne sont pas couvertes.\n`;
md += `- Les captures a 360 px et la recette visuelle restent a faire.\n`;

if (OUT) {
  const dir = join(ROOT, "docs");
  try { mkdirSync(dir, { recursive: true }); } catch {}
  writeFileSync(join(ROOT, OUT), md, "utf8");
  console.log(`Rapport ecrit : ${OUT}`);
}
console.log(`Ecarts detectes : ${total}`);
for (const iface of ["Vitrine (web)", "Administration (web)", "Stock (Flutter)", "Client (Flutter)"]) {
  console.log(`  ${iface}: ${counts[iface] ?? 0}`);
}

export { gaps, byInterface, staticChecks, total };;

