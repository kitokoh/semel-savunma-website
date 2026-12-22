/**
 * Classe les fiches importées de kkairis (sort_order >= 3479, toutes en
 * `mecanique` par défaut) dans leur famille technique SEMEL, à partir du
 * FSG (4 premiers chiffres du NSN, nomenclature fédérale) et du libellé.
 *
 *   node scripts/classer-familles-kkairis.mjs --rapport   # ce qui serait fait
 *   node scripts/classer-familles-kkairis.mjs --apply     # écrit en base
 *
 * Règles : aucun libellé inventé ; seule la colonne `category` change ;
 * une fiche dont le FSG n'est pas dans la table reste en `mecanique`.
 */
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

const apply = process.argv.includes("--apply");
const env = fs.readFileSync(path.resolve(".env"), "utf8");
const url = env.match(/^DATABASE_URL=(.*)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "");

/** FSG → famille SEMEL. */
const FSG = {
  // groupe 25-30 : véhicules, freins, direction, suspension, moteur
  2510: "structure", 2520: "mecanique", 2530: "mecanique", 2540: "mecanique",
  2590: "mecanique", 2805: "moteur", 2815: "moteur", 2910: "moteur",
  2920: "electromecanique", 2930: "moteur", 2940: "moteur", 2990: "moteur",
  3010: "mecanique", 3020: "mecanique", 3030: "mecanique", 3040: "mecanique",
  3110: "mecanique", 3120: "mecanique",
  // 43-49 : fluides, filtres, tuyauterie
  4130: "hydraulique", 4330: "hydraulique", 4710: "hydraulique",
  4720: "hydraulique", 4730: "hydraulique", 4820: "hydraulique",
  // 53 : roulements, joints, engrenages
  5310: "mecanique", 5315: "mecanique", 5320: "mecanique", 5330: "mecanique",
  5340: "mecanique", 5365: "mecanique",
  // 59-66 : électrique, électronique, instruments
  5930: "electromecanique", 5940: "electromecanique", 5963: "electromecanique",
  5999: "electromecanique", 6110: "electromecanique", 6140: "electromecanique",
  6150: "electromecanique", 6220: "electronique", 6240: "electronique",
  6650: "electronique", 6680: "electronique", 6695: "electronique",
  // 12 : optique / visée
  1240: "electronique", 1260: "electronique",
};

/** Libellés qui tranchent quand le FSG ne dit rien (mot-clé → famille). */
const MOTS = [
  [/HOSE|FLEXIBLE|TUYAU|PIPE|TUBE|COUPLING|RACCORD/i, "hydraulique"],
  [/VALVE|ROBINET|POMPE|PUMP|FILTER|FILTRE|SEPARATOR|SÉPARATEUR/i, "hydraulique"],
  [/BEARING|ROULEMENT|GASKET|JOINT|SEAL|O-RING|GEAR|PIGNON|SPRING|RESSORT/i, "mecanique"],
  [/WIRING|HARNESS|FAISCEAU|SWITCH|INTERRUPTEUR|RELAY|RELAIS|LAMP|FEU|CABLE/i, "electromecanique"],
  [/CIRCUIT|CARTE|BOARD|SENSOR|CAPTEUR|MODULE|PERISCOPE|PÉRISCOPE|PRISM|PRISME|SIGHT|OPTIC/i, "electronique"],
  [/ENGINE|MOTEUR|CYLINDER|CYLINDRE|PISTON|TURBO|INJECTOR|INJECTEUR/i, "moteur"],
  [/BRACKET|SUPPORT|PLATE|PLAQUE|BRACKET|FRAME|CHÂSSIS|HULL|COVER|CAPOT/i, "structure"],
];

function familleDe(nsn, nom) {
  const fsg = typeof nsn === "string" ? nsn.slice(0, 4) : "";
  if (FSG[fsg]) return FSG[fsg];
  const texte = (nom ?? "").toString();
  for (const [re, fam] of MOTS) if (re.test(texte)) return fam;
  return "mecanique";
}

const client = new Client({ connectionString: url });
await client.connect();
const { rows } = await client.query(
  "select id, nsn, name_tr, category from products where sort_order >= 3479",
);
const changements = [];
for (const row of rows) {
  const fam = familleDe(row.nsn, row.name_tr);
  if (fam !== row.category) changements.push({ ...row, nouvelle: fam });
}
const parFamille = {};
for (const c of changements) parFamille[c.nouvelle] = (parFamille[c.nouvelle] || 0) + 1;

console.log(`fiches kkairis : ${rows.length}`);
console.log(`à reclasser : ${changements.length}`);
console.log(parFamille);

if (apply && changements.length) {
  const groupes = new Map();
  for (const c of changements) {
    if (!groupes.has(c.nouvelle)) groupes.set(c.nouvelle, []);
    groupes.get(c.nouvelle).push(c.id);
  }
  for (const [fam, ids] of groupes) {
    await client.query(
      "update products set category = $1 where id = any($2::uuid[])",
      [fam, ids],
    );
  }
  console.log("appliqué :", [...groupes].map(([f, ids]) => `${f} ${ids.length}`).join(" · "));
} else if (!apply) {
  console.log("Rapport seul : relancer avec --apply pour écrire en base.");
}
await client.end();
