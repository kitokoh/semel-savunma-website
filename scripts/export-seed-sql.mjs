// ── Export du seed en SQL ────────────────────────────────────────────────────
// Écrit `drizzle/migrations/0004_cms_seed.sql` : les pages, les réglages et le
// contenu initial dans les six langues. La migration étant jouée au déploiement,
// la production démarre avec le site complet — sans commande manuelle.
//
//   node scripts/export-seed-sql.mjs
//
// Tous les INSERT sont `ON CONFLICT DO NOTHING` : rejouer la migration ne
// réécrit jamais un texte déjà modifié depuis l'admin.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOCALES = ["tr", "fr", "en", "ar", "ru"];

function loadDict(name) {
  const src = readFileSync(join(root, "client/src/i18n/dictionary.ts"), "utf8");
  const start = src.indexOf(`const ${name}`);
  const brace = src.indexOf("{", start);
  const end = src.indexOf("\n};", brace);
  return eval("({" + src.slice(brace + 1, end) + "})");
}

const manifestSrc = readFileSync(join(root, "client/src/i18n/content-manifest.ts"), "utf8");
const manifest = {};
for (const m of manifestSrc.matchAll(/"([^"]+)":\s*\{\s*page:\s*"([^"]+)",\s*section:\s*"([^"]+)",\s*label:\s*"((?:[^"\\]|\\.)*)"/g)) {
  manifest[m[1]] = { page: m[2], section: m[3], label: JSON.parse(`"${m[4]}"`) };
}

const dict = Object.fromEntries(LOCALES.map((l) => [l, loadDict(l)]));
const q = (v) => (v === null || v === undefined ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);

// [slug, path, title_fr, title_tr, title_ar, title_en, title_ru, sort_order]
const PAGES = [
  ["home", "/", "Accueil", "Ana Sayfa", "الرئيسية", "Home", "Главная", 0],
  ["corporate", "/kurumsal", "Entreprise", "Kurumsal", "الشركة", "Corporate", "О компании", 1],
  ["capabilities", "/kabiliyetler", "Capacités", "Kabiliyetler", "القدرات", "Capabilities", "Возможности", 2],
  ["products", "/urunler", "Produits", "Ürünler", "المنتجات", "Products", "Продукция", 3],
  ["contact", "/iletisim", "Contact", "İletişim", "اتصل بنا", "Contact", "Контакты", 4],
];

const SETTINGS = [
  ["company.name", "Semel Savunma", "Nom de l'entreprise", "company", "text"],
  ["company.legal", "SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ", "Raison sociale", "company", "text"],
  ["company.ncage", "TN127", "Code NCAGE (OTAN)", "company", "text"],
  ["company.founded", "2014", "Année de création", "company", "text"],
  ["contact.email", "info@semelsavunma.com", "E-mail de contact", "contact", "email"],
  ["contact.phone", "+90 532 345 18 74", "Téléphone", "contact", "tel"],
  ["contact.address", "Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B\nKaratay / Konya, Türkiye", "Adresse", "contact", "textarea"],
  ["contact.hours", "Lun – Ven · 08:00 – 18:00 (UTC+3)", "Horaires", "contact", "text"],
  ["social.linkedin", "", "LinkedIn", "social", "url"],
  ["social.x", "", "X (Twitter)", "social", "url"],
  ["social.youtube", "", "YouTube", "social", "url"],
];

let sql = `-- ── CMS : pages, réglages et contenu initial (TR / FR / AR) ────────────────────
-- Généré par scripts/export-seed-sql.mjs — ne pas éditer à la main.
-- Tous les INSERT sont idempotents : rejouer la migration ne réécrit jamais un
-- texte déjà modifié depuis /admin/contenu.

`;
sql += "-- Pages système\n";
for (const p of PAGES) {
  // p = [slug, path, title_fr, title_tr, title_ar, title_en, title_ru, sort_order]
  sql += `INSERT INTO site_pages (slug, path, title_fr, title_tr, title_ar, title_en, title_ru, system, published, in_nav, sort_order)
  VALUES (${q(p[0])}, ${q(p[1])}, ${q(p[2])}, ${q(p[3])}, ${q(p[4])}, ${q(p[5])}, ${q(p[6])}, true, true, true, ${p[7]})
  ON CONFLICT (slug) DO NOTHING;
`;
}

sql += "\n-- Réglages du site\n";
for (const s of SETTINGS) {
  sql += `INSERT INTO site_settings (key, value, label, "group", kind)
  VALUES (${q(s[0])}, ${q(s[1])}, ${q(s[2])}, ${q(s[3])}, ${q(s[4])})
  ON CONFLICT (key) DO NOTHING;
`;
}

sql += "\n-- Contenu éditorial (clé × langue)\n";
const keys = Object.keys(dict.fr);
const CHUNK = 200;
let values = [];
for (const key of keys) {
  const meta = manifest[key] ?? { page: "global", section: "general", label: null };
  for (const locale of LOCALES) {
    const value = dict[locale]?.[key];
    if (typeof value !== "string") continue;
    values.push(
      `(${q(key)}, ${q(locale)}, ${q(value)}, ${q(meta.section)}, ${q(meta.page)}, ${q(meta.label)}, ${q(value.includes("\n") ? "textarea" : "text")})`,
    );
  }
}
for (let i = 0; i < values.length; i += CHUNK) {
  const slice = values.slice(i, i + CHUNK);
  sql += `INSERT INTO content_entries (key, locale, value, section, page_slug, label, kind)\nVALUES\n  ${slice.join(",\n  ")}\nON CONFLICT (key, locale) DO NOTHING;\n`;
}

const out = join(root, "drizzle/migrations/0004_cms_seed.sql");
writeFileSync(out, sql);
console.log(`écrit ${out} — ${values.length} lignes de contenu, ${PAGES.length} pages, ${SETTINGS.length} réglages`);
