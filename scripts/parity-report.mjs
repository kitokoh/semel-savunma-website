#!/usr/bin/env node
// ── Rapport de parité avec le site d'origine (issue #15) ─────────────────────
//
//   node scripts/parity-report.mjs
//
// Vérifie, sur le dépôt, que chaque donnée relevée sur messavunma.com est bien
// reprise : pages institutionnelles et légales, catalogue (références et
// catégories), coordonnées et identifiants société, médias. Le rapport est
// écrit dans `docs/parite-site-origine.md` et le script sort en erreur (1) si
// un point manque — il peut donc tourner en CI.
//
// Aucun chiffre n'est saisi à la main : les comptes sont lus dans les fichiers
// (migrations SQL, contenu TypeScript), les attendus viennent de l'issue #15
// (relevé du site d'origine) et sont rappelés en tête du rapport.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const MIG = join(root, "drizzle/migrations");

const rows = [];
let failures = 0;

function check(label, expected, actual, ok, note = "") {
  if (!ok) failures += 1;
  rows.push({ label, expected, actual, ok, note });
}

// ── Catalogue : références et catégories ────────────────────────────────────
// Chaque référence est une ligne `  ('CODE',…)` dans un INSERT de `products`.
// Le catalogue est découpé en 18 INSERT (un par tranche de ~200 lignes) pour
// rester lisible : on compte les lignes de toutes les instructions.
const productCodes = new Set();
for (const file of readdirSync(MIG).filter((f) => f.endsWith(".sql"))) {
  const sql = readFileSync(join(MIG, file), "utf8");
  for (const block of sql.matchAll(/INSERT INTO "?products"?[\s\S]*?;/g)) {
    for (const m of block[0].matchAll(/^\s{2}\('([^']+)',/gm)) productCodes.add(m[1]);
  }
}
const catalogSql = read("drizzle/migrations/0009_catalogue_complet_data.sql");
const categoryBlocks = [...catalogSql.matchAll(/INSERT INTO product_categories[\s\S]*?;/g)];
const categoryCount = categoryBlocks.reduce(
  (n, b) => n + (b[0].match(/^\s{2}\('/gm) ?? []).length,
  0,
);

// Détails de fiche (tableaux techniques, références alternatives) importés.
const detailUpdates = new Set(
  [...read("drizzle/migrations/0021_catalogue_details_legacy.sql").matchAll(/WHERE "code" = '([^']+)'/g)].map((m) => m[1]),
);

check("Références catalogue importées", "3 479", String(productCodes.size), productCodes.size >= 3479);
check("Catégories de plateforme", "20", String(categoryCount), categoryCount >= 20);
check("Fiches avec détails techniques", "> 0", String(detailUpdates.size), detailUpdates.size > 0);

// ── Pages institutionnelles ─────────────────────────────────────────────────
const institutional = read("client/src/content/institutional.ts");
// La traduction anglaise vit dans `institutional.en.ts` (issue #12) : le compte
// des langues additionne les deux fichiers.
const institutionalEn = read("client/src/content/institutional.en.ts");
const INSTITUTIONAL_SLUGS = ["arge", "uretim", "tedarik", "sertifikalar", "referanslar"];
const pagesMigration = read("drizzle/migrations/0017_pages_institutionnelles_legales.sql");
const countSlugs = (src) => (slug) => (src.match(new RegExp(`slug: "${slug}"`, "g")) ?? []).length;
for (const slug of INSTITUTIONAL_SLUGS) {
  const inContent = countSlugs(institutional)(slug) + countSlugs(institutionalEn)(slug);
  check(
    `Page /kurumsal/${slug}`,
    "TR + FR + AR + EN",
    `${inContent} langue(s)`,
    inContent === 4 && pagesMigration.includes(`'${slug}'`),
  );
}

// ── Pages légales ───────────────────────────────────────────────────────────
const LEGAL = [
  ["mesafeli-satis-sozlesmesi", "client/src/content/legal-mesafeli.ts", 9],
  ["kisisel-veriler-politikasi", "client/src/content/legal-kvkk.ts", 1],
  ["gizlilik-ve-guvenlik", "client/src/content/legal-gizlilik.ts", 1],
  ["iptal-ve-iade", "client/src/content/legal-iptal.ts", 1],
];
for (const [slug, file, minSections] of LEGAL) {
  const src = read(file);
  // `bodyEn` vient de `legal-<slug>.en.ts` (issue #10) : on lit les deux fichiers.
  const en = read(file.replace(/\.ts$/, ".en.ts"));
  const bodies = ["bodyTr", "bodyFr", "bodyAr"].filter((b) => src.includes(`${b}: [`));
  // Le fichier anglais est un tableau exporté sous le nom `bodyEn`.
  if (/export const bodyEn\b/.test(en)) bodies.push("bodyEn");
  // Sections d'origine (TR) : le texte anglais est vérifié séparément ci-dessous.
  const sections = (src.match(/kind: "h"/g) ?? []).length / 3;
  const enSections = (en.match(/kind: "h"/g) ?? []).length;
  check(
    `Page /yasal/${slug}`,
    `${minSections}+ section(s), TR/FR/AR/EN`,
    `${Math.round(sections)} section(s), ${bodies.length} langue(s)`,
    bodies.length === 4 && sections >= minSections && pagesMigration.includes(`'${slug}'`),
  );
  // La version anglaise doit couvrir les mêmes sections que l'original.
  check(
    `Page /yasal/${slug} (EN)`,
    `${Math.round(sections)} section(s)`,
    `${enSections} section(s)`,
    enSections === Math.round(sections),
  );
}

// ── Données société (issue #13) ─────────────────────────────────────────────
const legal = read("client/src/content/legal.ts");
const settings = read("drizzle/migrations/0025_donnees_societe.sql");
// Les valeurs attendues sont celles des documents officiels fournis par la
// société (plaque fiscale du 28.11.2024 et fiche NCAGE TN127 du 20.11.2025),
// pas celles de l'ancien site : la migration `0034_identite_officielle` fait
// autorité pour une base existante. MERSİS et sicil n'y figurent pas — ils sont
// donc vérifiés comme « à fournir », pas comme conformes ni absents.
const official = read("drizzle/migrations/0034_identite_officielle.sql");
const COMPANY_CHECKS = [
  ["Raison sociale", "SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ"],
  ["Adresse", "Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B"],
  ["Téléphone", "+90 532 345 18 74"],
  ["E-mail", "info@semelsavunma.com"],
  ["Vergi no", "6191302258"],
  ["NCAGE", "TN127"],
];
for (const [label, value] of COMPANY_CHECKS) {
  const present = legal.includes(value) || settings.includes(value) || official.includes(value);
  check(label, value, present ? "présent" : "absent", present);
}
// Non fournis par les documents officiels : signalés, jamais inventés.
for (const [label, value] of [
  ["MERSİS", "0619118706600001"],
  ["Sicil", "64584"],
]) {
  const present = legal.includes(value) || settings.includes(value) || official.includes(value);
  check(label, value, present ? "présent" : "à fournir (absent des documents)", present);
}
const footer = read("client/src/components/SiteFooter.tsx");
check("WhatsApp", "wa.me/<téléphone>", footer.includes("wa.me/") ? "présent" : "absent", footer.includes("wa.me/"));
const contact = read("client/src/pages/Contact.tsx");
// Le lien est construit dans company-contact.ts (mapsHref) et posé par Contact.tsx.
const mapsLink =
  contact.includes("google.com/maps") || read("client/src/lib/company-contact.ts").includes("google.com/maps");
check("Lien Google Maps", "présent", mapsLink ? "présent" : "absent", mapsLink);
check("NSPA eProcurement", "présent", `${footer.includes('footer.nspa') && settings.includes("contact.nspa") ? "présent" : "absent"}`, footer.includes("footer.nspa") && settings.includes("contact.nspa"));

// ── Médias ──────────────────────────────────────────────────────────────────
const media = read("client/src/content/legacy-media.ts");
const isoCount = (media.match(/iso-\d+\.webp/g) ?? []).length;
const refCount = Number((media.match(/length: (\d+)/) ?? [])[1] ?? 0);
check("Certificats ISO", "10", String(isoCount), isoCount === 10);
check("Logos de références", "10", String(refCount), refCount === 10);
for (const f of ["iso-1.webp", "iso-10.webp", "brand-1.webp", "brand-10.webp"]) {
  check(`Fichier médias ${f}`, "présent", existsSync(join(root, "client/public/images/legacy", f)) ? "présent" : "absent", existsSync(join(root, "client/public/images/legacy", f)));
}

// ── Formulaire de retour (issue #19) ────────────────────────────────────────
const app = read("client/src/App.tsx");
check("Route /iade-ve-iptal-formu", "présente", app.includes('"/iade-ve-iptal-formu"') ? "présente" : "absente", app.includes('"/iade-ve-iptal-formu"'));
check("Route /iade-ve-iptal (pied de page d'origine)", "présente", app.includes('"/iade-ve-iptal"') ? "présente" : "absente", app.includes('"/iade-ve-iptal"'));

// ── Rapport ─────────────────────────────────────────────────────────────────
const line = (r) => `| ${r.ok ? "✅" : "❌"} | ${r.label} | ${r.expected} | ${r.actual} |`;
const md = [
  "# Parité de contenu avec le site d'origine",
  "",
  "Généré par `node scripts/parity-report.mjs` (issue #15). Chaque ligne est lue",
  "dans le dépôt au moment du lancement : le rapport ne contient aucun chiffre saisi",
  "à la main. Relancer le script après un import ou une modification de contenu.",
  "",
  `**Résultat : ${rows.length - failures}/${rows.length} points conformes.**`,
  "",
  "| | Point | Attendu (site d'origine) | Constaté |",
  "|---|---|---|---|",
  ...rows.map(line),
  "",
  "## Écarts connus, assumés",
  "",
  "- Les **3 479 références** proviennent du relevé du site d'origine ; le code stock",
  "  et le NSN sont repris tels quels, les désignations EN/RU retombent sur le TR",
  "  quand le site n'en publie pas.",
  "- Les **logos de références** ne sont pas légendés : le site d'origine n'en publie",
  "  pas la liste, on n'invente donc aucun nom d'organisme.",
  "- L'ancien numéro de téléphone et l'ancienne adresse (`Fevziçakmak Mah.`) des",
  "  migrations historiques sont remplacés par ceux de la société (migration 0019) ;",
  "  les seeds 0004 restent inchangés car une migration appliquée ne se réécrit pas.",
  "",
].join("\n");

writeFileSync(join(root, "docs/parite-site-origine.md"), md, "utf8");
console.log(md.split("\n").slice(0, 8).join("\n"));
console.log(`\n${rows.length - failures}/${rows.length} points conformes → docs/parite-site-origine.md`);
process.exit(failures === 0 ? 0 : 1);
