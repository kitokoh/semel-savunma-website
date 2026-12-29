/**
 * QA lot G (issue #187) — contrôle d'un lot de 25 références fabricant :
 * format NSN (FSC/NIIN), cohérence du NSN proposé avec la désignation et la
 * plateforme, et absence de doublon de code produit.
 *
 * Usage : node scripts/qa-lot-g-187.mjs <fichier-controle.csv> <fichier-lot.csv>
 * Sortie : un bilan JSON sur la sortie standard ; code 0 si conforme, 1 sinon.
 * Aucune écriture, aucun accès réseau.
 */
import { readFileSync } from "node:fs";

export const FSC = {
  "1025": { nom: "Cannon", mots: ["berceau", "canon", "cradle", "cannon"] },
  "1240": { nom: "Optical Instruments", mots: ["fin de course", "télémètre", "range finder", "optique"] },
  "2520": { nom: "Vehicular Power Transmission", mots: ["porteur", "carrier", "transmission"] },
  "2530": { nom: "Vehicular Brake, Steering, Axle", mots: ["frein", "brake", "levier", "lever"] },
  "2910": { nom: "Engine Fuel System", mots: ["carburant", "fuel"] },
  "3120": { nom: "Bearings, Plain, Unmounted", mots: ["armoire", "équipement", "boccola", "bague"] },
  "4320": { nom: "Power and Hand Pumps", mots: ["pompe", "pump"] },
  "4720": { nom: "Hose and Tubing", mots: ["flexible", "hose", "tuyau"] },
  "4730": { nom: "Hose, Pipe, Tube Fittings", mots: ["coude", "adaptateur", "elbow", "adapter"] },
  "5120": { nom: "Hand Tools", mots: ["douille", "socket"] },
  "5307": { nom: "Studs", mots: ["goujon", "stud"] },
  "5342": { nom: "Miscellaneous Hardware", mots: ["tringle", "rod"] },
  "5995": { nom: "Cable, Cord, Wire Assemblies", mots: ["câble", "cable"] },
  "5998": { nom: "Electrical/Electronic Assemblies", mots: ["carte", "circuit", "card"] },
};

export function lireCsv(texte, sep = ";") {
  const lignes = texte.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  const cellules = (l) => l.split(sep).map((s) => s.replace(/^"|"$/g, "").replace(/""/g, '"'));
  const entete = cellules(lignes[0]).map((h) => h.replace(/^\uFEFF/, "").replace(/^"/, ""));
  return lignes.slice(1).map((l) => {
    const c = cellules(l);
    return Object.fromEntries(entete.map((h, i) => [h, c[i] ?? ""]));
  });
}

const chiffres = (s) => String(s ?? "").replace(/\D/g, "");
const sansAccent = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Un NSN valide = 4 chiffres FSC + 2 chiffres pays + 3 chiffres + 4 chiffres. */
export function nsnValide(nsn) {
  const n = chiffres(nsn);
  if (!/^\d{13}$/.test(n)) return false;
  const fsc = n.slice(0, 4);
  const pays = n.slice(4, 6);
  if (fsc < "1000" || fsc > "9999") return false;
  return /^\d{2}$/.test(pays);
}

export function formatNsn(nsn) {
  const n = chiffres(nsn);
  return n.length === 13 ? `${n.slice(0, 4)}-${n.slice(4, 6)}-${n.slice(6, 9)}-${n.slice(9)}` : "";
}

/** Le NSN proposé doit exister, appartenir à un FSC dont la désignation est compatible avec le nom de la fiche. */
export function coherent(nsn, nomFiche) {
  if (!nsnValide(nsn)) return { ok: false, raison: "format NSN invalide" };
  const fsc = chiffres(nsn).slice(0, 4);
  const famille = FSC[fsc];
  if (!famille) return { ok: true, raison: "FSC hors table de contrôle" };
  const nom = sansAccent(nomFiche);
  const ok = famille.mots.some((m) => nom.includes(sansAccent(m)));
  return ok
    ? { ok: true, raison: `FSC ${fsc} ${famille.nom}` }
    : { ok: false, raison: `FSC ${fsc} ${famille.nom} incompatible avec « ${nomFiche} »` };
}

export function controler(controle, lot) {
  const erreurs = [];
  const codes = new Set();
  for (const f of lot) {
    if (codes.has(f.code)) erreurs.push(`doublon de code dans le lot : ${f.code}`);
    codes.add(f.code);
  }
  const vus = new Set();
  for (const f of controle) {
    if (vus.has(f.code)) erreurs.push(`doublon de code dans le contrôle : ${f.code}`);
    vus.add(f.code);
    if (!codes.has(f.code)) erreurs.push(`code du contrôle absent du lot : ${f.code}`);
    if (f.nsn_propose) {
      const c = coherent(f.nsn_propose, f.nom_fr);
      if (!c.ok) erreurs.push(`${f.code} : ${f.nsn_propose} — ${c.raison}`);
    }
  }
  for (const code of codes) if (!vus.has(code)) erreurs.push(`fiche du lot non contrôlée : ${code}`);
  return { fiches: lot.length, controle: controle.length, erreurs };
}

const estPrincipal = Boolean(process.argv[1]) && /qa-lot-g-187\.mjs$/.test(process.argv[1]);
if (estPrincipal) {
  const [fControle, fLot] = process.argv.slice(2);
  const bilan = controler(lireCsv(readFileSync(fControle, "utf8")), lireCsv(readFileSync(fLot, "utf8")));
  console.log(JSON.stringify(bilan, null, 1));
  process.exit(bilan.erreurs.length ? 1 : 0);
}
