// ── Seed du CMS ──────────────────────────────────────────────────────────────
// Idempotent : peut être relancé sans dupliquer ni écraser un contenu déjà
// modifié depuis l'admin (on n'insère que ce qui manque).
//
//   node scripts/seed-cms.mjs
//
// Crée : les pages système, les réglages du site, et le contenu initial dans
// les six langues (repris du dictionnaire compilé, donc identique au site
// d'origine — l'admin peut ensuite tout réécrire).
import "dotenv/config";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const LOCALES = ["fr", "en", "ar", "tr", "ru", "uk"];

// Le dictionnaire est un module TS : on en extrait les objets par évaluation
// contrôlée du littéral (même approche que le générateur de manifeste).
function loadDictionaries() {
  const src = readFileSync(join(root, "client/src/i18n/dictionary.ts"), "utf8");
  const out = {};
  for (const name of LOCALES) {
    const start = src.indexOf(`const ${name}`);
    const brace = src.indexOf("{", start);
    const end = src.indexOf("\n};", brace);
    const body = src.slice(brace + 1, end);
    out[name] = eval("({" + body + "})");
  }
  return out;
}

function loadManifest() {
  const src = readFileSync(join(root, "client/src/i18n/content-manifest.ts"), "utf8");
  const out = {};
  const re = /"([^"]+)":\s*\{\s*page:\s*"([^"]+)",\s*section:\s*"([^"]+)",\s*label:\s*"((?:[^"\\]|\\.)*)"/g;
  let m;
  while ((m = re.exec(src))) {
    out[m[1]] = { page: m[2], section: m[3], label: JSON.parse(`"${m[4]}"`) };
  }
  return out;
}

const PAGES = [
  { slug: "home", path: "/", fr: "Accueil", en: "Home", ar: "الرئيسية", tr: "Ana Sayfa", ru: "Главная", uk: "Головна", order: 0 },
  { slug: "corporate", path: "/kurumsal", fr: "Entreprise", en: "Company", ar: "الشركة", tr: "Kurumsal", ru: "Компания", uk: "Компанія", order: 1 },
  { slug: "capabilities", path: "/kabiliyetler", fr: "Capacités", en: "Capabilities", ar: "القدرات", tr: "Kabiliyetler", ru: "Возможности", uk: "Можливості", order: 2 },
  { slug: "products", path: "/urunler", fr: "Produits", en: "Products", ar: "المنتجات", tr: "Ürünler", ru: "Продукция", uk: "Продукція", order: 3 },
  { slug: "contact", path: "/iletisim", fr: "Contact", en: "Contact", ar: "اتصل بنا", tr: "İletişim", ru: "Контакты", uk: "Контакти", order: 4 },
];

const SETTINGS = [
  { key: "company.name", value: "Semel Savunma", label: "Nom de l'entreprise", group: "company", kind: "text" },
  { key: "company.legal", value: "Semel Savunma Sanayi ve Ticaret A.Ş.", label: "Raison sociale", group: "company", kind: "text" },
  { key: "company.founded", value: "2005", label: "Année de création", group: "company", kind: "text" },
  { key: "contact.email", value: "info@semelsavunma.com", label: "E-mail de contact", group: "contact", kind: "email" },
  { key: "contact.phone", value: "+90 332 000 00 00", label: "Téléphone", group: "contact", kind: "tel" },
  { key: "contact.address", value: "Organized Industrial Zone\nKonya, Türkiye", label: "Adresse", group: "contact", kind: "textarea" },
  { key: "contact.hours", value: "Lun – Ven · 08:00 – 18:00 (UTC+3)", label: "Horaires", group: "contact", kind: "text" },
  { key: "social.linkedin", value: "", label: "LinkedIn", group: "social", kind: "url" },
  { key: "social.x", value: "", label: "X (Twitter)", group: "social", kind: "url" },
  { key: "social.youtube", value: "", label: "YouTube", group: "social", kind: "url" },
];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL manquant.");
    process.exit(1);
  }
  const client = new pg.Client({ connectionString: url });
  await client.connect();

  const dict = loadDictionaries();
  const manifest = loadManifest();

  // ── Pages ──
  for (const p of PAGES) {
    await client.query(
      `INSERT INTO site_pages (slug, path, title_fr, title_en, title_ar, title_tr, title_ru, title_uk,
                               system, published, in_nav, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true,true,true,$9)
       ON CONFLICT (slug) DO NOTHING`,
      [p.slug, p.path, p.fr, p.en, p.ar, p.tr, p.ru, p.uk, p.order],
    );
  }
  console.log(`pages: ${PAGES.length} vérifiées`);

  // ── Réglages ──
  for (const s of SETTINGS) {
    await client.query(
      `INSERT INTO site_settings (key, value, label, "group", kind)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (key) DO NOTHING`,
      [s.key, s.value, s.label, s.group, s.kind],
    );
  }
  console.log(`réglages: ${SETTINGS.length} vérifiés`);

  // ── Contenu ──
  // On n'insère que les clés absentes : un texte déjà retouché dans l'admin
  // n'est jamais écrasé par un redéploiement.
  let inserted = 0;
  const keys = Object.keys(dict.fr);
  for (const key of keys) {
    const meta = manifest[key] ?? { page: "global", section: "general", label: null };
    for (const locale of LOCALES) {
      const value = dict[locale]?.[key];
      if (typeof value !== "string") continue;
      const res = await client.query(
        `INSERT INTO content_entries (key, locale, value, section, page_slug, label, kind)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (key, locale) DO NOTHING`,
        [key, locale, value, meta.section, meta.page, meta.label, value.includes("\n") ? "textarea" : "text"],
      );
      inserted += res.rowCount ?? 0;
    }
  }
  console.log(`contenu: ${inserted} lignes insérées (${keys.length} clés × ${LOCALES.length} langues)`);

  await client.end();
  console.log("Seed terminé.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
