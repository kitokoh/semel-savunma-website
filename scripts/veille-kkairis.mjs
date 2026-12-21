// ── Veille kkairis.com → migration d'import ──────────────────────────────────
//
// Lit les pages produit du fournisseur kkairis.com (sitemaps produit), ne garde
// que celles dont le NSN n'est pas encore dans `products`, et écrit une
// migration SQL idempotente qui les ajoute.
//
//   node scripts/veille-kkairis.mjs --limite 40 --sortie /tmp/kkairis.sql
//   node scripts/veille-kkairis.mjs                 # toutes les pages
//
// Ce que le script ne fait pas : inventer une traduction, une famille
// technique ou une photo. Les fiches sont créées avec le libellé source du
// fournisseur dans les trois langues obligatoires, la famille « mecanique » et
// le rameau que kkairis indique (rapproché des slugs connus). Le reste se
// complète dans l'administration.
import { createWriteStream } from "node:fs";
import { writeFile } from "node:fs/promises";
import pg from "pg";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

const SITEMAPS = [
  "https://kkairis.com/product-sitemap.xml",
  "https://kkairis.com/product-sitemap2.xml",
  "https://kkairis.com/product-sitemap3.xml",
  "https://kkairis.com/product-sitemap4.xml",
];

// Libellé de catégorie kkairis → slug de `product_categories` déjà en base.
// Seuls les rameaux réellement présents sont rapprochés ; le reste va dans
// « diger-urunler » (Autres produits).
const SLUGS = {
  "M109 A1, A2 / M110 A1, A2": "m109-a1-a2-m110-a1-a2",
  "M-1117": "m-1117-serisi",
  "M113 A1, A2, A3 / M577 A2 / M901": "m113-a1-a2-a3-m577-a2-m901",
  "M48A5 / M60 / MOLF": "m48a5-m60-molf",
  "M88A1, A2": "m88a1-a2",
  "LEO 1A5": "leo1a5",
  "Hummer / HMMWV": "hummer",
  "M911 OSHKOSH": "m-911-serisi",
  "M-SERIES TRUCKS": "m-serisi-kamyonlar",
  "M/S 240GD": "m-s-240gd",
  "M/S 290GDT": "m-s-290gdt",
  "M/S 290GD": "m-s-290gdt",
  "STEYR 680M": "diger-urunler",
  "Uncategorized": "diger-urunler",
};

const args = process.argv.slice(2);
const limite = Number(args[args.indexOf("--limite") + 1]) || 0;
const sortie = args.includes("--sortie") ? args[args.indexOf("--sortie") + 1] : null;

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchTexte(url, essais = 3) {
  for (let i = 0; i < essais; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": UA }, redirect: "follow" });
      if (r.ok) return await r.text();
      if (r.status === 404) return null;
    } catch {
      /* nouvel essai */
    }
    await pause(400 * (i + 1));
  }
  return null;
}

function extraireNsn(texte) {
  const m = texte.match(/(\d{4})-(\d{2})-(\d{3})-(\d{4})/);
  return m ? m[0] : null;
}
function extraireNsnColle(texte) {
  const m = texte.match(/nsn[\s_-]*(?:flat)?\s*:?\s*(\d{10,13})/i);
  return m ? m[1] : null;
}
function nettoyerNom(titre, nsn) {
  let nom = titre.replace(/\s*[-–|]\s*Kairis military parts\s*$/i, "").trim();
  nom = nom.replace(/^NSN\s*:\s*/i, "").trim();
  if (nsn) nom = nom.replace(new RegExp(`\\s*(?:NSN\\s*:?\\s*)?${nsn}\\s*$`, "i"), "").trim();
  nom = nom.replace(/\s*NSN\s*:\s*\d[\d-]*\s*$/i, "").trim();
  return nom || nsn || titre.trim();
}

