import assert from "node:assert/strict";
import test from "node:test";
import {
  auditCatalogue,
  brandMentions,
  classifyPhoto,
  localDatabaseUrl,
  renderCsv,
  renderReport,
  taskBatches,
  visiblePhotoAudit,
  visiblePhotoCsv,
} from "./qa-catalogue-187.mjs";

test("les visuels de remplacement sont comptés sans masquer les liens cassés, bloqués ou divergents", () => {
  const media = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const records = [
    { code: "fallback", nsn: "1", image_key: "" },
    { code: "private", nsn: "", image_key: "/media/" + media },
    { code: "+broken", nsn: "2", image_key: "/images/missing.jpg" },
    { code: "excluded", nsn: "3", image_key: "/images/old.jpg" },
    { code: "none", nsn: "", image_key: "" },
  ];
  const resolve = item => ({ imageKey: item.nsn === "1" ? "/images/recovered.jpg" : item.nsn === "3" ? null : item.imageKey });
  const result = visiblePhotoAudit(records, {
    displayPhoto: resolve, detailPhotos: item => item.nsn === "2" ? { imageKey: null } : resolve(item),
    imageExists: path => path === "/images/recovered.jpg", mediaExists: id => id === media,
  });
  assert.deepEqual(result.summary, {
    visible: 2, fallback: 1, missingWithNsn: 2, missingWithoutNsn: 1, broken: 1, disagreement: 1,
  });
  assert.deepEqual(result.missing.map(x => x.reason), ["introuvable", "écarté", "absent"]);
  assert.match(visiblePhotoCsv(result.missing), /"'\+broken"/);
  assert.equal(records[0].image_key, "");
});

test("limite le bilan local à PostgreSQL en boucle locale", () => {
  assert.equal(localDatabaseUrl("postgresql://127.0.0.1:5432/catalogue"), "postgresql://127.0.0.1:5432/catalogue");
  for (const url of ["postgres://db.example.org/test", "postgres://localhost/test?host=example.org", "https://localhost/"]) {
    assert.throws(() => localDatabaseUrl(url));
  }
});

const base = (over = {}) => ({
  code: "TEST-1",
  name_fr: "Filtre à huile",
  name_tr: "Yağ filtresi",
  name_en: "Oil filter",
  name_ar: "فلتر زيت",
  name_ru: "Масляный фильтр",
  name_uk: "Мастильний фільтр",
  spec_fr: "Filtre à huile factice.",
  spec_tr: "Sahte yağ filtresi.",
  spec_en: "Fictitious oil filter.",
  spec_ar: "فلتر زيت وهمي.",
  spec_ru: "Фиктивный масляный фильтр.",
  spec_uk: "Вигаданий масляний фільтр.",
  nsn: "2530-01-412-7788",
  part_number: "P-100",
  category: "mecanique",
  platform: "M113",
  image_key: "/images/products/kkairis-nsn-2530-01-412-7788.jpg",
  active: true,
  ...over,
});

const options = {
  imageExists: (key) => !key.includes("absent"),
  mediaExists: (id) => id === "11111111-1111-1111-1111-111111111111",
};

test("classe absence, image par défaut, fichier cassé, photo propre et visuel à vérifier", () => {
  assert.equal(classifyPhoto(null, options).status, "absence");
  assert.equal(classifyPhoto("  ", options).status, "absence");
  assert.equal(classifyPhoto("/images/products/categorie-mecanique.jpg", options).status, "image_defaut");
  assert.equal(classifyPhoto("/images/components.jpg", options).status, "image_defaut");
  assert.equal(classifyPhoto("/images/products/kkairis-nsn-absent.jpg", options).status, "fichier_casse");
  assert.equal(classifyPhoto("/images/products/kkairis-nsn-2530.jpg", options).status, "photo_propre");
  assert.equal(classifyPhoto("/images/products/web-nsn-2530.jpg", options).status, "a_verifier");
  assert.equal(classifyPhoto("/images/products/mystere.jpg", options).status, "a_verifier");
  assert.equal(classifyPhoto("/images/products/123-wbparts-pn-1.jpg", options).status, "photo_propre");
  assert.equal(classifyPhoto("/images/products/214-adsiz-tasarim-97.jpg", options).status, "a_verifier");
  assert.equal(classifyPhoto("/media/11111111-1111-1111-1111-111111111111", options).status, "a_verifier");
  assert.equal(classifyPhoto("/media/22222222-2222-2222-2222-222222222222", options).status, "fichier_casse");
});

