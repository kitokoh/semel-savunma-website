/**
 * Cherche une photo produit sur le web pour les fiches actives sans photo qui
 * portent un NSN.
 *
 * Pour chaque fiche : recherche Bing Images sur le NSN exact, puis sur les
 * P/N exacts (quand le NSN est dérivé du P/N, ex. Bosch 1460023302).
 * Le résultat n'est retenu que si le NSN exact (chiffres seuls) ou le P/N
 * exact apparaît dans l'URL de l'image, dans son titre ou dans l'URL de la
 * page source. Toute image dont l'URL ou le titre porte un AUTRE NSN est
 * écartée. Les logos, placeholders et images génériques sont écartés.
 *
 * Aucune écriture en base : le script produit une liste à contrôler à l'œil
 * avant publication (voir docs/photos-web-nsn-a-valider.json).
 *
 *   node scripts/recherche-photos-web.mjs [--limite N] [--reprendre]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import "dotenv/config";
import pg from "pg";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const SORTIE = resolve("docs", "photos-web-nsn-a-valider.json");
const args = process.argv.slice(2);
const li = args.indexOf("--limite");
const LIMITE = li >= 0 ? Number(args[li + 1]) || 0 : 0;
const REPRENDRE = args.includes("--reprendre");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^0-9a-z]/g, "");

const IGNORE = /noimage|no-image|no_image|placeholder|logo|favicon|nopic|sprite|stock\.jpg|depot-noimage/i;
const NSN_RE = /\b\d{4}-\d{2}-\d{3}-\d{4}\b|\b\d{13}\b/g;

function decodeHtml(s) {
  return String(s)
    .replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

async function bing(q) {
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(q)}&form=HDRSC2&first=1`;
  const r = await fetch(url, { headers: { "user-agent": UA, "accept-language": "fr-FR,fr;q=0.9,en;q=0.8" } });
  if (!r.ok) return [];
  const t = await r.text();
  const out = [];
  for (const m of t.matchAll(/class="iusc"[^>]*?\sm="([^"]+)"/g)) {
    try {
      const o = JSON.parse(decodeHtml(m[1]));
      if (o.murl) out.push({ murl: o.murl, purl: o.purl ?? "", titre: o.t ?? "" });
    } catch { /* entrée illisible ignorée */ }
  }
  return out;
}

function otherNsn(text, nsnDigits) {
  const found = String(text).match(NSN_RE) ?? [];
  return found.map((x) => x.replace(/\D/g, "")).some((d) => d !== nsnDigits);
}

function evalCandidate(it, fiche) {
  const nsnDigits = norm(fiche.nsn);
  if (nsnDigits.length < 10) return null;
  if (!it.murl || !/^https?:\/\//.test(it.murl)) return null;
  if (IGNORE.test(it.murl) || IGNORE.test(it.titre)) return null;
  const textes = [it.murl, it.titre, it.purl];
  if (textes.some((x) => otherNsn(x, nsnDigits))) return null;
  const u = norm(it.murl), t = norm(it.titre), p = norm(it.purl);
  if (u.includes(nsnDigits) || t.includes(nsnDigits) || p.includes(nsnDigits)) {
    const score = (u.includes(nsnDigits) ? 2 : 0) + (t.includes(nsnDigits) ? 2 : 0) + (p.includes(nsnDigits) ? 1 : 0);
    return { ...it, par: "nsn", score };
  }
  const pns = [...new Set(String(fiche.pn ?? "").split(/[,;]/).map(norm).filter((x) => x.length >= 6 && /\d/.test(x)))];
  for (const pn of pns) {
    if (u.includes(pn) || t.includes(pn) || p.includes(pn)) {
      const score = (u.includes(pn) ? 2 : 0) + (t.includes(pn) ? 2 : 0) + (p.includes(pn) ? 1 : 0) - 2;
      return { ...it, par: "pn", score, pn };
    }
  }
  return null;
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query(`
  select code, nsn, part_number as pn, name_tr as nom, platform as plateforme, category as famille
  from products
  where active is true and (image_key is null or btrim(image_key) = '')
    and nsn is not null and btrim(nsn) <> ''
  order by code`);
await client.end();
const lot = rows;

const deja = new Map();
if (REPRENDRE && existsSync(SORTIE)) {
  for (const x of JSON.parse(readFileSync(SORTIE, "utf8"))) deja.set(x.code, x);
}
const cibles = lot.filter((f) => !deja.has(f.code));
const restants = LIMITE > 0 ? cibles.slice(0, LIMITE) : cibles;
console.log(`lot NSN: ${lot.length} | déjà: ${deja.size} | à traiter: ${restants.length}`);

const sauver = () => {
  mkdirSync(dirname(SORTIE), { recursive: true });
  const tout = [...deja.values()];
  writeFileSync(SORTIE, JSON.stringify(tout, null, 1));
  return tout;
};

let i = 0;
for (const f of restants) {
  i++;
  const ligne = { code: f.code, nsn: f.nsn, pn: f.pn ?? null, nom: f.nom ?? "", plateforme: f.plateforme ?? "", famille: f.famille ?? "", candidats: [] };
  const pns = [...new Set(String(f.pn ?? "").split(/[,;]/).map((x) => x.trim()).filter((x) => norm(x).length >= 6))].slice(0, 3);
  const requetes = [`"${f.nsn}"`, ...pns.map((x) => `"${x}"`)];
  const vus = new Set();
  for (const q of requetes) {
    try {
      for (const it of await bing(q)) {
        if (vus.has(it.murl)) continue;
        vus.add(it.murl);
        const c = evalCandidate(it, f);
        if (c) ligne.candidats.push({ ...c, requete: q });
      }
    } catch (e) { ligne.erreur = e.message; }
    await pause(900);
  }
  ligne.candidats.sort((a, b) => b.score - a.score);
  ligne.candidats = ligne.candidats.slice(0, 5);
  deja.set(f.code, ligne);
  if (i % 10 === 0) {
    const tout = sauver();
    console.log(`  ${deja.size} fiches — ${tout.filter((r) => r.candidats?.length).length} avec candidat(s)`);
  }
  await pause(500);
}
const tout = sauver();
console.log(`\nterminé : ${tout.filter((r) => r.candidats?.length).length} fiches avec candidat(s) sur ${tout.length}`);
