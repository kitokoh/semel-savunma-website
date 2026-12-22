/**
 * Classe les fiches de l'import 0061 restées dans leur catégorie initiale
 * et non modifiées depuis leur création, à partir du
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
import { fileURLToPath } from "node:url";
import { Client } from "pg";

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
  5305: "mecanique", 5306: "mecanique", 5325: "mecanique",
  5331: "mecanique", 5342: "mecanique", 5350: "mecanique", 5355: "mecanique",
  5360: "mecanique", 5380: "mecanique", 5430: "mecanique",
  // 30-31 : transmission, arbres, accouplements, courroies
  3130: "mecanique", 3310: "mecanique",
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
  5130: "mecanique", 8115: "structure", 8465: "structure",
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

// Le rang seul ne permet pas de distinguer une fiche ajoutée par un opérateur.
// La migration est immuable. Refuser l'écriture si son format a changé.
function importCodes() {
  const file = new URL("../drizzle/migrations/0061_catalogue_kkairis.sql", import.meta.url);
  const source = fs.readFileSync(file, "utf8");
  const codes = new Map();
  for (const match of source.matchAll(/^  \('([^']+)',.*?,true,(\d+)\)[,;]?\r?$/gm)) {
    codes.set(match[1], Number(match[2]));
  }
  if (codes.size !== 1919) throw new Error("Import 0061 incomplet ou illisible.");
  return codes;
}

export async function classerFamilles(client, { apply = false } = {}) {
  const codes = importCodes();
  const { rows } = await client.query(
    `SELECT id, code, nsn, name_tr, sort_order FROM products
     WHERE code = ANY($1::text[]) AND stock_code = code
       AND category = 'mecanique' AND updated_at = created_at`, [[...codes.keys()]],
  );
  const changes = [];
  const counts = {};
  for (const row of rows) {
    if (codes.get(row.code) !== row.sort_order) continue;
    const family = familleDe(row.nsn, row.name_tr);
    if (family === "mecanique") continue;
    changes.push({ ...row, family });
    counts[family] = (counts[family] ?? 0) + 1;
  }
  let applied = 0;
  if (apply && changes.length) {
    // Une seule instruction. Revalider les critères sous verrou pour ne pas
    // écraser la saisie éventuelle d'un opérateur entre lecture et écriture.
    const result = await client.query(
      `UPDATE products p SET category = c.family, updated_at = clock_timestamp()
       FROM jsonb_to_recordset($1::jsonb)
         AS c(id uuid, code text, nsn text, name_tr text, sort_order int, family text)
       WHERE p.id = c.id AND p.code = c.code AND p.stock_code = c.code
         AND p.category = 'mecanique' AND p.updated_at = p.created_at
         AND p.nsn IS NOT DISTINCT FROM c.nsn AND p.name_tr = c.name_tr
         AND p.sort_order = c.sort_order`, [JSON.stringify(changes)],
    );
    applied = result.rowCount;
  }
  return { candidates: changes.length, counts, applied };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const env = fs.readFileSync(path.resolve(".env"), "utf8");
  const url = env.match(/^DATABASE_URL=(.*)$/m)?.[1]?.trim().replace(/^["']|["']$/g, "");
  if (!url) throw new Error("DATABASE_URL absente du fichier .env");
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const apply = process.argv.includes("--apply");
    const result = await classerFamilles(client, { apply });
    console.log("À reclasser", result.candidates, result.counts);
    if (apply) console.log("Fiches reclassées", result.applied);
    else console.log("Rapport seul. Relancer avec --apply pour écrire en base.");
  } finally {
    await client.end();
  }
}