test("totalise les photos, les champs vides par langue et les visuels partagés", () => {
  const products = [
    base({ code: "B" }),
    base({ code: "A", image_key: "/images/products/kkairis-nsn-2530-01-412-7788.jpg" }),
    base({ code: "C", image_key: null, nsn: "", spec_uk: "", name_en: "" }),
    base({ code: "D", image_key: "/images/products/categorie-mecanique.jpg" }),
    base({ code: "E", image_key: "/images/products/kkairis-nsn-absent.jpg" }),
    base({ code: "F", image_key: "/images/products/web-nsn-1.jpg" }),
    base({ code: "Z", active: false }),
  ];
  const audit = auditCatalogue(products, options);
  assert.equal(audit.scope.active, 6);
  assert.equal(audit.scope.inactive, 1);
  assert.deepEqual(audit.photoCounts, {
    photo_propre: 2,
    a_verifier: 1,
    image_defaut: 1,
    absence: 1,
    fichier_casse: 1,
  });
  assert.equal(audit.shared.keys, 1);
  assert.equal(audit.shared.refs, 2);
  assert.equal(audit.missing.nsn, 1);
  assert.equal(audit.missing.photo, 1);
  assert.equal(audit.missing.names.en, 1);
  assert.equal(audit.missing.descriptions.uk, 1);
  assert.equal(audit.missing.names.fr, 0);
  const rowA = audit.rows.find((row) => row.code === "A");
  assert.equal(rowA.shared_photo, true);
  assert.equal(rowA.shared_count, 2);
  const rowC = audit.rows.find((row) => row.code === "C");
  assert.deepEqual(rowC.missing_names, ["en"]);
  assert.deepEqual(rowC.missing_descriptions, ["uk"]);
});

test("signale les marques tierces et les références conflictuelles sans conclure", () => {
  assert.deepEqual(brandMentions(base({ name_fr: "Filtre compatible Caterpillar 320" })), ["caterpillar"]);
  assert.deepEqual(brandMentions(base({ name_en: "Bosch starter" })), ["bosch"]);
  assert.deepEqual(brandMentions(base({ name_fr: "Filtre à huile" })), []);
  assert.deepEqual(brandMentions(base({ spec_tr: "Sahte KOMATSU parçası" })), ["komatsu"]);

  const products = [
    base({ code: "A", nsn: "2530-01-412-7788", part_number: "P-100", name_fr: "Filtre Caterpillar" }),
    base({ code: "B", nsn: "2530014127788", part_number: "P-100", name_fr: "Filtre" }),
    base({ code: "C", nsn: "9999-99-999-9999", part_number: "P-200" }),
  ];
  const audit = auditCatalogue(products, options);
  assert.equal(audit.brand.refs, 1);
  assert.deepEqual(audit.brand.tokens, [["caterpillar", 1]]);
  assert.deepEqual(audit.conflicts.nsn, { groups: 1, refs: 2 });
  assert.deepEqual(audit.conflicts.partNumber, { groups: 1, refs: 2 });
  const rowA = audit.rows.find((row) => row.code === "A");
  assert.equal(rowA.brand_mentions[0], "caterpillar");
  assert.equal(rowA.conflicts.length, 2);
  const rowC = audit.rows.find((row) => row.code === "C");
  assert.deepEqual(rowC.conflicts, []);
});

test("génère un CSV par code et un bilan daté sans information de connexion", () => {
  const audit = auditCatalogue([
    base({ code: "A" }),
    base({ code: "B", image_key: null, nsn: "1111-11-111-1111", part_number: "P-200" }),
  ], options);
  const csv = renderCsv(audit);
  const lines = csv.trimEnd().split("\r\n");
  assert.equal(lines.length, 3);
  assert.match(lines[0], /^"code";"nom_fr";.*"statut_photo";/);
  assert.match(lines[1], /^"A";"Filtre à huile";.*"photo_propre";"kkairis";"non";"non";/);
  assert.match(lines[2], /^"B";.*"absence";"aucune";"non";"non";"";"";"";"";""$/);

  const report = renderReport(audit, {
    date: "2026-12-29",
    csvFile: "docs/qualite-catalogue/catalogue-187-2026-12-29.csv",
    imagesDir: "client/public",
  });
  assert.match(report, /# Inventaire catalogue #187 — 2026-12-29/);
  assert.match(report, /Base locale uniquement/);
  assert.match(report, /production ne sont pas vérifiés/);
  assert.match(report, /node --test scripts\/qa-catalogue-187\.test\.mjs/);
  assert.match(report, /Descriptif UK vide \| 0 \|/);
  assert.doesNotMatch(report, /postgres:\/\//);
  assert.doesNotMatch(report, /DATABASE_URL=/);
});

test("contrôle aussi les images sans préfixe connu et les identifiants invalides", () => {
  for (const key of ["/images/products/absent.jpg", "/images/web-nsn-absent.jpg", "/media/invalide"]) {
    assert.equal(classifyPhoto(key, options).status, "fichier_casse");
  }
});

test("protège les cellules CSV sans décaler les colonnes ou les lignes", () => {
  const csv = renderCsv(auditCatalogue([base({ code: "=1+1", name_fr: "\t@nom", part_number: 'a;"b\nc' })], options));
  assert.equal(csv.trimEnd().split("\r\n").length, 2);
  assert.match(csv, /"'=1\+1";"' @nom";/);
  assert.match(csv, /"a;""b c"/);
});

test("répartit exactement une fois chaque fiche active sans NSN ou sans image", () => {
  const audit = auditCatalogue([
    base({code: "A", image_key: ""}), base({code: "B", nsn: null}),
    base({code: "G", image_key: null, nsn: " "}),
    base({code: "H", image_key: null, nsn: null, part_number: " "}),
    base({code: "OK"}), base({code: "OFF", nsn: null, active: false}),
  ], options);
  const lots = taskBatches(audit.rows);
  assert.deepEqual(Object.values(lots).map(rows => rows.map(r => r.code)), [["A"], ["B"], ["G"], ["H"]]);
});
