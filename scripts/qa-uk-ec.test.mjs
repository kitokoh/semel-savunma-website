import assert from "node:assert/strict";
import test from "node:test";
import {
  FALLBACK_CHAIN,
  analyseExport,
  classifyUkrainian,
  isPartCode,
  renderCorrections,
  renderSummary,
} from "./qa-uk-ec.mjs";

// Données fictives uniquement : aucun NSN, P/N ou libellé réel du catalogue.
const rows = () => [
  {
    code: "FICT-0001",
    name_uk: "Фільтр паливний",
    spec_uk: "Фільтр паливний тонкого очищення",
    name_en: "Fuel filter",
    name_ru: "Фильтр топливный",
    name_tr: "Yakıt filtresi",
  },
  {
    code: "FICT-0002",
    name_uk: "Прокладка ущільнювача",
    spec_uk: "Прокладка ущільнювача корпуса",
    name_en: "Gasket, seal",
    name_ru: "Прокладка уплотнителя",
  },
  {
    code: "FICT-0003",
    name_uk: "Фильтр топливный",
    spec_uk: "Фильтр топливный тонкой очистки",
    name_en: "Fuel filter",
    name_ru: "Фильтр топливный",
  },
  { code: "FICT-0004", name_uk: "", spec_uk: "", name_en: "Fuel filter", name_ru: "Фильтр топливный" },
  { code: "FICT-0005", name_uk: "12713754", spec_uk: "12713754", nsn: "2520-01-067-8933", name_en: "12713754" },
  { code: "FICT-0006", name_uk: "Fuel filter", spec_uk: "Fuel filter fine", name_en: "Fuel filter" },
  {
    code: "FICT-0007",
    name_uk: "Прокладка ущільнювача корпуса",
    spec_uk: "Прокладка ущільнювача корпуса",
    name_en: "Gasket",
    name_ru: "Прокладка уплотнителя",
  },
  { code: "FICT-0008", name_uk: "Болт М10", spec_uk: "", name_en: "Bolt M10", name_ru: "Болт М10" },
];

test("sépare le libellé ukrainien du repli russe, de la valeur vide et du code de pièce", () => {
  assert.equal(classifyUkrainian("Фільтр паливний").category, "libelle_uk");
  assert.equal(classifyUkrainian("Прокладка ущільнювача").category, "libelle_uk");
  assert.equal(classifyUkrainian("Фильтр топливный").category, "repli_ru");
  assert.equal(classifyUkrainian("").category, "vide");
  assert.equal(classifyUkrainian("   ").category, "vide");
  assert.equal(classifyUkrainian("12713754").category, "code_piece");
  assert.equal(classifyUkrainian("2520-01-067-8933").category, "code_piece");
  assert.equal(classifyUkrainian("P/N 12713754").category, "code_piece");
  assert.equal(classifyUkrainian("Fuel filter").category, "repli_autre");
  assert.equal(classifyUkrainian("DİŞLİ, DÜZ").category, "repli_autre");
  assert.equal(classifyUkrainian("فاصل").category, "repli_autre");
});

test("un libellé ukrainien contenant un chiffre reste un libellé", () => {
  assert.equal(isPartCode("Болт М10"), false);
  assert.equal(classifyUkrainian("Болт М10").category, "repli_ru");
  assert.equal(classifyUkrainian("Фільтр 10 мкм").category, "libelle_uk");
});

test("les références industrielles restent des références", () => {
  for (const value of [
    "2520-01-067-8933",
    "2520010678933",
    "1015-00-566-3825",
    "P/N 12713754",
    "PN 12713754",
    "NSN 1015-00-566-3825",
    "10001-2638710",
    "MS 21904-4",
    "S-1234-56",
  ]) {
    assert.equal(isPartCode(value), true, value);
  }
});

test("un libellé en clair n'est pas pris pour une référence", () => {
  for (const value of ["Fuel filter", "CABLE ASSEM", "DİŞLİ, DÜZ", "Фільтр паливний", "Болт М10"]) {
    assert.equal(isPartCode(value), false, value);
  }
});

