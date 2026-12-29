import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lireCsv } from "./qa-lot-g-187.mjs";

// Par défaut toutes les données sont fictives. En option, vérifier la grille
// privée sans afficher les codes, désignations ou réponses.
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
  "etat_preuve", "verification", "decision", "question_atelier",
];

test("grille : toutes les colonnes attendues sont présentes", () => {
  assert.equal(COLONNES_GRILLE.length, 16);
  assert.ok(COLONNES_GRILLE.includes("nsn_constate"));
  assert.ok(COLONNES_GRILLE.includes("etat_preuve"));
});

function verifierGrille(rows) {
  assert.equal(rows.length, 48);
  const codes = new Set();
  for (const [i, row] of rows.entries()) {
    assert.deepEqual(Object.keys(row), COLONNES_GRILLE);
    for (const key of ["code", "nom_fr", "famille", "plateforme", "question_atelier"])
      assert.ok(row[key].trim().length > 0, "Champ " + key + " manquant, ligne " + (i + 2));
    for (const key of COLONNES_GRILLE.slice(4, -1))
      assert.equal(row[key].trim().length, 0, "Preuve préremplie, ligne " + (i + 2));
    codes.add(row.code.trim().toUpperCase());
  }
  assert.equal(codes.size, 48);
}

test("48 questions, codes distincts et aucun marquage inventé", () => {
  const rows = Array.from({ length: 48 }, (_, i) => ({
    ...Object.fromEntries(COLONNES_GRILLE.map(key => [key, ""])),
    code: "TEST-" + i, nom_fr: "Pièce", famille: "Test", plateforme: "Fixture",
    question_atelier: "Quel marquage figure sur la pièce ?",
  }));
  verifierGrille(rows);
  for (const change of [{ code: "test-0" }, { nsn_constate: "123" }, { question_atelier: " " }]) {
    assert.throws(() => verifierGrille(rows.map((row, i) => i === 1 ? { ...row, ...change } : row)));
  }
});

if (process.env.SEMEL_GRILLE_H) {
  test("grille privée locale complète, avant collecte", () => {
    verifierGrille(lireCsv(readFileSync(process.env.SEMEL_GRILLE_H, "utf8")));
  });
}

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
