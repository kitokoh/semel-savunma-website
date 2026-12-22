// Essai : la recherche d'images DuckDuckGo ramène-t-elle une photo
// exploitable pour un numéro de pièce sans NSN ?
//
// On ne télécharge rien dans le dépôt : on note seulement, par numéro,
// le nombre d'images trouvées et la première URL. Sert à mesurer le taux
// de réussite avant de décider d'un vrai sourcing.
//
//   node scripts/ddg-images-probe.mjs <fichier-lot.json> [limite]

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const entree = process.argv[2];
const limite = Number(process.argv[3] ?? 0);
const lot = JSON.parse(readFileSync(entree, "utf8"));

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** jeton vqd nécessaire à l'endpoint i.js */
async function vqd(q) {
  const r = await fetch(
    `https://duckduckgo.com/?q=${encodeURIComponent(q)}&iax=images&ia=images`,
    { headers: { "user-agent": UA } },
  );
  const html = await r.text();
  // le jeton arrive soit en query (?vqd=...), soit dans un script
  // (vqd="..."), selon la page que DuckDuckGo sert (202 anti-bot ou 200).
  return (
    html.match(/vqd=([0-9-]{10,})/)?.[1] ??
    html.match(/vqd["']?\s*[:=]\s*["']?([0-9-]{10,})/)?.[1] ??
    null
  );
}

async function images(q, jeton) {
  const r = await fetch(
    `https://duckduckgo.com/i.js?l=us-en&o=json&q=${encodeURIComponent(q)}&vqd=${jeton}&f=,,,&p=1`,
    { headers: { "user-agent": UA, accept: "application/json" } },
  );
  if (!r.ok) return { ok: false, statut: r.status };
  const texte = await r.text();
  try {
    const j = JSON.parse(texte);
    return { ok: true, total: j.results?.length ?? 0, premier: j.results?.[0] ?? null };
  } catch {
    return { ok: false, statut: "reponse non JSON" };
  }
}

const rapport = [];
let essais = 0;

for (const fiche of lot) {
  for (const num of fiche.nums) {
    if (limite > 0 && essais >= limite) break;
    essais++;
    const q = `${num} ${fiche.name ?? ""}`.trim();
    try {
      const jeton = await vqd(q);
      if (!jeton) {
        rapport.push({ code: fiche.code, num, etat: "pas de jeton" });
      } else {
        const res = await images(q, jeton);
        rapport.push({
          code: fiche.code,
          num,
          etat: res.ok ? (res.total ? "images" : "aucune image") : `http ${res.statut}`,
          total: res.total ?? 0,
          premier: res.premier?.image ?? null,
          titre: res.premier?.title?.slice(0, 80) ?? null,
        });
      }
    } catch (e) {
      rapport.push({ code: fiche.code, num, etat: `erreur ${e.message}` });
    }
    await pause(1200);
  }
  if (limite > 0 && essais >= limite) break;
}

const parEtat = {};
for (const r of rapport) parEtat[r.etat] = (parEtat[r.etat] ?? 0) + 1;
const avecImages = rapport.filter((r) => r.etat === "images").length;

console.log("essais:", rapport.length);
console.log("par état:", parEtat);
console.log(`numéros avec au moins une image: ${avecImages}/${rapport.length} (${Math.round((avecImages / rapport.length) * 100)}%)`);
for (const r of rapport.filter((x) => x.etat === "images").slice(0, 8)) {
  console.log(" -", r.num, "|", r.total, "images |", (r.premier ?? "").slice(0, 90));
}

writeFileSync(join(tmpdir(), "ddg-sonde-rapport.json"), JSON.stringify(rapport, null, 1));
console.log("rapport:", join(tmpdir(), "ddg-sonde-rapport.json"));
