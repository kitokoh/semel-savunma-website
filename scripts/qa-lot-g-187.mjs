/**
 * QA lot G (issue #187) — contrôle d'un lot de 25 références fabricant :
 * format NSN, indices de cohérence avec la désignation et doublons de code.
 * La compatibilité de famille ne prouve ni le fabricant ni la variante.
 *
 * Usage : node scripts/qa-lot-g-187.mjs <fichier-controle.csv> <fichier-lot.csv>
 * Sortie : un bilan JSON sur la sortie standard ; code 0 si conforme, 1 sinon.
 * Aucune écriture, aucun accès réseau.
 */
import { readFileSync } from "node:fs";

export const FSC = {
  "1025": { nom: "Cannon", mots: ["berceau", "canon", "cradle", "cannon"] },
  "1240": { nom: "Optical Instruments", mots: ["télémètre", "range finder", "optique"] },
  "2520": { nom: "Vehicular Power Transmission", mots: ["porteur", "carrier", "transmission"] },
  "2530": { nom: "Vehicular Brake, Steering, Axle", mots: ["frein", "brake", "levier", "lever"] },
  "2910": { nom: "Engine Fuel System", mots: ["carburant", "fuel"] },
  "3120": { nom: "Bearings, Plain, Unmounted", mots: ["boccola", "bague", "coussinet"] },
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
  const input = texte.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows = [];
  let row = [], field = "", quoted = false, closed = false;
  for (let i = 0; i <= input.length; i++) {
    const ch = input[i] ?? "\n";
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (input[i + 1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (ch === sep || ch === "\n") {
      row.push(field);
      if (ch === "\n") {
        if (row.length > 1 || field.trim()) rows.push(row);
        row = [];
      }
      field = ""; closed = false;
    } else if (closed || (ch === '"' && field)) {
      throw new Error("CSV invalide : guillemets mal placés");
    } else if (ch === '"') quoted = true;
    else field += ch;
  }
  if (quoted) throw new Error("CSV invalide : guillemets non fermés");
  const keys = rows.shift()?.map(key => key.trim());
  if (!keys?.length || keys.includes("") || new Set(keys).size !== keys.length)
    throw new Error("CSV invalide : en-tête absent, incomplet ou dupliqué");
  return rows.map((fields, index) => {
    if (fields.length !== keys.length) throw new Error("CSV invalide à la ligne " + (index + 2));
    return Object.fromEntries(keys.map((key, i) => [key, fields[i]]));
  });
}

const chiffres = (s) => String(s ?? "").replace(/\D/g, "");
const sansAccent = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Un NSN valide = 4 chiffres FSC + 2 chiffres pays + 3 chiffres + 4 chiffres. */
export function nsnValide(nsn) {
  if (!/^(?:\d{13}|\d{4}-\d{2}-\d{3}-\d{4})$/.test(String(nsn ?? "").trim())) return false;
  const n = chiffres(nsn);
  if (!/^\d{13}$/.test(n)) return false;
  const fsc = n.slice(0, 4);
  const pays = n.slice(4, 6);
  if (fsc < "1000" || fsc > "9999") return false;
  return /^\d{2}$/.test(pays);
}

export function formatNsn(nsn) {
  const n = chiffres(nsn);
  return nsnValide(nsn) ? `${n.slice(0, 4)}-${n.slice(4, 6)}-${n.slice(6, 9)}-${n.slice(9)}` : "";
}

/** Simple filtre lexical. Une correspondance reste à vérifier sur pièces. */
export function coherent(nsn, nomFiche) {
  if (!nsnValide(nsn)) return { ok: false, raison: "format NSN invalide" };
  const fsc = chiffres(nsn).slice(0, 4);
  const famille = FSC[fsc];
  if (!famille) return { ok: false, inconnu: true, raison: "FSC non vérifié, hors table de contrôle" };
  const nom = sansAccent(nomFiche);
  const words = " " + nom.replace(/[^a-z0-9]+/g, " ") + " ";
  const ok = famille.mots.some((m) => words.includes(" " + sansAccent(m) + " "));
  return ok
    ? { ok: true, raison: `FSC ${fsc} ${famille.nom}` }
    : { ok: false, raison: `FSC ${fsc} ${famille.nom} incompatible avec « ${nomFiche} »` };
}

export function controler(controle, lot) {
  const erreurs = [];
  if (!lot.length) erreurs.push("lot vide");
  const originaux = new Map(lot.map(f => [f.code, f.nom_fr]));
  const codes = new Set();
  for (const f of lot) {
    if (!f.code?.trim()) erreurs.push("code du lot absent");
    if (codes.has(f.code)) erreurs.push(`doublon de code dans le lot : ${f.code}`);
    codes.add(f.code);
  }
  const vus = new Set();
  for (const f of controle) {
    if (!f.code?.trim() || !Object.hasOwn(f, "nsn_propose")) erreurs.push("code ou colonne nsn_propose absent");
    if (vus.has(f.code)) erreurs.push(`doublon de code dans le contrôle : ${f.code}`);
    vus.add(f.code);
    if (!codes.has(f.code)) erreurs.push(`code du contrôle absent du lot : ${f.code}`);
    if (f.nsn_propose) {
      const c = coherent(f.nsn_propose, originaux.get(f.code) || f.nom_fr);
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
