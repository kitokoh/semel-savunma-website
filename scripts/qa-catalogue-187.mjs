#!/usr/bin/env node
// ── Inventaire catalogue #187 (photos, références, descriptions) ─────────────
// Commande de contrôle EN LECTURE SEULE sur un catalogue local.
//
//   node --env-file=.env scripts/qa-catalogue-187.mjs \
//     --images client/public --out docs/qualite-catalogue
//
// Écrit un CSV local par code et un bilan agrégé daté dans docs/qualite-catalogue.
// Aucune écriture en base, aucune modification de photo ni de migration.
// Aucune information de connexion dans les fichiers produits.
//
// Les règles de provenance reprennent shared/catalogue-audit.ts (préfixe du
// fichier ou provenance médiathèque uniquement, jamais de déduction depuis le
// contenu de l'image). Un visuel partagé entre plusieurs fiches n'est pas
// compté comme une erreur : il est signalé pour contrôle humain.
import fs from "node:fs";
import path, { isAbsolute, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

export const LOCALES = ["fr", "tr", "en", "ar", "ru", "uk"];
export const FAMILY_VISUALS = [
  "mecanique", "hydraulique", "electromecanique", "electronique",
  "structure", "moteur", "logiciel", "transmission",
];
export const FAMILY_PREFIX = "/images/products/categorie-";

const PROVENANCE_PREFIXES = [
  { prefix: "kkairis-nsn-", source: "kkairis", note: "Photo fournisseur kkairis, rattachée par NSN.", usable: true },
  { prefix: "kkairis-depot-", source: "kkairis_depot", note: "Photo fournisseur kkairis (dépôt).", usable: true },
  { prefix: "verifie-nsn-", source: "web_verifie", note: "Photo web vérifiée à l'œil.", usable: true },
  { prefix: "wbparts-", source: "wbparts", note: "Photo WBParts vérifiée par P/N.", usable: true },
  { prefix: "nsnlookup-", source: "nsnlookup", note: "Photo nsnlookup.", usable: true },
  { prefix: "web-nsn-", source: "web_non_verifie", note: "Import web non vérifié : visuel à vérifier.", usable: false },
  { prefix: "bing-", source: "bing", note: "Recherche d'images Bing non vérifiée.", usable: false },
];

// Marques tierces recherchées dans les libellés pour contrôle humain.
// Correspondance par mot entier, sans conclusion sur l'origine réelle.
export const BRAND_TOKENS = [
  "caterpillar", "komatsu", "cummins", "detroit diesel", "allison", "bosch",
  "volvo", "scania", "mercedes", "daimler", "iveco", "renault", "peugeot",
  "citroen", "ford", "chevrolet", "dodge", "jeep", "gmc", "mack", "kenworth",
  "peterbilt", "freightliner", "oshkosh", "am general", "general dynamics",
  "bae systems", "lockheed", "raytheon", "northrop", "boeing", "airbus",
  "sikorsky", "textron", "rolls-royce", "mtu", "deutz", "perkins", "kubota",
  "yanmar", "isuzu", "hino", "mitsubishi", "toyota", "nissan", "honda",
  "suzuki", "yamaha", "kawasaki", "bmw", "chrysler", "john deere",
  "new holland", "massey ferguson", "fendt", "claas", "valtra", "zetor",
  "ursus", "belarus", "kamaz", "ural", "gaz", "zil", "lada", "timken", "skf",
  "fag", "nsk", "ngk", "denso", "delphi", "valeo", "sachs", "luk", "eaton",
  "parker", "vickers", "rexroth", "sauer", "danfoss", "donaldson", "fleetguard",
  "wix", "fram", "mahle", "brembo", "gates", "dayco", "holset", "garrett",
  "bendix", "delco", "prestolite", "westinghouse", "siemens", "abb", "schneider",
  "honeywell", "rockwell", "emerson", "carrier", "trane", "copeland",
  "kkairis", "kairis", "wbparts",
];

const BRAND_PATTERNS = BRAND_TOKENS.map((token) => ({
  token,
  re: new RegExp(`(^|[^\\p{L}\\p{N}])${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\p{L}\\p{N}])`, "iu"),
}));

function inside(root, path) {
  const rel = relative(root, path);
  return rel && !isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep);
}

