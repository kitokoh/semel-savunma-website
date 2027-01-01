#!/usr/bin/env node
// ── Contrôle hors ligne des libellés ukrainiens du catalogue · #132 / #156 ──
//
// Commande de contrôle EN LECTURE SEULE sur un petit export produit, sans
// données client :
//
//   node scripts/qa-uk-ec.mjs --export export-produits.json --out docs/qualite-uk
//
// L'export est un tableau JSON de fiches (ou { items: [...] }) dont seules les
// colonnes publiques sont lues : code, nsn, part_number, category, platform,
// active, image_key et les douze colonnes de libellés name_xx / spec_xx.
// Tout autre champ est ignoré et jamais recopié dans les sorties.
//
// Ce que le contrôle fait :
//   1. classe la valeur ukrainienne de chaque fiche en libellé réel, traduction
//      de repli (colonnes en/ru/tr/ar), valeur vide ou code de pièce ;
//   2. relève les incohérences des métadonnées visibles dans la recherche
//      (nom localisé absent, code de pièce recopié dans une colonne, texte
//      généré identique d'une fiche à l'autre, longueur anormale) ;
//   3. écrit une synthèse agrégée et un exemple de corrections justifiées.
//
// Le catalogue n'est jamais réécrit : le script n'écrit que ses deux fichiers
// de sortie. Aucune invention : un code de pièce reste un code de pièce, une
// traduction de repli est signalée comme telle, jamais remplacée.
//
// Les règles reprennent la lecture du site (`client/src/i18n/I18nProvider.tsx`,
// `server/produit-localise.ts`) : la colonne uk est utilisée quand elle porte un
// vrai libellé, sinon la fiche retombe sur anglais, russe, turc puis arabe.
import fs from "node:fs";
import path, { isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

export const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"];

/** Colonnes lues sur une fiche exportée ; toute autre colonne est ignorée. */
export const PUBLIC_FIELDS = [
  "code", "stock_code", "nsn", "part_number", "category", "platform", "active", "image_key",
  "name_tr", "name_fr", "name_en", "name_ar", "name_ru", "name_uk",
  "spec_tr", "spec_fr", "spec_en", "spec_ar", "spec_ru", "spec_uk",
];

/** Repli documenté par `pickLocalized` pour la locale uk. */
export const FALLBACK_CHAIN = ["en", "ru", "tr", "ar"];

const SCRIPT = /[\u0400-\u04FF]/;          // cyrillique (ru + uk)
const UK_LETTER = /[іїєґІЇЄҐ]/;            // lettres propres à l'ukrainien
const RU_LETTER = /[ыэёъЫЭЁЪ]/;            // lettres russes absentes de l'ukrainien
const LATIN = /[A-Za-zÀ-ÿ]/;
const ARABIC = /[\u0600-\u06FF]/;
const TURKISH = /[çğıöşüÇĞİÖŞÜ]/;

/** Racines et désinences propres à l'ukrainien (jamais présentes en russe). */
const UK_MARKERS = [
  "і", "ї", "є", "ґ", "ий", "ій", "ої", "их", "ою", "ів", "ах",
  "вузол", "кріплення", "фільтр", "насос", "клапан", "труб", "шестерн", "підшипник", "прокладк",
  "болт", "гайк", "шайб", "втулк", "корпус", "кришк", "муфт", "редуктор", "двигун", "палив",
  "мастил", "гідравл", "електр", "датчик", "ремінь", "шланг", "ущільн", "пружин", "вісь",
  "плит", "кронштейн", "стійк", "обмотк", "котушк", "контакт", "роз'єм", "кабел",
];

/** Racines et désinences propres au russe (jamais présentes en ukrainien). */
const RU_MARKERS = [
  "ый", "ой", "ая", "ое", "ые", "ого", "ему", "ами", "ыми", "ов",
  "узел", "крепление", "фильтр", "насос", "клапан", "труб", "шестерн", "подшипник", "прокладк",
  "болт", "гайк", "шайб", "втулк", "корпус", "крышк", "муфт", "редуктор", "двигател", "топлив",
  "масл", "гидравл", "электр", "датчик", "ремень", "шланг", "уплотн", "пружин", "плит",
  "кронштейн", "стойк", "обмотк", "катушк",
];

/** Mots-outils anglais qui trahissent une valeur restée en anglais. */
const EN_MARKERS = [
  " the ", " of ", " and ", " for ", " with ", "assembly", "assembly,", "valve", "pump", "filter",
  "hose", "gear", "bearing", "gasket", "bolt", "nut", "washer", "bushing", "housing", "cover",
  "shaft", "spring", "seal", "clamp", "bracket", "sensor", "switch", "relay", "cable", "tube",
  "pipe", "plate", "arm", "kit", "set", "ring", "pin", "screw", "connector", "actuator",
  "cylinder", "engine", "fuel", "oil", "water", "air", "brake", "steering", "suspension",
];

const NSN_RE = /^\d{4}[-\s]?\d{2}[-\s]?\d{3}[-\s]?\d{4}$/;
const NSN_13 = /^\d{13}$/;
const PN_RE = /^(?:P\/N|PN|PART\s*(?:NO|NUMBER)?\.?)\s*[:#]?\s*([A-Z0-9][A-Z0-9./\-_]*)$/i;

/** Mots qui, seuls, ne sont pas un libellé produit mais une référence. */
const REFERENCE_WORDS = new Set([
  "nsn", "p/n", "pn", "part", "number", "no", "code", "ref", "reference", "s/n", "sn",
]);

function str(value) {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

function trimmed(value) {
  return str(value).trim();
}

/** Lettres latines d'un mot : sert à distinguer un libellé d'un code. */
function latinLetters(word) {
  return word.replace(/[^A-Za-zÀ-ÿ]/g, "");
}

/**
 * Vrai si la valeur est une référence ou un code de pièce, jamais un libellé :
 * NSN, P/N préfixé, suite de chiffres, code alphanumérique sans mot de langue.
 * Exemple admis : « 12713754 », « 2520-01-067-8933 », « P/N 12713754 »,
 * « MS 21904-4 », « 10001-2638710 ».
 */
export function isPartCode(value) {
  const text = trimmed(value).replace(/\s+/g, " ");
  if (!text) return false;
  if (NSN_RE.test(text) || NSN_13.test(text)) return true;
  if (PN_RE.test(text)) return true;
  if (/^[\d\s.,/()-]+$/.test(text)) return true;
  // Une écriture non latine (cyrillique, arabe) n'est jamais un code de pièce :
  // c'est un libellé, même incomplet.
  if (/[^\x00-\x7F\u00C0-\u00FF]/.test(text)) return false;
  const words = text.split(/[\s,;/]+/).filter(Boolean);
  if (!words.length) return false;
  if (words.every((w) => REFERENCE_WORDS.has(w.toLowerCase()))) return true;
  // Code alphanumérique : au moins un chiffre et aucun mot alphabétique long
  // sans chiffre collé (sinon « BOLT M10 » passerait pour une référence).
  if (!/\d/.test(text)) return false;
  return words.every((w) => /^[A-Z0-9][A-Z0-9./\-_]*$/.test(w));
}

/** Nombre de lettres cyrilliques ukrainiennes et russes reconnues. */
function scriptScores(text) {
  const lower = text.toLowerCase();
  let uk = 0;
  let ru = 0;
  for (const marker of UK_MARKERS) if (lower.includes(marker)) uk++;
  for (const marker of RU_MARKERS) if (lower.includes(marker)) ru++;
  return { uk, ru };
}

/**
 * Classe une valeur de colonne ukrainienne.
 *
 * Retourne `{ category, reason }` avec `category` parmi :
 *   - `libelle_uk`     : véritable libellé ukrainien (cyrillique, marqueurs uk)
 *   - `repli_ru`       : texte russe (colonne uk vide ou russe)
 *   - `repli_autre`    : texte anglais, turc ou arabe resté dans la colonne uk
 *   - `code_piece`     : référence ou code de pièce, pas un libellé
 *   - `vide`           : colonne vide, espaces ou ponctuation seule
 *   - `ambigu`         : cyrillique sans marqueur décisif (uk/ru indécidable)
 */
export function classifyUkrainian(value) {
  const text = trimmed(value);
  if (!text) return { category: "vide", reason: "colonne vide" };
  if (!/\p{L}/u.test(text)) return { category: "code_piece", reason: "aucune lettre" };
  if (isPartCode(text)) return { category: "code_piece", reason: "référence ou code de pièce" };

  if (ARABIC.test(text) && !SCRIPT.test(text)) {
    return { category: "repli_autre", reason: "texte arabe dans la colonne uk" };
  }
  if (LATIN.test(text) && !SCRIPT.test(text)) {
    if (TURKISH.test(text)) return { category: "repli_autre", reason: "texte turc dans la colonne uk" };
    const lower = ` ${text.toLowerCase()} `;
    if (EN_MARKERS.some((m) => lower.includes(m))) {
      return { category: "repli_autre", reason: "texte anglais dans la colonne uk" };
    }
    return { category: "repli_autre", reason: "texte latin dans la colonne uk" };
  }
  if (SCRIPT.test(text)) {
    const { uk, ru } = scriptScores(text);
    if (UK_LETTER.test(text) || uk > ru) {
      return { category: "libelle_uk", reason: "cyrillique avec marqueurs ukrainiens" };
    }
    if (RU_LETTER.test(text) || ru > 0) {
      return { category: "repli_ru", reason: "cyrillique avec marqueurs russes" };
    }
    return { category: "ambigu", reason: "cyrillique sans marqueur décisif" };
  }
  return { category: "ambigu", reason: "écriture non reconnue" };
}

/** Vrai si la valeur est utilisable comme libellé affiché (uk ou repli). */
export function isDisplayable(category) {
  return category === "libelle_uk" || category === "repli_ru" || category === "repli_autre" || category === "ambigu";
}

function normaliseKey(value) {
  return trimmed(value).toLowerCase();
}

/** Champs de la fiche retenus pour l'analyse (les autres sont ignorés). */
function pickRecord(raw) {
  const record = {};
  for (const field of PUBLIC_FIELDS) record[field] = raw?.[field];
  return record;
}

function fieldsOf(record) {
  const name = trimmed(record.name_uk);
  const spec = trimmed(record.spec_uk);
  return { name, spec };
}

function referenceOf(record) {
  const code = trimmed(record.code) || trimmed(record.stock_code);
  const nsn = trimmed(record.nsn);
  const partNumber = trimmed(record.part_number);
  const label = nsn || (partNumber ? `P/N ${partNumber}` : "") || code;
  return { code, nsn, partNumber, label };
}

/** Identité anonymisée : un code court, stable dans le fichier, jamais un NSN. */
function anonId(index) {
  return `F${String(index + 1).padStart(4, "0")}`;
}

/**
 * Analyse un export produit.
 *
 * @param {unknown} raw tableau de fiches ou objet { items: [...] }
 * @param {{ generatedSpecs?: boolean }} [options]
 * @returns {{ summary: object, rows: object[], corrections: object[], generated: Set<string> }}
 */
export function analyseExport(raw, options = {}) {
  const items = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
  const records = items.map(pickRecord);

  // Les descriptions générées par `describeProduct` sont identiques d'une fiche
  // à l'autre pour un même couple famille/plateforme : on les repère par
  // empreinte pour ne pas les compter comme une traduction propre.
  const fingerprintCounts = new Map();
  for (const record of records) {
    for (const field of ["spec_uk", "spec_en", "spec_fr", "spec_tr", "spec_ru", "spec_ar"]) {
      const value = trimmed(record[field]);
      if (!value) continue;
      const key = `${field}:${value}`;
      fingerprintCounts.set(key, (fingerprintCounts.get(key) ?? 0) + 1);
    }
  }

  const rows = [];
  const corrections = [];
  const summary = {
    fiches: records.length,
    colonnes_lues: PUBLIC_FIELDS.length,
    colonnes_ignorees: 0,
    par_categorie: { name: {}, spec: {} },
    par_langue_repli: { name: {}, spec: {} },
    fiches_sans_libelle_uk: 0,
    fiches_avec_libelle_uk: 0,
    incoherences: {},
    corrections_proposees: 0,
  };

  const bump = (bucket, key) => { bucket[key] = (bucket[key] ?? 0) + 1; };

  records.forEach((record, index) => {
    const { code, nsn, partNumber, label } = referenceOf(record);
    const { name, spec } = fieldsOf(record);
    const nameClass = classifyUkrainian(name);
    const specClass = classifyUkrainian(spec);

    // Colonne uk absente : la fiche affichera un repli. On note lequel, sans
    // jamais le confondre avec un libellé ukrainien.
    const repli = { name: null, spec: null };
    for (const kind of ["name", "spec"]) {
      const column = kind === "name" ? name : spec;
      const klass = kind === "name" ? nameClass : specClass;
      if (isDisplayable(klass.category)) continue;
      const chain = FALLBACK_CHAIN.map((locale) => ({
        locale,
        value: trimmed(record[`${kind}_${locale}`]),
      })).find((entry) => entry.value);
      repli[kind] = chain ? chain.locale : null;
    }

    const incoherences = [];
    const addIssue = (kind, detail) => {
      incoherences.push({ kind, detail });
      bump(summary.incoherences, kind);
    };

    // 1. Métadonnées visibles dans la recherche : le nom localisé manque.
    if (nameClass.category === "vide") addIssue("nom_uk_vide", "name_uk vide");
    if (specClass.category === "vide") addIssue("description_uk_vide", "spec_uk vide");
    if (nameClass.category === "repli_ru") addIssue("nom_uk_en_russe", "name_uk contient du russe");
    if (specClass.category === "repli_ru") addIssue("description_uk_en_russe", "spec_uk contient du russe");
    if (nameClass.category === "repli_autre") addIssue("nom_uk_repli_autre_langue", nameClass.reason);
    if (specClass.category === "repli_autre") addIssue("description_uk_repli_autre_langue", specClass.reason);
    if (nameClass.category === "ambigu") addIssue("nom_uk_ambigu", nameClass.reason);
    if (specClass.category === "ambigu") addIssue("description_uk_ambigu", specClass.reason);

    // 2. Code de pièce recopié dans une colonne de libellé.
    if (nameClass.category === "code_piece") addIssue("nom_uk_code_piece", "name_uk porte une référence");
    if (specClass.category === "code_piece") addIssue("description_uk_code_piece", "spec_uk porte une référence");

    // 3. Même valeur dans la colonne uk et dans une autre langue : simple copie.
    for (const kind of ["name", "spec"]) {
      const column = kind === "name" ? name : spec;
      if (!column) continue;
      for (const locale of LOCALES) {
        if (locale === "uk") continue;
        const other = trimmed(record[`${kind}_${locale}`]);
        if (other && normaliseKey(other) === normaliseKey(column)) {
          addIssue(`colonne_uk_copie_${locale}`, `${kind}_uk identique à ${kind}_${locale}`);
        }
      }
    }

    // 4. Texte généré identique sur plusieurs fiches : une description de
    // famille/plateforme recopiée n'est pas propre à la fiche. Un nom court
    // répété (« Conta ») reste un libellé légitime, il n'est pas signalé.
    if (spec && (fingerprintCounts.get(`spec_uk:${spec}`) ?? 0) > 1) {
      addIssue("description_uk_dupliquee", `spec_uk identique sur ${fingerprintCounts.get(`spec_uk:${spec}`)} fiches`);
    }

    // 5. Libellé affiché = référence seule : la fiche n'a pas de nom.
    if (name && (isPartCode(name) || normaliseKey(name) === normaliseKey(label))) {
      addIssue("nom_uk_egal_reference", "le nom affiché se réduit à la référence");
    }

    // 6. Longueur anormale : garde-fou, pas un jugement de qualité.
    if (name.length > 200) addIssue("nom_uk_trop_long", `${name.length} caractères`);
    if (spec.length > 2000) addIssue("description_uk_trop_longue", `${spec.length} caractères`);

    rows.push({
      id: anonId(index),
      name_category: nameClass.category,
      name_reason: nameClass.reason,
      spec_category: specClass.category,
      spec_reason: specClass.reason,
      repli_name: repli.name,
      repli_spec: repli.spec,
      incoherences: incoherences.map((issue) => issue.kind),
      // Le contenu n'est pas recopié dans la sortie agrégée : seule la classe
      // et une empreinte de longueur sont conservées.
      name_longueur: name.length,
      spec_longueur: spec.length,
      a_code: Boolean(code),
      a_nsn: Boolean(nsn),
      a_pn: Boolean(partNumber),
      active: record.active === undefined ? null : Boolean(record.active),
    });

    bump(summary.par_categorie.name, nameClass.category);
    bump(summary.par_categorie.spec, specClass.category);
    if (repli.name) bump(summary.par_langue_repli.name, repli.name);
    if (repli.spec) bump(summary.par_langue_repli.spec, repli.spec);
    if (nameClass.category === "libelle_uk") summary.fiches_avec_libelle_uk++;
    else summary.fiches_sans_libelle_uk++;

    // Exemple de correction justifiée : on ne propose que ce qui est déduit
    // des données de la fiche, jamais une traduction inventée.
    if (nameClass.category === "repli_ru") {
      corrections.push({
        id: anonId(index),
        champ: "name_uk",
        constat: "colonne uk en russe",
        proposition: repli.name
          ? `saisir le libellé ukrainien validé ; en attendant la fiche s'affiche en repli ${repli.name}`
          : "saisir le libellé ukrainien validé ; aucun repli n'est disponible sur cette fiche",
        source: "repli documenté pickLocalized",
        confiance: "moyenne",
      });
    } else if (nameClass.category === "repli_autre" && repli.name === "en") {
      corrections.push({
        id: anonId(index),
        champ: "name_uk",
        constat: "colonne uk en anglais",
        proposition: "reprendre la terminologie ukrainienne validée (shared/catalogue-terminologie.ts) au lieu de recopier l'anglais",
        source: "lexique du catalogue",
        confiance: "moyenne",
      });
    } else if (nameClass.category === "code_piece") {
      corrections.push({
        id: anonId(index),
        champ: "name_uk",
        constat: "colonne uk = référence de pièce",
        proposition: "conserver la référence telle quelle et compléter le libellé depuis la fiche source",
        source: "code / nsn / p/n de la même fiche",
        confiance: "haute",
      });
    } else if (nameClass.category === "vide") {
      corrections.push({
        id: anonId(index),
        champ: "name_uk",
        constat: "colonne uk vide",
        proposition: "saisir le libellé ukrainien validé ; à défaut la fiche reste en repli " + (repli.name ?? "aucun"),
        source: "repli documenté pickLocalized",
        confiance: "haute",
      });
    }
  });

  // Nombre de colonnes ignorées de l'export (hors liste blanche).
  const first = items[0];
  if (first && typeof first === "object") {
    summary.colonnes_ignorees = Object.keys(first).filter((key) => !PUBLIC_FIELDS.includes(key)).length;
  }
  summary.corrections_proposees = corrections.length;

  // Le paramètre `generatedSpecs` reste accepté pour les appelants qui
  // connaissent déjà les descriptions générées ; la détection par empreinte
  // couvre le cas sans le drapeau.
  if (options.generatedSpecs === true) summary.descriptions_generees_supposees = true;

  return { summary, rows, corrections, generated: new Set() };
}

/** Synthèse agrégée, sans contenu de fiche. */
export function renderSummary(result, meta = {}) {
  const s = result.summary;
  const date = meta.date ?? new Date().toISOString().slice(0, 10);
  const lines = [];
  lines.push("# Contrôle ukrainien du catalogue · #132 / #156");
  lines.push("");
  lines.push(`Relevé du ${date}. Export de ${s.fiches} fiche(s), ${s.colonnes_lues} colonnes lues, ${s.colonnes_ignorees} colonne(s) ignorée(s).`);
  lines.push("");
  lines.push("## Classement des colonnes ukrainiennes");
  lines.push("");
  lines.push("| Catégorie | name_uk | spec_uk |");
  lines.push("|---|---:|---:|");
  for (const key of ["libelle_uk", "repli_ru", "repli_autre", "code_piece", "vide", "ambigu"]) {
    lines.push(`| ${key} | ${s.par_categorie.name[key] ?? 0} | ${s.par_categorie.spec[key] ?? 0} |`);
  }
  lines.push("");
  lines.push(`Fiches avec un libellé ukrainien : ${s.fiches_avec_libelle_uk}. Fiches sans libellé ukrainien : ${s.fiches_sans_libelle_uk}.`);
  lines.push("");
  lines.push("## Repli affiché par `pickLocalized` (uk → en → ru → tr → ar)");
  lines.push("");
  lines.push("| Repli | name | spec |");
  lines.push("|---|---:|---:|");
  for (const locale of FALLBACK_CHAIN) {
    lines.push(`| ${locale} | ${s.par_langue_repli.name[locale] ?? 0} | ${s.par_langue_repli.spec[locale] ?? 0} |`);
  }
  lines.push("");
  lines.push("## Incohérences des métadonnées visibles");
  lines.push("");
  const kinds = Object.keys(s.incoherences).sort();
  if (!kinds.length) {
    lines.push("Aucune incohérence relevée dans les colonnes lues.");
  } else {
    lines.push("| Type | Nombre |");
    lines.push("|---|---:|");
    for (const kind of kinds) lines.push(`| ${kind} | ${s.incoherences[kind]} |`);
  }
  lines.push("");
  lines.push("## Limites");
  lines.push("");
  lines.push("- Le contrôle ne traduit rien : il classe et signale, il ne remplace aucune valeur.");
  lines.push("- Une valeur cyrillique sans marqueur décisif reste `ambigu` : elle demande une relecture humaine.");
  lines.push("- Les colonnes hors liste blanche de l'export ne sont ni lues ni recopiées.");
  lines.push("- La recette visuelle (clavier, 360 px, 1440 px) reste hors de ce contrôle hors ligne.");
  lines.push("");
  return lines.join("\n") + "\n";
}

/** Exemple de corrections justifiées, anonymisé : jamais de NSN ni de nom réel. */
export function renderCorrections(result, meta = {}) {
  const date = meta.date ?? new Date().toISOString().slice(0, 10);
  const lines = [];
  lines.push("# Exemple de corrections justifiées · #132 / #156");
  lines.push("");
  lines.push(`Relevé du ${date}. Fiches anonymisées (F0001…), aucune référence réelle recopiée.`);
  lines.push("");
  lines.push("Chaque proposition est déduite de la fiche elle-même : référence, repli documenté ou lexique du catalogue. Aucune traduction n'est inventée ; une valeur douteuse reste signalée et non corrigée.");
  lines.push("");
  const items = result.corrections.slice(0, meta.limit ?? 20);
  if (!items.length) {
    lines.push("Aucune correction à proposer sur cet export.");
    return lines.join("\n") + "\n";
  }
  lines.push("| Fiche | Champ | Constat | Proposition | Source | Confiance |");
  lines.push("|---|---|---|---|---|---|");
  for (const item of items) {
    lines.push(`| ${item.id} | ${item.champ} | ${item.constat} | ${item.proposition} | ${item.source} | ${item.confiance} |`);
  }
  lines.push("");
  lines.push(`Total des corrections proposées : ${result.summary.corrections_proposees} (${items.length} affichée(s)).`);
  lines.push("");
  return lines.join("\n") + "\n";
}

function inside(root, candidate) {
  const rel = relative(root, candidate);
  return rel && !isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep);
}

function parseArgs(argv) {
  const args = { exportFile: null, out: null, date: new Date().toISOString().slice(0, 10), limit: 20, check: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--export") args.exportFile = argv[++i];
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--date") args.date = argv[++i];
    else if (a === "--limit") args.limit = Number(argv[++i]) || 20;
    else if (a === "--check") args.check = true;
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.exportFile) {
    console.error("Usage : node scripts/qa-uk-ec.mjs --export <export.json> [--out <dossier>] [--date AAAA-MM-JJ] [--limit N] [--check]");
    process.exit(2);
  }
  const root = process.cwd();
  const exportPath = resolve(root, args.exportFile);
  if (!fs.existsSync(exportPath)) {
    console.error("Export introuvable.");
    process.exit(1);
  }
  let payload;
  try {
    payload = JSON.parse(fs.readFileSync(exportPath, "utf8"));
  } catch {
    console.error("Export JSON illisible.");
    process.exit(1);
  }
  const result = analyseExport(payload);
  console.log(`Fiches lues : ${result.summary.fiches}`);
  console.log(`Libellé uk réel : ${result.summary.par_categorie.name.libelle_uk ?? 0} nom(s), ${result.summary.par_categorie.spec.libelle_uk ?? 0} description(s)`);
  console.log(`Incohérences : ${Object.values(result.summary.incoherences).reduce((a, b) => a + b, 0)}`);
  console.log(`Corrections proposées : ${result.summary.corrections_proposees}`);

  if (args.out) {
    const outDir = resolve(root, args.out);
    if (!inside(root, outDir)) {
      console.error("Dossier de sortie hors du dépôt : refusé.");
      process.exit(1);
    }
    fs.mkdirSync(outDir, { recursive: true });
    const summaryFile = path.join(outDir, `synthese-uk-${args.date}.md`);
    const correctionsFile = path.join(outDir, `corrections-uk-${args.date}.md`);
    fs.writeFileSync(summaryFile, renderSummary(result, args), { encoding: "utf8", mode: 0o600 });
    fs.writeFileSync(correctionsFile, renderCorrections(result, args), { encoding: "utf8", mode: 0o600 });
    console.log(`Synthèse : ${summaryFile}`);
    console.log(`Corrections : ${correctionsFile}`);
  }
  if (args.check && result.corrections.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