function lirePage(html, url) {
  const titreBrut =
    html.match(/<h1[^>]*class="[^"]*product_title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ??
    html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ??
    "";
  const titre = titreBrut.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!titre) return null;
  const og =
    html.match(/property="og:description"\s+content="([^"]*)"/i)?.[1] ??
    html.match(/name="description"\s+content="([^"]*)"/i)?.[1] ??
    "";
  const ogTexte = og.replace(/&amp;/g, "&").replace(/&#0?39;/g, "'").replace(/&quot;/g, '"');
  const nsn = extraireNsn(ogTexte) ?? extraireNsn(titre) ?? extraireNsn(url);
  const colle = extraireNsnColle(ogTexte) ?? extraireNsnColle(titre) ?? extraireNsnColle(url);
  // « Part Number: 8351694 Suitable for use with … » : quand kkairis ne publie
  // aucun P/N, le texte contient « Part Number: Suitable for use with … ».
  // On ne prend alors rien plutôt que de recopier la phrase comme référence.
  const pnBrut = ogTexte.match(/Part\s*Number\s*:\s*([^\n]*?)(?:\s+Suitable for use with|\s+Kairis Parts|\s*$)/i)?.[1]?.trim();
  const pn = pnBrut && !/^suitable for use with/i.test(pnBrut) && !/^(n\/?a|none|—|-)$/i.test(pnBrut) ? pnBrut : null;
  const bloc = html.match(/<span[^>]*class="[^"]*posted_in[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? "";
  const cats = [];
  for (const m of bloc.matchAll(/product-category\/([a-z0-9-]+)\/"[^>]*>([^<]+)</g)) {
    const nom = m[2].replace(/&amp;/g, "&").trim();
    if (nom && !cats.includes(nom)) cats.push(nom);
  }
  const sku = html.match(/<span[^>]*class="[^"]*sku[^"]*"[^>]*>\s*([^<\s]+)\s*<\/span>/i)?.[1] ?? null;
  const photos = [...html.matchAll(/data-large_image="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  const ogImage = html.match(/property="og:image"\s+content="([^"]+)"/i)?.[1];
  if (ogImage) photos.push(ogImage);
  const image =
    photos.find(
      (p) =>
        /^https:\/\/kkairis\.com\/wp-content\/uploads\//i.test(p) &&
        !/-\d+x\d+\.(jpe?g|png|webp)$/i.test(p) &&
        !/noImage|not[-_ ]?available/i.test(p),
    ) ?? null;
  return {
    url,
    nsn: nsn ?? colle,
    nsnOtan: nsn,
    sku,
    name: nettoyerNom(titre, nsn),
    partNumber: pn?.trim().replace(/[,\s]+$/, "") || null,
    categories: cats,
    image,
  };
}

const q = (v) => (v === null || v === undefined ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);

function ligneSql(p, sortOrder) {
  const slug = SLUGS[p.categories[0]] ?? "diger-urunler";
  const code = (p.nsnOtan ? p.nsnOtan.replace(/-/g, "") : p.nsn ?? p.sku ?? "").trim();
  if (!code) return null;
  const plateforme = p.categories[0] ?? "Diğer Ürünler";
  const nom = p.name;
  const alternates = [...new Set([p.nsn, p.nsnOtan?.replace(/-/g, ""), p.partNumber].filter(Boolean))];
  const arr = (a) => `ARRAY[${a.map((x) => q(x)).join(",")}]::text[]`;
  return `  (${q(code)},${q(p.nsn)},${q(p.partNumber)},${q(code)},'mecanique',${q(plateforme)},${arr([slug])},${q(nom)},${q(nom)},${q(nom)},${arr(alternates)},true,${sortOrder})`;
}

const db = new pg.Client({
  connectionString:
    process.env.DATABASE_URL ||
    "postgres://messavunma:messavunma@127.0.0.1:5433/messavunma",
});
await db.connect();

const deja = new Set();
for (const r of (
  await db.query("select code, nsn, stock_code from products")
).rows) {
  if (r.code) deja.add(String(r.code).toUpperCase());
  if (r.nsn) {
    deja.add(String(r.nsn).toUpperCase());
    deja.add(String(r.nsn).replace(/-/g, "").toUpperCase());
  }
  if (r.stock_code) deja.add(String(r.stock_code).toUpperCase());
}
const maxRow = await db.query("select coalesce(max(sort_order),0) as m from products");
let sortOrder = Number(maxRow.rows[0].m) + 1;

const urls = new Set();
for (const s of SITEMAPS) {
  const xml = await fetchTexte(s);
  if (!xml) continue;
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const u = m[1].trim();
    if (/\/product\//.test(u)) urls.add(u);
  }
}
const cibles = [...urls].slice(0, limite > 0 ? limite : undefined);
console.log(`${cibles.length} page(s) kkairis à lire…`);

const nouvelles = [];
let curseur = 0;
let lues = 0;
let presents = 0;
let ignorees = 0;
async function travail() {
  while (curseur < cibles.length) {
    const url = cibles[curseur++];
    const html = await fetchTexte(url, 2);
    lues++;
    if (lues % 200 === 0) console.log(`  ${lues}/${cibles.length}`);
    if (!html) {
      ignorees++;
      continue;
    }
    const p = lirePage(html, url);
    if (!p) {
      ignorees++;
      continue;
    }
    const cles = [p.nsn, p.nsn?.replace(/-/g, ""), p.sku].filter(Boolean).map((c) => c.toUpperCase());
    if (cles.some((c) => deja.has(c))) {
      presents++;
      continue;
    }
    const code = (p.nsnOtan ? p.nsnOtan.replace(/-/g, "") : p.nsn ?? p.sku ?? "").trim();
    if (!code) {
      ignorees++;
      continue;
    }
    if (deja.has(code.toUpperCase())) {
      presents++;
      continue;
    }
    deja.add(code.toUpperCase());
    nouvelles.push(p);
  }
}
await Promise.all(Array.from({ length: 6 }, travail));
await db.end();

nouvelles.sort((a, b) => (a.nsn ?? a.name).localeCompare(b.nsn ?? b.name, "fr"));

const entete = `-- ── Parité kkairis.com : ${nouvelles.length} référence(s) absentes du catalogue ──
-- Genéré par scripts/veille-kkairis.mjs le ${new Date().toISOString().slice(0, 10)}.
-- Source : pages produit de kkairis.com (NSN, P/N, rameau, libellé).
-- Idempotent : ON CONFLICT (code) DO NOTHING — rejouable sans doublon.
-- Les libellés sont ceux du fournisseur, repris dans les trois langues
-- obligatoires ; aucune traduction n'est inventée. La famille technique est
-- « mecanique » par défaut et le rameau vient de la catégorie kkairis.
`;
const lignes = [];
let n = sortOrder;
for (const p of nouvelles) {
  const l = ligneSql(p, n);
  if (l) {
    lignes.push(l);
    n++;
  }
}
const paquets = [];
for (let i = 0; i < lignes.length; i += 200) {
  const bloc = lignes.slice(i, i + 200);
  paquets.push(
    `INSERT INTO products (code, nsn, part_number, stock_code, category, platform, category_slugs, name_tr, name_fr, name_ar, alternates, active, sort_order) VALUES\n${bloc.join(",\n")}\nON CONFLICT (code) DO NOTHING;\n`,
  );
}
const sql = entete + (paquets.length ? "\n" + paquets.join("\n") : "");

if (sortie) {
  await writeFile(sortie, sql, "utf8");
  console.log(`Écrit : ${sortie}`);
}
console.log(
  `\nLues ${lues} · déjà au catalogue ${presents} · absentes ${nouvelles.length} · illisibles ${ignorees}`,
);
if (nouvelles.length) {
  console.log("Exemples :");
  for (const p of nouvelles.slice(0, 5)) console.log(`  ${p.nsn ?? p.sku ?? "—"}  ${p.name}`);
}
