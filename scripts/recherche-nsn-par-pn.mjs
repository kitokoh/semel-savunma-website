/**
 * Recherche P/N -> NSN sur nsnlookup.com pour les fiches actives sans photo
 * et sans NSN.
 *
 * Pour chaque fiche : interroge la recherche nsnlookup avec les P/N de la
 * fiche (au plus 2 jetons par fiche), puis relève les NSN candidats avec leur
 * désignation et leur photo. Aucune écriture en base : le résultat est une
 * liste de candidats à contrôler (docs/photos-nsnlookup-pn-a-valider.json).
 *
 * Un P/N peut donner plusieurs NSN : ne publier qu'après avoir vérifié le P/N
 * sur la page NSN et la concordance de la désignation et de la plateforme.
 *
 *   node scripts/recherche-nsn-par-pn.mjs [--limite N] [--reprendre] [--workers N]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import "dotenv/config";
import pg from "pg";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileP = promisify(execFile);

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const SORTIE = resolve("docs", "photos-nsnlookup-pn-a-valider.json");
const args = process.argv.slice(2);
const val = (nom) => { const i = args.indexOf(nom); return i >= 0 ? Number(args[i + 1]) || 0 : 0; };
const LIMITE = val("--limite");
const WORKERS = Math.max(1, val("--workers") || 3);
const REPRENDRE = args.includes("--reprendre");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^0-9a-z]/g, "");

function jetons(fiche) {
  const bruts = String(fiche.pn ?? "").split(/[,;\/]+/).map((s) => s.trim());
  const vus = new Set();
  const out = [];
  for (const b of bruts) {
    if (b.length < 5 || (b.match(/\d/g) || []).length < 3) continue;
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(b)) continue;
    const n = norm(b);
    if (n.length < 5 || vus.has(n)) continue;
    vus.add(n);
    out.push(b);
  }
  // numériques d'abord, puis alphanumériques
  out.sort((a, b) => (/^\d+$/.test(b) ? 1 : 0) - (/^\d+$/.test(a) ? 1 : 0));
  return out.slice(0, 2);
}

function parseCartes(html) {
  const cartes = [];
  const parts = String(html ?? "").split("nl-sr-card__photo").slice(1);
  for (const bloc of parts) {
    const nsn = (bloc.match(/View NSN details for (\d{4}-\d{2}-\d{3}-\d{4})/) || [])[1]
      || (bloc.match(/nl-sr-card__nsn[^>]*>\s*(\d{4}-\d{2}-\d{3}-\d{4})/) || [])[1];
    if (!nsn) continue;
    const href = (bloc.match(/href=(\/[^ >]+)/) || [])[1] || "";
    const nom = (bloc.match(/nl-sr-card__name[^>]*>\s*<a[^>]*>([^<]+)</) || [])[1]?.trim() || "";
    const pnRapproche = ((bloc.match(/Matched part number[\s\S]{0,200}?<mark>([\s\S]*?)<\/mark>/) || [])[1] || "").replace(/<[^>]+>/g, "").trim();
    const pnConfirme = pnRapproche.length > 0;
    const image = (bloc.match(/(?:data-src|src)=["']?(https:\/\/[^"'\s>]*images\/nsn\/[^"'\s>]*)/) || [])[1]
      || (html.match(new RegExp(`https://[^"'\s>]*images/nsn/[^"'\s>]*${nsn}[^"'\s>]*`)) || [])[0] || "";
    const page = href ? "https://www.nsnlookup.com" + href : "";
    cartes.push({ nsn, nom, page, image, pnRapproche, pnConfirme });
  }
  const vus = new Set();
  return cartes.filter((c) => (vus.has(c.nsn) ? false : (vus.add(c.nsn), true)));
}

const cacheRequetes = new Map();
async function chercher(q) {
  const cle = norm(q);
  if (cacheRequetes.has(cle)) return cacheRequetes.get(cle);
  const res = await chercherReseau(q);
  if (res.statut === 200) cacheRequetes.set(cle, res);
  return res;
}
async function chercherReseau(q) {
  // curl (et non fetch Node) : Cloudflare de nsnlookup renvoie 429 aux requetes fetch Node.
  for (let essai = 0; essai < 6; essai++) {
    try {
      const { stdout } = await execFileP("curl", [
        "-s", "-L", "--compressed", "-A", UA, "--max-time", "25",
        "-w", "\n%{http_code}",
        `https://www.nsnlookup.com/search/national-stock-number-nsn?q=${encodeURIComponent(q)}`,
      ], { maxBuffer: 8 * 1024 * 1024 });
      const coup = stdout.lastIndexOf("\n");
      const statut = Number(stdout.slice(coup + 1).trim()) || 0;
      const html = stdout.slice(0, coup);
      if (statut === 429 || statut >= 500) { await pause(12000 * (essai + 1)); continue; }
      if (statut !== 200) return { statut, cartes: [] };
      return { statut, cartes: parseCartes(html) };
    } catch { await pause(2000 * (essai + 1)); }
  }
  return { statut: 0, cartes: [] };
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query(`
  select code, part_number as pn, name_tr as nom, platform as plateforme
  from products
  where active is true and (image_key is null or btrim(image_key) = '')
    and (nsn is null or btrim(nsn) = '')
  order by code`);
await client.end();
const lot = rows.map((f) => ({ ...f, jetons: jetons(f) })).filter((f) => f.jetons.length);
console.log(`fiches sans NSN sans photo: ${rows.length} | avec P/N interrogeable: ${lot.length}`);

const deja = new Map();
if (REPRENDRE && existsSync(SORTIE)) {
  for (const x of JSON.parse(readFileSync(SORTIE, "utf8")).fiches ?? []) deja.set(x.code, x);
}
const cibles = lot.filter((f) => !deja.has(f.code));
const restants = LIMITE > 0 ? cibles.slice(0, LIMITE) : cibles;
console.log(`déjà: ${deja.size} | à traiter: ${restants.length} | workers: ${WORKERS}`);

const sauver = () => {
  mkdirSync(dirname(SORTIE), { recursive: true });
  const fiches = [...deja.values()];
  const resume = {
    total: lot.length,
    traites: fiches.length,
    avecCandidat: fiches.filter((x) => x.candidats.length > 0).length,
    unSeulCandidat: fiches.filter((x) => x.candidats.length === 1).length,
    avecPhoto: fiches.filter((x) => x.candidats.some((c) => c.image)).length,
  };
  writeFileSync(SORTIE, JSON.stringify({ genereLe: new Date().toISOString(), resume, fiches }, null, 1));
  return resume;
};

let i = 0;
let fini = false;
async function worker() {
  while (!fini) {
    const f = restants[i++];
    if (!f) { fini = true; break; }
    const requetes = [];
    for (const q of f.jetons) {
      const r = await chercher(q);
      requetes.push({ q, statut: r.statut, cartes: r.cartes });
      if (r.cartes.length) break;
      await pause(800);
    }
    const candidats = [];
    const vus = new Set();
    for (const r of requetes) for (const c of r.cartes) {
      if (vus.has(c.nsn)) continue;
      vus.add(c.nsn);
      candidats.push({ ...c, requete: r.q });
    }
    deja.set(f.code, { code: f.code, pn: f.pn ?? null, nom: f.nom ?? "", plateforme: f.plateforme ?? "", jetons: f.jetons, statuts: requetes.map((r) => r.statut), candidats });
    if (deja.size % 25 === 0 || candidats.length) {
      const r = sauver();
      console.log(`avance ${r.traites}/${lot.length} | avec candidat ${r.avecCandidat} | seul ${r.unSeulCandidat} | photo ${r.avecPhoto} | ${f.code} ${f.jetons.join(",")} -> ${candidats.map((c) => c.nsn).join(",") || "aucun"}`);
    }
    await pause(1100 + Math.floor(Math.random() * 400));
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));
const r = sauver();
console.log("FIN", r);
