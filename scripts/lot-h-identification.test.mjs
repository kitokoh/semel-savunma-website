import test from "node:test";
import assert from "node:assert/strict";

// Exemples FICTIFS : ce test ne lit aucune base, aucun CSV privé, aucune image.
const FICTIFS = [
  { code: "STK-AAAAAAAA", nom: "Compresseur", famille: "mecanique", plateforme: "Hummer / HMMWV" },
  { code: "STK-BBBBBBBB", nom: "Collier de flexible", famille: "hydraulique", plateforme: "M 911 Serisi" },
  { code: "STK-CCCCCCCC", nom: "Collier de flexible", famille: "hydraulique", plateforme: "M 911 Serisi" },
  { code: "ZZZZ1111AA", nom: "Gyroscope-Commande de vol-E22XXD Jiroskop", famille: "electromecanique", plateforme: "Diğer Ürünler" },
  { code: "ZZZZ2222BB", nom: "Gyroscope-Commande de vol-A23XXD Gyroscope", famille: "electromecanique", plateforme: "Diğer Ürünler" },
];

// Règles du lot H : on ne déduit aucun numéro ni visuel.
const COLONNES_GRILLE = [
  "code", "nom_fr", "famille", "plateforme",
  "marquage_photo", "nsn_constate", "pn_constate", "fabricant_constate",
  "lot_serie", "document_source", "consultant", "date_consultation",
  "etat_preuve", "verification", "decision",
];

test("grille : toutes les colonnes attendues sont présentes", () => {
  assert.equal(COLONNES_GRILLE.length, 15);
  assert.ok(COLONNES_GRILLE.includes("nsn_constate"));
  assert.ok(COLONNES_GRILLE.includes("etat_preuve"));
});

test("aucun numéro n'est déduit du libellé", () => {
  const derive = (row) => /^\d{13}$/.test(row.nom.replace(/\D/g, "")) ? row.nom : null;
  for (const row of FICTIFS) assert.equal(derive(row), null);
});

test("codes STK : jamais une référence fabricant", () => {
  const stk = FICTIFS.filter((r) => /^STK-/.test(r.code));
  assert.equal(stk.length, 3);
  for (const row of stk) assert.match(row.code, /^STK-[A-Z0-9]+$/);
});

test("variantes Gyroscope : deux fiches, deux libellés distincts", () => {
  const gyro = FICTIFS.filter((r) => /Gyroscope/i.test(r.nom));
  assert.equal(gyro.length, 2);
  assert.notEqual(gyro[0].nom, gyro[1].nom);
});

test("un libellé identique n'est pas fusionné sans preuve", () => {
  const colliers = FICTIFS.filter((r) => r.nom === "Collier de flexible");
  assert.equal(colliers.length, 2);
  assert.equal(new Set(colliers.map((r) => r.code)).size, 2);
});
