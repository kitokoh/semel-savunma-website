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
  // ── Extension du 22/12/2026 : FSG restés sans famille après le premier lot ──
  // 53 : fixations, joints, roulements (complément du groupe)
  5305: "mecanique", 5306: "mecanique", 5315: "mecanique", 5325: "mecanique",
  5331: "mecanique", 5342: "mecanique", 5350: "mecanique", 5355: "mecanique",
  5360: "mecanique", 5380: "mecanique", 5430: "mecanique",
  // 30-31 : transmission, arbres, accouplements, courroies
  3010: "mecanique", 3020: "mecanique", 3030: "mecanique", 3040: "mecanique",
  3110: "mecanique", 3120: "mecanique", 3130: "mecanique", 3310: "mecanique",
  // 12-14 : instruments de bord, visée, optique
  1220: "electronique", 1285: "electronique", 1290: "electronique",
  1377: "electronique", 1460: "mecanique", 1467: "mecanique",
  // 24-26 : véhicules et matériel de servitude
  2460: "mecanique", 2461: "mecanique", 2463: "mecanique", 2464: "mecanique",
  2465: "mecanique", 2466: "mecanique", 2640: "mecanique",
  // 42-48 : fluides, filtres, tuyauterie, moteurs hydrauliques
  4140: "hydraulique", 4210: "hydraulique", 4240: "hydraulique", 4310: "hydraulique",
  4320: "hydraulique", 4332: "hydraulique", 4520: "hydraulique", 4540: "hydraulique",
  4610: "hydraulique", 4621: "hydraulique", 4810: "hydraulique",
  // 58-63 : composants électriques et électroniques
  5820: "electromecanique", 5835: "electromecanique", 5840: "electromecanique",
  5855: "electromecanique", 5910: "electromecanique", 5925: "electromecanique",
  5935: "electromecanique", 5945: "electromecanique", 5950: "electromecanique",
  5961: "electromecanique", 5965: "electromecanique", 5970: "electromecanique",
  5977: "electromecanique", 5980: "electromecanique", 5985: "electromecanique",
  5990: "electromecanique", 5995: "electromecanique", 6010: "electromecanique",
  6012: "electromecanique", 6020: "electromecanique", 6039: "electromecanique",
  6105: "electromecanique", 6130: "electromecanique", 6210: "electronique",
  6330: "electromecanique",
  // 66 : instruments de mesure
  6605: "electronique", 6620: "electronique", 6625: "electronique",
  6635: "electronique", 6685: "electronique",
  // divers (outillage, quincaillerie, matières)
  5130: "mecanique", 5350: "mecanique", 8115: "structure", 8465: "structure",
  9320: "structure", 9330: "structure", 9390: "structure", 9540: "structure",
  1680: "mecanique", 1730: "mecanique", 2835: "moteur", 2915: "moteur",
  2925: "moteur", 2935: "moteur", 3830: "mecanique", 4010: "mecanique",
  // 10-12 : armes, munitions, instruments de bord (libellés relevés en base)
  1005: "mecanique", 1015: "mecanique", 1025: "mecanique", 1040: "mecanique",
  1090: "mecanique", 1265: "electronique", "0021": "electromecanique",
  "0085": "electronique", "0330": "mecanique",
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
