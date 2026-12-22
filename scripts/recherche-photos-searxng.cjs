/**
 * Cherche une photo produit pour les fiches sans image qui portent un NSN.
 *
 * Interroge SearXNG (searxng.world, sortie JSON) pour chaque NSN, ouvre les
 * pages trouvées (hors kkairis.com, source déjà épuisée) et retient la
 * `og:image` / `twitter:image` du produit.
 *
 * Filtre strict : le nom du fichier image doit contenir le NSN exact (avec
 * tirets ou collé). Sans ce filtre, 3 « photos » sur 4 sont des faux positifs
 * (logo, nopic_image.png, stock.jpg, ou photo d'une AUTRE pièce).
 *
 * Aucune écriture : le script produit seulement la liste, à valider à l'œil
 * avant toute publication.
 *
 *   node scripts/recherche-photos-searxng.cjs [--limite N]
 */
const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");

const args = process.argv.slice(2);
const li = args.indexOf("--limite");
const LIMITE = li >= 0 ? Number(args[li + 1]) || 0 : 0;
const SORTIE = path.join(process.cwd(), "docs", "photos-searxng-a-valider.json");
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

const get = (url, ms = 20000) =>
  new Promise((ok, no) => {
    const req = https.get(url, { headers: { "User-Agent": UA } }, (res) => {
      let d = "";
      res.on("data", (c) => (d += c));
      res.on("end", () => ok({ status: res.statusCode, body: d }));
    });
    req.on("error", no);
    req.setTimeout(ms, () => {
      req.destroy();
      no(new Error("timeout"));
    });
  });

/** Une image est-elle le produit cherché ? Son nom de fichier doit porter le NSN. */
function imageDuNsn(url, nsn) {
  const base = decodeURIComponent((url.split("?")[0].split("/").pop() || "")).toLowerCase();
  const digits = nsn.replace(/[^0-9]/g, "");
  if (/noimage|not-available|placeholder|logo|favicon|nopic|sprite|icon/.test(base)) return false;
  return base.includes(nsn.toLowerCase()) || base.includes(digits);
}

async function principal() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const q = `select code, nsn, name_fr, name_tr, platform
               from products
              where active
                and (image_key is null or btrim(image_key) = '')
                and coalesce(btrim(nsn), '') <> ''
              order by code`;
  const { rows } = await client.query(q);
  await client.end();

  const cibles = LIMITE > 0 ? rows.slice(0, LIMITE) : rows;
  console.log(`fiches sans photo avec NSN : ${rows.length}, traitées : ${cibles.length}`);

  const trouvees = [];
  const vus = new Set();
  let i = 0;

  for (const row of cibles) {
    i++;
    if (i % 25 === 0) console.log(`  ${i}/${cibles.length} — ${trouvees.length} photo(s) retenue(s)`);
    let results = [];
    try {
      const r = await get(
        "https://searxng.world/search?q=" + encodeURIComponent(`"${row.nsn}"`) + "&format=json",
      );
      results = (JSON.parse(r.body).results || []).slice(0, 8);
    } catch {
      continue;
    }

    for (const res of results) {
      if (/kkairis\.com/.test(res.url)) continue; // source déjà épuisée (placeholder noImage)
      let host = "";
      try {
        host = new URL(res.url).hostname;
      } catch {
        continue;
      }
      const cle = row.nsn + "|" + host;
      if (vus.has(cle)) continue;
      vus.add(cle);

      try {
        const page = await get(res.url);
        const og = (
          page.body.match(
            /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)/i,
          ) || []
        )[1];
        if (!og || !imageDuNsn(og, row.nsn)) continue;
        trouvees.push({
          code: row.code,
          nsn: row.nsn,
          name_fr: row.name_fr,
          platform: row.platform,
          image: og,
          page: res.url,
          source: host,
        });
        break;
      } catch {
        /* page illisible : on essaie le résultat suivant */
      }
    }
  }

  fs.writeFileSync(SORTIE, JSON.stringify(trouvees, null, 1));
  console.log(`\nterminé : ${trouvees.length} photo(s) retenue(s) sur ${cibles.length} fiches`);
  console.log(`liste : ${SORTIE}`);
}

principal().catch((e) => {
  console.error(e);
  process.exit(1);
});