export function filePresent(root, key) {
  if (!key.startsWith("/images/") || /[\\:\0?#]/.test(key)) return false;
  const path = resolve(root, key.slice("/images/".length));
  if (!inside(root, path) || !fs.existsSync(path)) return false;
  try {
    const real = fs.realpathSync(path);
    if (!inside(root, real)) return false;
    const stat = fs.statSync(real);
    return stat.isFile() && stat.size > 0;
  } catch { return false; }
}

export function fileNameOf(value) {
  return String(value ?? "").trim().replace(/\\/g, "/").split("/").pop() ?? "";
}

export function isFamilyVisual(key) {
  const value = String(key ?? "").trim();
  return FAMILY_VISUALS.some((family) => value === `${FAMILY_PREFIX}${family}.jpg`);
}

export function mediaIdOf(key) {
  const match = /^\/media\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i.exec(String(key ?? "").trim());
  return match ? match[1].toLowerCase() : null;
}

function isBlank(value) {
  return typeof value !== "string" || value.trim() === "";
}

function provenanceOf(key) {
  const value = String(key ?? "").trim();
  if (!value) return { source: "aucune", note: "Aucune image source.", usable: false };
  if (isFamilyVisual(value) || value === "/images/components.jpg") {
    return { source: "visuel_famille", note: "Visuel technique de secours, pas une photo de la pièce.", usable: false };
  }
  const rawName = fileNameOf(value).toLowerCase();
  if (/(?:^|-)adsiz-tasarim-/.test(rawName)) {
    return { source: "logo_marque", note: "Visuel de marque, pas une pièce.", usable: false };
  }
  if (/^\/(?:media|app-storage\/cms)\//i.test(value)) {
    return { source: "media_interne", note: "Média téléversé depuis l'administration : pièce et droits à vérifier.", usable: false };
  }
  const name = rawName.replace(/^\d+-/, "");
  for (const entry of PROVENANCE_PREFIXES) {
    if (name.startsWith(entry.prefix)) return { source: entry.source, note: entry.note, usable: entry.usable, known: true };
  }
  return { source: "inconnue", note: "Préfixe non reconnu : provenance à documenter.", usable: false, known: false };
}

/**
 * Statut photo d'une fiche.
 * - absence : `image_key` vide ou NULL
 * - image_defaut : visuel de famille ou image générique
 * - fichier_casse : clé non vide dont le fichier (ou le blob /media) est absent
 * - photo_propre : photo produit connue et fichier présent
 * - a_verifier : provenance non vérifiée, inconnue, marque, média interne ou stockage non contrôlable
 */
export function classifyPhoto(imageKey, { imageExists = () => true, mediaExists = () => true } = {}) {
  const key = String(imageKey ?? "").trim();
  if (!key) {
    return { status: "absence", source: "aucune", manualReview: false, note: "Aucune image." };
  }
  const provenance = provenanceOf(key);
  if (key.startsWith("/images/") && !imageExists(key)) {
    return { status: "fichier_casse", source: provenance.source, manualReview: false, note: "Fichier absent ou vide." };
  }
  if (key.startsWith("/media/") && !mediaIdOf(key)) {
    return { status: "fichier_casse", source: provenance.source, manualReview: false, note: "Identifiant média invalide." };
  }
  if (provenance.source === "visuel_famille") {
    return { status: "image_defaut", source: provenance.source, manualReview: false, note: provenance.note };
  }
  const mediaId = mediaIdOf(key);
  if (mediaId) {
    if (!mediaExists(mediaId)) {
      return { status: "fichier_casse", source: provenance.source, manualReview: false, note: "Blob média absent." };
    }
    return { status: "a_verifier", source: provenance.source, manualReview: true, note: provenance.note };
  }
  if (provenance.source === "logo_marque" || provenance.source === "media_interne") {
    return { status: "a_verifier", source: provenance.source, manualReview: true, note: provenance.note };
  }
  if (!provenance.usable) {
    return { status: "a_verifier", source: provenance.source, manualReview: true, note: provenance.note };
  }
  if (key.startsWith("/images/")) {
    return { status: "photo_propre", source: provenance.source, manualReview: false, note: provenance.note };
  }
  return { status: "a_verifier", source: provenance.source, manualReview: true, note: "Stockage non contrôlé localement." };
}

export function brandMentions(product) {
  const fields = [
    "name_fr", "name_tr", "name_en", "name_ar", "name_ru", "name_uk",
    "spec_fr", "spec_tr", "spec_en", "spec_ar", "spec_ru", "spec_uk",
  ];
  const text = fields.map((field) => String(product[field] ?? "")).join(" \n ");
  if (!text.trim()) return [];
  return BRAND_PATTERNS.filter(({ re }) => re.test(text)).map(({ token }) => token).sort();
}

function normalizeRef(value) {
  return String(value ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function describeMissing(product) {
  const names = LOCALES.filter((locale) => isBlank(product[`name_${locale}`]));
  const descriptions = LOCALES.filter((locale) => isBlank(product[`spec_${locale}`]));
  return {
    code: isBlank(product.code),
    nsn: isBlank(product.nsn),
    partNumber: isBlank(product.part_number),
    photo: isBlank(product.image_key),
    names,
    descriptions,
  };
}

/**
 * Audite une liste de lignes `products` (colonnes snake_case) sans toucher à la base.
 * options.imageExists(key) et options.mediaExists(id) sont injectables pour les tests.
 */
export function auditCatalogue(products, options = {}) {
  const all = Array.isArray(products) ? products : [];
  const active = all.filter((row) => row.active === true || row.active === "t" || row.active === 1);
  const inactive = all.length - active.length;

  const photoCounts = { photo_propre: 0, a_verifier: 0, image_defaut: 0, absence: 0, fichier_casse: 0 };
  const sourceCounts = {};
  const sharedByKey = new Map();
  for (const row of active) {
    const key = String(row.image_key ?? "").trim();
    if (!key) continue;
    if (!sharedByKey.has(key)) sharedByKey.set(key, []);
    sharedByKey.get(key).push(row.code);
  }
  const sharedKeys = [...sharedByKey.entries()].filter(([, codes]) => codes.length > 1);
  const sharedRefs = sharedKeys.reduce((sum, [, codes]) => sum + codes.length, 0);
  const sharedKeyCounts = new Map(sharedKeys.map(([key, codes]) => [key, codes.length]));

  const nsnGroups = new Map();
  const pnGroups = new Map();
  for (const row of active) {
    const nsn = normalizeRef(row.nsn);
    if (nsn) {
      if (!nsnGroups.has(nsn)) nsnGroups.set(nsn, []);
      nsnGroups.get(nsn).push(row.code);
    }
    const pn = String(row.part_number ?? "").trim().toUpperCase();
    if (pn) {
      if (!pnGroups.has(pn)) pnGroups.set(pn, []);
      pnGroups.get(pn).push(row.code);
    }
  }
  const conflictingNsn = new Map([...nsnGroups.entries()].filter(([, codes]) => codes.length > 1));
  const conflictingPn = new Map([...pnGroups.entries()].filter(([, codes]) => codes.length > 1));
  const nsnRefs = [...conflictingNsn.values()].reduce((sum, codes) => sum + codes.length, 0);
  const pnRefs = [...conflictingPn.values()].reduce((sum, codes) => sum + codes.length, 0);

  const brandCounts = new Map();
  const missing = {
    code: 0,
    nsn: 0,
    partNumber: 0,
    photo: 0,
    names: Object.fromEntries(LOCALES.map((locale) => [locale, 0])),
    descriptions: Object.fromEntries(LOCALES.map((locale) => [locale, 0])),
  };

  const rows = active.map((row) => {
    const key = String(row.image_key ?? "").trim();
    const photo = classifyPhoto(key, options);
    photoCounts[photo.status] += 1;
    sourceCounts[photo.source] = (sourceCounts[photo.source] ?? 0) + 1;

    const marks = brandMentions(row);
    for (const token of marks) brandCounts.set(token, (brandCounts.get(token) ?? 0) + 1);

    const gaps = describeMissing(row);
    if (gaps.code) missing.code += 1;
    if (gaps.nsn) missing.nsn += 1;
    if (gaps.partNumber) missing.partNumber += 1;
    if (gaps.photo) missing.photo += 1;
    for (const locale of gaps.names) missing.names[locale] += 1;
    for (const locale of gaps.descriptions) missing.descriptions[locale] += 1;

    const nsnKey = normalizeRef(row.nsn);
    const pnKey = String(row.part_number ?? "").trim().toUpperCase();
    const conflicts = [];
    if (nsnKey && conflictingNsn.has(nsnKey)) conflicts.push(`NSN partagé (${conflictingNsn.get(nsnKey).length} fiches)`);
    if (pnKey && conflictingPn.has(pnKey)) conflicts.push(`P/N partagé (${conflictingPn.get(pnKey).length} fiches)`);

    const sharedCount = sharedKeyCounts.get(key) ?? 0;
    return {
      code: String(row.code ?? ""),
      name_fr: String(row.name_fr ?? ""),
      nsn: String(row.nsn ?? ""),
      part_number: String(row.part_number ?? ""),
      category: String(row.category ?? ""),
      platform: String(row.platform ?? ""),
      image_key: key,
      photo_status: photo.status,
      photo_source: photo.source,
      manual_review: photo.manualReview,
      shared_photo: sharedCount > 1,
      shared_count: sharedCount,
      brand_mentions: marks,
      conflicts,
      missing_names: gaps.names,
      missing_descriptions: gaps.descriptions,
    };
  }).sort((a, b) => a.code.localeCompare(b.code));

  return {
    scope: {
      totalProducts: all.length,
      active: active.length,
      inactive,
    },
    photoCounts,
    sourceCounts,
    shared: {
      keys: sharedKeys.length,
      refs: sharedRefs,
      examples: sharedKeys.slice(0, 10).map(([key, codes]) => ({ key, codes: codes.slice().sort(), count: codes.length })),
    },
    conflicts: {
      nsn: { groups: conflictingNsn.size, refs: nsnRefs },
      partNumber: { groups: conflictingPn.size, refs: pnRefs },
    },
    brand: {
      refs: rows.filter((row) => row.brand_mentions.length > 0).length,
      tokens: [...brandCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    },
    missing,
    rows,
  };
}

export function csvCell(value) {
  const clean = String(value ?? "").replace(/[\r\n\t]/g, " ");
  const safe = /^\s*[=+@-]/.test(clean) ? "'" + clean : clean;
  return '"' + safe.replaceAll('"', '""') + '"';
}

// One owner per product. Missing structured codes are never inferred from the name.
export function taskBatches(rows) {
  const batches = { "A-photo-nsn": [], "B-nsn-seul": [], "G-recherche-pn": [], "H-identification": [] };
  for (const row of rows) {
    if (row.photo_status !== "absence") {
      if (isBlank(row.nsn)) batches["B-nsn-seul"].push(row);
    } else if (!isBlank(row.nsn)) batches["A-photo-nsn"].push(row);
    else if (!isBlank(row.part_number)) batches["G-recherche-pn"].push(row);
    else batches["H-identification"].push(row);
  }
  return batches;
}

// Compare what the public list and product page actually select. Keep this
// separate from taskBatches, which intentionally measures the raw database.
export function visiblePhotoAudit(rows, { displayPhoto, detailPhotos, imageExists, mediaExists }) {
  const summary = { visible: 0, fallback: 0, missingWithNsn: 0, missingWithoutNsn: 0, broken: 0, disagreement: 0 };
  const missing = [];
  for (const row of rows) {
    const input = { nsn: row.nsn || null, imageKey: row.image_key || null };
    const key = displayPhoto(input).imageKey?.trim() || "";
    const detail = detailPhotos(input).imageKey?.trim() || "";
    if (detail !== key) summary.disagreement++;
    const media = mediaIdOf(key);
    if (key && (media ? mediaExists(media) : imageExists(key))) {
      summary.visible++;
      if (key !== row.image_key) summary.fallback++;
      continue;
    }
    if (key) summary.broken++;
    if (isBlank(row.nsn)) summary.missingWithoutNsn++;
    else summary.missingWithNsn++;
    missing.push({ ...row, reason: key ? "introuvable" : (row.image_key ? "écarté" : "absent") });
  }
  return { summary, missing };
}

export function visiblePhotoCsv(rows) {
  const fields = ["code", "nsn", "name_fr", "part_number", "category", "platform", "reason"];
  return [fields.map(csvCell).join(";"), ...rows.map(row =>
    fields.map(key => csvCell(row[key])).join(";"))].join("\r\n") + "\r\n";
}

export function renderCsv(audit) {
  const header = [
    "code", "nom_fr", "nsn", "part_number", "famille", "plateforme", "image_key",
    "statut_photo", "source_image", "visuel_a_verifier", "photo_partagee",
    "nb_fiches_meme_photo", "mentions_marque", "references_conflictuelles",
    "noms_manquants", "descriptions_manquantes",
  ];
  const lines = [header.map(csvCell).join(";")];
  for (const row of audit.rows) {
    lines.push([
      row.code, row.name_fr, row.nsn, row.part_number, row.category, row.platform, row.image_key,
      row.photo_status, row.photo_source, row.manual_review ? "oui" : "non",
      row.shared_photo ? "oui" : "non", row.shared_count || "",
      row.brand_mentions.join(", "), row.conflicts.join(", "),
      row.missing_names.join(", "), row.missing_descriptions.join(", "),
    ].map(csvCell).join(";"));
  }
  return lines.join("\r\n") + "\r\n";
}

export function renderReport(audit, { date, csvFile, imagesDir }) {
  const pct = (n) => `${(100 * n / Math.max(audit.scope.active, 1)).toFixed(1)} %`;
  const photoLabels = {
    photo_propre: "Fichier présent avec un préfixe reconnu, identité à confirmer",
    a_verifier: "Visuel à vérifier manuellement (provenance non vérifiée, inconnue, marque ou média interne)",
    image_defaut: "Image par défaut (visuel de famille ou générique)",
    absence: "Absence de photo (`image_key` vide ou NULL)",
    fichier_casse: "Fichier cassé (fichier ou blob média absent)",
  };
  const missingRows = [
    ["Code produit vide", "code", audit.missing.code],
    ["NSN vide", "nsn", audit.missing.nsn],
    ["`part_number` vide", "part_number", audit.missing.partNumber],
    ...LOCALES.map((locale) => [`Nom ${locale.toUpperCase()} vide`, `name_${locale}`, audit.missing.names[locale]]),
    ...LOCALES.map((locale) => [`Descriptif ${locale.toUpperCase()} vide`, `spec_${locale}`, audit.missing.descriptions[locale]]),
  ];
  return `# Inventaire catalogue #187 — ${date}

## Périmètre

- **Base locale uniquement** : relevé en lecture seule sur le catalogue local. Aucun accès production n'a été utilisé ; les chiffres de production ne sont pas vérifiés dans ce bilan.
- ${audit.scope.totalProducts} produits au total, dont **${audit.scope.active} fiches actives** et ${audit.scope.inactive} inactives.
- Racine des images contrôlée : \`${imagesDir}\` (les médias \`/media/<uuid>\` sont contrôlés dans \`media_blobs\`).
- Aucune modification de la base, des photos, des migrations ou des pages partagées.
- Fichier par code : \`${csvFile}\` (séparateur \`;\`, UTF-8, trié par code).

## Photos (fiches actives)

| Statut | Fiches | Part |
|---|---:|---:|
${Object.entries(audit.photoCounts).map(([status, count]) => `| ${status} — ${photoLabels[status]} | ${count} | ${pct(count)} |`).join("\n")}

Photos **partagées** entre plusieurs fiches actives : ${audit.shared.keys} clé(s), ${audit.shared.refs} fiche(s).
Un visuel partagé n'est pas nécessairement une erreur : il est signalé pour contrôle humain.
${audit.shared.examples.length ? `Exemples : ${audit.shared.examples.slice(0, 5).map((item) => `\`${item.key}\` (${item.count} fiches)`).join(", ")}.` : ""}

Provenance reconnue par préfixe de fichier (aucune déduction depuis le contenu de l'image) :
${Object.entries(audit.sourceCounts).sort((a, b) => b[1] - a[1]).map(([source, count]) => `- ${source} : ${count}`).join("\n")}

## Champs manquants (fiches actives)

| Champ | Fiches vides |
|---|---:|
${missingRows.map(([label, , count]) => `| ${label} | ${count} |`).join("\n")}

## Contrôles humains

| Contrôle | Fiches signalées |
|---|---:|
| Mentions de marque tierce dans un libellé ou un descriptif | ${audit.brand.refs} |
| NSN partagé par plusieurs fiches actives | ${audit.conflicts.nsn.refs} fiches (${audit.conflicts.nsn.groups} groupes) |
| \`part_number\` identique sur plusieurs fiches actives | ${audit.conflicts.partNumber.refs} fiches (${audit.conflicts.partNumber.groups} groupes) |

${audit.brand.tokens.length ? `Marques relevées (à vérifier, sans conclusion sur l'origine) : ${audit.brand.tokens.slice(0, 15).map(([token, count]) => `${token} (${count})`).join(", ")}.` : "Aucune mention de marque tierce relevée."}

Les mentions de marque et les références conflictuelles sont des signaux à contrôler humainement. Aucune origine, aucun NSN et aucune suppression ne sont déduits automatiquement.

## Reproduction

\`\`\`sh
node --env-file=.env scripts/qa-catalogue-187.mjs --images ${imagesDir} --out docs/qualite-catalogue
node --test scripts/qa-catalogue-187.test.mjs
\`\`\`

La commande ouvre la base en transaction \`READ ONLY\`, n'écrit que les deux fichiers de \`docs/qualite-catalogue\` et n'affiche aucune information de connexion.
`;
}

function parseArgs(argv) {
  const args = { images: "client/public", out: "docs/qualite-catalogue", date: new Date().toISOString().slice(0, 10) };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key === "--help" || key === "-h") {
      console.log("Usage: node --env-file=.env scripts/qa-catalogue-187.mjs [--images client/public] [--out dossier] [--date YYYY-MM-DD] [--lots | --vitrine]. Pour --vitrine, choisir un nouveau dossier privé avec chemin absolu hors dépôt.");
      process.exit(0);
    }
    if (key === "--vitrine") { args.vitrine = true; continue; }
    if (key === "--lots") {
      args.lots = true;
      continue;
    }
    if (key === "--images" || key === "--out" || key === "--date") {
      const value = argv[++i];
      if (!value) throw new Error(`Valeur manquante pour ${key}`);
      args[key.slice(2)] = value;
      continue;
    }
    throw new Error(`Option inconnue : ${key}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(args.date)) throw new Error("--date doit être AAAA-MM-JJ");
  if (args.lots && args.vitrine) throw new Error("Choisir --lots ou --vitrine");
  return args;
}

export function localDatabaseUrl(value) {
  const url = new URL(value);
  if (!["postgresql:", "postgres:"].includes(url.protocol)
    || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    || [...url.searchParams.keys()].some(key => !["sslmode", "application_name", "schema"].includes(key))) {
    throw new Error("Cet inventaire exige une base PostgreSQL locale.");
  }
  return url.href;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL absent : relancer avec --env-file=.env");
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: localDatabaseUrl(process.env.DATABASE_URL) });
  await client.connect();
  let products = [];
  let mediaIds = new Set();
  try {
    await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const result = await client.query(`
      select code, name_fr, name_tr, name_en, name_ar, name_ru, name_uk,
             spec_fr, spec_tr, spec_en, spec_ar, spec_ru, spec_uk,
             nsn, part_number, category, platform, image_key, active
      from products
      order by code
    `);
    products = result.rows;
    const media = await client.query("select media_id from media_blobs where content_type like 'image/%' and length(trim(data_base64))>0");
    mediaIds = new Set(media.rows.map((row) => String(row.media_id).toLowerCase()));
    await client.query("ROLLBACK");
  } finally {
    await client.end();
  }

  const imageRoot = fs.realpathSync(path.resolve(args.images, "images"));
  const checks = {
    imageExists: (key) => filePresent(imageRoot, key),
    mediaExists: (id) => mediaIds.has(String(id).toLowerCase()),
  };
  const audit = auditCatalogue(products, checks);
  if (args.vitrine) {
    // The real resolver indexes client/public from the current working directory.
    if (process.env.NODE_ENV === "production" || imageRoot !== fs.realpathSync("client/public/images")
        || !path.isAbsolute(args.out) || inside(process.cwd(), args.out)
        || path.resolve(args.out) === process.cwd()) throw new Error("Use a private absolute output path outside the repository");
    const { tsImport } = await import("tsx/esm/api");
    const resolver = await tsImport("../server/catalogue-photos.ts", import.meta.url);
    const { summary, missing } = visiblePhotoAudit(audit.rows, { ...checks, ...resolver });
    fs.mkdirSync(args.out, { recursive: true, mode: 0o700 });
    const actualOut = fs.realpathSync(args.out);
    if (inside(process.cwd(), actualOut) || actualOut === process.cwd()) throw new Error("Private output required");
    for (const [group, rows] of [
      ["nsn", missing.filter(row => !isBlank(row.nsn))],
      ["identification", missing.filter(row => isBlank(row.nsn))],
    ]) {
      fs.writeFileSync(path.join(actualOut, `vitrine-187-${args.date}-${group}.csv`),
        "\uFEFF" + visiblePhotoCsv(rows), { encoding: "utf8", mode: 0o600, flag: "wx" });
    }
    console.log("Vitrine", JSON.stringify(summary));
    if (summary.broken || summary.disagreement) process.exitCode = 1;
    return;
  }
  fs.mkdirSync(args.out, { recursive: true });
  const csvFile = path.posix.join(args.out.replace(/\\/g, "/"), `catalogue-187-${args.date}.csv`);
  const reportFile = path.posix.join(args.out.replace(/\\/g, "/"), `bilan-187-${args.date}.md`);
  fs.writeFileSync(csvFile, "\uFEFF" + renderCsv(audit), { encoding: "utf8", mode: 0o600 });
  if (args.lots) {
    for (const [label, rows] of Object.entries(taskBatches(audit.rows))) {
      const file = path.join(args.out, `catalogue-187-${args.date}-${label}.csv`);
      fs.writeFileSync(file, "\uFEFF" + renderCsv({ rows }), { encoding: "utf8", mode: 0o600 });
      console.log(`${label} — ${rows.length} fiches`);
    }
  }
  fs.writeFileSync(reportFile, renderReport(audit, { date: args.date, csvFile, imagesDir: args.images }), "utf8");
  console.log(`Bilan : ${reportFile}`);
  console.log(`CSV : ${csvFile} (${audit.rows.length} fiches actives)`);
  console.log(`Photos : ${JSON.stringify(audit.photoCounts)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    console.error("Échec de l'inventaire #187. Vérifier la base locale, les options et les dossiers.");
    process.exit(1);
  });
}
