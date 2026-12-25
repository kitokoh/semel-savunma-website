/**
 * Recherche WBParts pour les fiches actives sans photo.
 *
 * Mode "nsn" : ouvre la page RFQ de chaque fiche qui a un NSN
 * (https://www.wbparts.com/rfq/<NSN>.html), relève le nom, le tableau des
 * P/N et les images de CE NSN (les images d'autres NSN sont ignorées).
 * Mode "pn" : interroge https://www.wbparts.com/search.cfm?q=<P/N> pour les
 * fiches sans NSN ; garde les candidats dont le P/N est exact ; ouvre au plus
 * 3 pages RFQ par fiche pour relever les images.
 *
 * Aucune écriture en base. Sortie : docs/photos-wbparts-a-valider.json.
 * Contrôle visuel obligatoire avant toute publication.
 *
 *   node scripts/recherche-wbparts-images.mjs [--mode nsn|pn|tout] [--limite N] [--reprendre] [--pause ms]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import "dotenv/config";
import pg from "pg";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execFileP = promisify(execFile);

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const BASE = "https://www.wbparts.com";
const SORTIE = resolve("docs", "photos-wbparts-a-valider.json");
const args = process.argv.slice(2);
const val = (nom, def = 0) => { const i = args.indexOf(nom); return i >= 0 ? (Number(args[i + 1]) || def) : def; };
const LIMITE = val("--limite");
const PAUSE = Math.max(1500, val("--pause", 2600));
const REPRENDRE = args.includes("--reprendre");
const MODE = args.includes("--mode") ? args[args.indexOf("--mode") + 1] : "tout";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^0-9a-z]/g, "");
const decode = (s) => String(s ?? "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
const strip = (s) => decode(String(s).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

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
  out.sort((a, b) => (/^\d+$/.test(b) ? 1 : 0) - (/^\d+$/.test(a) ? 1 : 0));
  return out.slice(0, 2);
}

function parseRfq(html, nsn) {
  const h = String(html ?? "");
  const t = h.match(/<title>([\s\S]*?)<\/title>/i);
  let nom = t ? decode(t[1]).replace(/\s*\|\s*WBParts\s*$/i, "").trim() : "";
  if (nom.startsWith(nsn)) nom = nom.slice(nsn.length).replace(/^[\s-]+/, "").trim();
  const pns = [];
  for (const table of h.match(/<table[^>]*>[\s\S]*?<\/table>/gi) || []) {
    if (!/<th[^>]*>\s*Cage Code/i.test(table)) continue;
    for (const row of table.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || []) {
      const cells = (row.match(/<td[^>]*>([\s\S]*?)<\/td>/gi) || []).map(strip);
      if (cells.length >= 3 && cells[0] && norm(cells[0])) pns.push({ pn: cells[0], cage: cells[1], fabricant: cells[2] });
    }
  }
  const images = [];
  const vus = new Set();
  for (const tag of h.match(/<img[^>]+src="\/icvimages\/[^"]+"[^>]*>/gi) || []) {
    const f = (tag.match(/src="\/icvimages\/([^"]+)"/i) || [])[1];
    const alt = decode((tag.match(/alt="([^"]*)"/i) || [])[1] || "");
    if (!f || vus.has(f)) continue;
    // ignore les images d'un autre NSN (carrousel « produits liés »)
    if (!f.includes(nsn)) continue; // le nom contient toujours le NSN de la photo
    vus.add(f);
    images.push({ fichier: f, url: `${BASE}/icvimages/${f}`, legende: alt });
  }
  return { nom, pns, images };
}

function parseRecherche(html) {
  const lignes = [];
  for (const table of String(html ?? "").match(/<table[^>]*>[\s\S]*?<\/table>/gi) || []) {
    if (!/<th[^>]*>\s*Part Number/i.test(table) || !/<th[^>]*>\s*NSN/i.test(table)) continue;
    for (const row of table.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || []) {
      const cells = (row.match(/<td[^>]*>([\s\S]*?)<\/td>/gi) || []).map(strip);
      if (cells.length >= 4 && /^\d{4}-\d{2}-\d{3}-\d{4}$/.test(cells[1])) {
        lignes.push({ pn: cells[0], nsn: cells[1], description: cells[2], fscg: cells[3] });
      }
    }
  }
  return lignes;
}

async function curl(url) {
  for (let essai = 0; essai < 4; essai++) {
    try {
      const { stdout } = await execFileP("curl", ["-s", "-L", "--compressed", "-A", UA, "--max-time", "25", "-w", "\n%{http_code}\n%{url_effective}", url], { maxBuffer: 16 * 1024 * 1024 });
      const p2 = stdout.lastIndexOf("\n");
      const urlFinale = stdout.slice(p2 + 1).trim();
      const p1 = stdout.lastIndexOf("\n", p2 - 1);
      const statut = Number(stdout.slice(p1 + 1, p2).trim()) || 0;
      const html = stdout.slice(0, Math.max(0, p1));
      if (statut === 429 || statut >= 500) { await pause(15000 * (essai + 1)); continue; }
      return { statut, html, urlFinale };
    } catch { await pause(3000 * (essai + 1)); }
  }
  return { statut: 0, html: "", urlFinale: "" };
}

async function traiterNsn(f) {
  if (!/^\d{4}-\d{2}-\d{3}-\d{4}$/.test(f.nsn)) return { statuts: [-1], candidats: [] };
  const page = `${BASE}/rfq/${f.nsn}.html`;
  const r = await curl(page);
  if (r.statut !== 200) return { statuts: [r.statut], candidats: [] };
  const p = parseRfq(r.html, f.nsn);
  const cible = new Set(jetons(f).map(norm));
  const pnExact = cible.size > 0 && p.pns.some((x) => cible.has(norm(x.pn)));
  return { statuts: [200], candidats: [{ nsn: f.nsn, requete: f.nsn, page, nomWbparts: p.nom, pnExact, pns: p.pns, images: p.images }] };
}

async function traiterPn(f) {
  const statuts = [];
  const candidats = [];
  const vus = new Set();
  for (const q of f.jetons) {
    const r = await curl(`${BASE}/search.cfm?q=${encodeURIComponent(q)}`);
    statuts.push(r.statut);
    if (r.statut !== 200) { await pause(PAUSE); continue; }
    const m = r.urlFinale.match(/\/rfq\/(\d{4}-\d{2}-\d{3}-\d{4})\.html/);
    if (m) {
      const nsn = m[1];
      const p = parseRfq(r.html, nsn);
      const cible = norm(q);
      const pnExact = p.pns.some((x) => norm(x.pn) === cible);
      if (!vus.has(nsn)) {
        vus.add(nsn);
        candidats.push({ nsn, requete: q, page: `${BASE}/rfq/${nsn}.html`, nomWbparts: p.nom, pnExact, pns: p.pns, images: p.images });
      }
      break; // page RFQ directe : un seul NSN
    }
    const lignes = parseRecherche(r.html);
    const exactes = lignes.filter((x) => norm(x.pn) === norm(q));
    const gardees = exactes.length ? exactes : lignes.slice(0, 3);
    let ouvertes = 0;
    for (const x of gardees) {
      if (vus.has(x.nsn)) continue;
      vus.add(x.nsn);
      const c = { nsn: x.nsn, requete: q, page: `${BASE}/rfq/${x.nsn}.html`, nomWbparts: x.description, fscg: x.fscg, pnExact: norm(x.pn) === norm(q), pns: [], images: [] };
      candidats.push(c);
      if (c.pnExact && ouvertes < 3) {
        await pause(PAUSE);
        const r2 = await curl(c.page);
        ouvertes++;
        if (r2.statut === 200) {
          const p = parseRfq(r2.html, c.nsn);
          if (p.nom) c.nomWbparts = p.nom;
          c.pns = p.pns;
          c.images = p.images;
        }
      }
    }
    if (exactes.length) break;
    await pause(PAUSE);
  }
  return { statuts, candidats };
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const { rows } = await client.query(`
  select code, part_number as pn, name_tr as nom, platform as plateforme, nsn
  from products
  where active is true and (image_key is null or btrim(image_key) = '')
  order by code`);
await client.end();
const tous = rows.map((f) => ({ ...f, nsn: f.nsn && f.nsn.trim() ? f.nsn.trim() : null, jetons: jetons(f) }));
const lot = tous.filter((f) => {
  if (MODE === "nsn") return f.nsn;
  if (MODE === "pn") return !f.nsn && f.jetons.length > 0;
  return f.nsn || f.jetons.length > 0;
});
console.log(`fiches sans photo: ${tous.length} | lot mode ${MODE}: ${lot.length} (NSN: ${lot.filter((f) => f.nsn).length}, P/N seul: ${lot.filter((f) => !f.nsn).length})`);

const deja = new Map();
if (REPRENDRE && existsSync(SORTIE)) {
  for (const x of JSON.parse(readFileSync(SORTIE, "utf8")).fiches ?? []) deja.set(x.code, x);
}
const cibles = lot.filter((f) => !deja.has(f.code));
const restants = LIMITE > 0 ? cibles.slice(0, LIMITE) : cibles;
console.log(`déjà: ${deja.size} | à traiter: ${restants.length}`);

const sauver = () => {
  mkdirSync(dirname(SORTIE), { recursive: true });
  const fiches = [...deja.values()];
  const avecCandidat = fiches.filter((x) => x.candidats.length > 0);
  const resume = {
    total: lot.length,
    traites: fiches.length,
    avecCandidat: avecCandidat.length,
    avecImage: fiches.filter((x) => x.candidats.some((c) => c.images?.length)).length,
    pnExactAvecImage: fiches.filter((x) => x.candidats.some((c) => c.pnExact && c.images?.length)).length,
    sansPage: fiches.filter((x) => x.statuts.every((s) => s !== 200)).length,
  };
  writeFileSync(SORTIE, JSON.stringify({ genereLe: new Date().toISOString(), resume, fiches }, null, 1));
  return resume;
};

let n = 0;
for (const f of restants) {
  const r = f.nsn ? await traiterNsn(f) : await traiterPn(f);
  deja.set(f.code, { code: f.code, pn: f.pn ?? null, nom: f.nom ?? "", plateforme: f.plateforme ?? "", nsn: f.nsn, jetons: f.jetons, statuts: r.statuts, candidats: r.candidats });
  n++;
  const imgs = r.candidats.reduce((s, c) => s + (c.images?.length || 0), 0);
  if (n % 10 === 0 || imgs > 0) {
    const s = sauver();
    console.log(`avance ${s.traites}/${lot.length} | cand ${s.avecCandidat} | img ${s.avecImage} | pnExact+img ${s.pnExactAvecImage} | ${f.code} ${f.nsn || f.jetons.join(",")} -> ${r.candidats.map((c) => c.nsn).join(",") || "aucun"}${imgs ? ` (${imgs} img)` : ""}`);
  }
  await pause(PAUSE + Math.floor(Math.random() * 600));
}
const s = sauver();
console.log("FIN", s);
