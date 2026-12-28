#!/usr/bin/env node
// Manifeste de provenance des visuels produit (issue #20).
//
// Lit l'inventaire `docs/visuels-produit.csv` (une ligne par référence active)
// et le dossier `client/public/images/products`, puis écrit :
//   - docs/visuels-produit-provenance.csv  (séparateur `;`, une ligne par référence)
//   - docs/visuels-produit-provenance.json (même contenu, structuré)
//
// La provenance est déduite du préfixe du fichier, jamais d'une ressemblance
// visuelle. Un fichier dont le préfixe n'est pas reconnu reste `inconnue` et
// n'est jamais présenté comme une photo confirmée.
//
// Usage : node scripts/build-visuels-manifest.mjs [--check]
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CSV_IN = join(ROOT, "docs", "visuels-produit.csv");
const CSV_OUT = join(ROOT, "docs", "visuels-produit-provenance.csv");
const JSON_OUT = join(ROOT, "docs", "visuels-produit-provenance.json");
const IMAGES = join(ROOT, "client", "public", "images", "products");

/** Provenance connue, par préfixe de fichier. */
export const PROVENANCE = [
  { prefix: "kkairis-nsn-", source: "kkairis", licence: "a_verifier", note: "Photo fournisseur kkairis, rattachée par NSN." },
  { prefix: "kkairis-depot-", source: "kkairis", licence: "a_verifier", note: "Photo fournisseur kkairis (dépôt)." },
  { prefix: "verifie-nsn-", source: "web_verifie", licence: "a_verifier", note: "Photo web vérifiée à l'œil (docs/photos-web-verifiees.md)." },
  { prefix: "web-nsn-", source: "web_non_verifie", licence: "non_verifiee", note: "Import web non vérifié : jamais affichée (displayPhoto la masque)." },
  { prefix: "bing-", source: "bing", licence: "non_verifiee", note: "Recherche d'images Bing, non vérifiée." },
  { prefix: "wbparts-", source: "wbparts", licence: "a_verifier", note: "Photo WBParts vérifiée par P/N." },
  { prefix: "nsnlookup-", source: "nsnlookup", licence: "a_verifier", note: "Photo nsnlookup." },
];

export function classifyProvenance(filename) {
  // Les lots historiques numérotent les fichiers (« 002-kkairis-depot-… ») :
  // le préfixe de lot ne doit pas masquer la provenance.
  const name = String(filename ?? "").trim().replace(/^.*\//, "").replace(/^\d+-/, "");
  if (!name) return { source: "aucune", licence: "sans_objet", note: "Aucune image source." };
  if (/(?:^|-)adsiz-tasarim-/.test(name)) {
    return { source: "logo_marque", licence: "interne", note: "Visuel de marque, pas une pièce : ne doit pas illustrer une fiche." };
  }
  for (const p of PROVENANCE) {
    if (name.startsWith(p.prefix)) return { source: p.source, licence: p.licence, note: p.note };
  }
  return { source: "inconnue", licence: "inconnue", note: "Préfixe non reconnu : provenance à documenter avant publication." };
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  const header = lines.shift().split(";");
  return lines.map((line) => {
    const cells = line.split(";");
    const row = {};
    header.forEach((h, i) => (row[h] = cells[i] ?? ""));
    return row;
  });
}

function main() {
  if (!existsSync(CSV_IN)) {
    console.error("Inventaire introuvable : " + CSV_IN);
    process.exit(1);
  }
  const rows = parseCsv(readFileSync(CSV_IN, "utf8"));
  const files = new Set(existsSync(IMAGES) ? readdirSync(IMAGES) : []);
  const out = rows.map((r) => {
    const image = (r.image ?? "").trim();
    const prov = classifyProvenance(image);
    const present = image ? files.has(image) : false;
    const ko = image && present ? Math.round(statSync(join(IMAGES, image)).size / 102.4) / 10 : null;
    return {
      code: r.code ?? "",
      nsn: r.nsn ?? "",
      image,
      etat: r.etat ?? "",
      source: prov.source,
      licence: prov.licence,
      fichier_present: image ? (present ? "oui" : "non") : "sans_objet",
      ko: ko ?? "",
      note_provenance: prov.note,
    };
  });
  const header = ["code", "nsn", "image", "etat", "source", "licence", "fichier_present", "ko", "note_provenance"];
  const csv = [header.join(";"), ...out.map((r) => header.map((h) => String(r[h]).replaceAll(";", ",")).join(";"))].join("\n") + "\n";
  const summary = out.reduce((acc, r) => {
    acc[r.source] = (acc[r.source] ?? 0) + 1;
    return acc;
  }, {});
  const payload = { generatedAt: new Date().toISOString(), total: out.length, parSource: summary, lignes: out };
  if (process.argv.includes("--check")) {
    console.log(JSON.stringify({ total: out.length, parSource: summary }, null, 2));
    return;
  }
  writeFileSync(CSV_OUT, csv, "utf8");
  writeFileSync(JSON_OUT, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`Manifeste écrit : ${out.length} références, ${Object.keys(summary).length} sources.`);
}

if (process.argv[1] && process.argv[1].endsWith("build-visuels-manifest.mjs")) main();