test("classe chaque fiche et compte les catégories", () => {
  const result = analyseExport(rows());
  const byId = new Map(result.rows.map((row) => [row.id, row]));
  assert.equal(byId.get("F0001").name_category, "libelle_uk");
  assert.equal(byId.get("F0003").name_category, "repli_ru");
  assert.equal(byId.get("F0004").name_category, "vide");
  assert.equal(byId.get("F0005").name_category, "code_piece");
  assert.equal(byId.get("F0006").name_category, "repli_autre");
  assert.equal(byId.get("F0008").name_category, "repli_ru");

  const counts = result.summary.par_categorie.name;
  assert.equal(counts.libelle_uk, 3);
  assert.equal(counts.repli_ru, 2);
  assert.equal(counts.vide, 1);
  assert.equal(counts.code_piece, 1);
  assert.equal(counts.repli_autre, 1);
  assert.equal(result.summary.fiches, 8);
  assert.equal(result.summary.fiches_avec_libelle_uk, 3);
});

test("signale les incohérences visibles dans la recherche", () => {
  const result = analyseExport(rows());
  const kinds = result.summary.incoherences;
  assert.equal(kinds.nom_uk_vide, 1);
  assert.equal(kinds.description_uk_vide, 2);
  assert.equal(kinds.nom_uk_code_piece, 1);
  assert.equal(kinds.description_uk_code_piece, 1);
  assert.equal(kinds.nom_uk_egal_reference, 1);
  assert.equal(kinds.nom_uk_en_russe, 2);
  assert.equal(kinds.description_uk_en_russe, 1);
  assert.equal(kinds.nom_uk_repli_autre_langue, 1);
  assert.equal(kinds.colonne_uk_copie_en, 2);
  assert.equal(kinds.colonne_uk_copie_ru, 2);
  assert.equal(kinds.description_uk_dupliquee, 2);
});

test("le repli affiché suit la chaîne documentée", () => {
  const result = analyseExport(rows());
  const byId = new Map(result.rows.map((row) => [row.id, row]));
  assert.equal(byId.get("F0004").repli_name, "en");
  assert.equal(byId.get("F0003").repli_name, null);
  assert.deepEqual(FALLBACK_CHAIN, ["en", "ru", "tr", "ar"]);
});

test("l'export n'est pas modifié et les champs hors liste blanche sont ignorés", () => {
  const input = rows();
  input[0].email = "client@example.org";
  input[0].customer_name = "Client Fictif";
  const snapshot = JSON.stringify(input);
  const result = analyseExport(input);
  assert.equal(JSON.stringify(input), snapshot);
  const summary = renderSummary(result, { date: "2026-12-31" });
  assert.equal(summary.includes("client@example.org"), false);
  assert.equal(summary.includes("Client Fictif"), false);
  assert.equal(result.summary.colonnes_ignorees, 2);
});

test("la synthèse et les corrections ne recopient ni NSN ni libellé réel", () => {
  const result = analyseExport(rows());
  const summary = renderSummary(result, { date: "2026-12-31" });
  const corrections = renderCorrections(result, { date: "2026-12-31" });
  for (const text of [summary, corrections]) {
    assert.equal(text.includes("2520-01-067-8933"), false);
    assert.equal(text.includes("Фільтр паливний"), false);
    assert.equal(text.includes("12713754"), false);
  }
  assert.match(corrections, /F0004/);
  assert.match(corrections, /référence de pièce/);
  assert.match(corrections, /repli en/);
});

test("aucune correction n'est inventée pour un libellé ukrainien valide", () => {
  const result = analyseExport([rows()[0]]);
  assert.equal(result.corrections.length, 0);
  assert.equal(result.summary.par_categorie.name.libelle_uk, 1);
});

test("un export vide ne produit ni correction ni erreur", () => {
  const result = analyseExport([]);
  assert.equal(result.summary.fiches, 0);
  assert.equal(result.corrections.length, 0);
  assert.match(renderSummary(result, { date: "2026-12-31" }), /Aucune incohérence/);
});

test("accepte un tableau de fiches comme un objet { items }", () => {
  const direct = analyseExport(rows());
  const wrapped = analyseExport({ items: rows() });
  assert.deepEqual(direct.summary, wrapped.summary);
});
