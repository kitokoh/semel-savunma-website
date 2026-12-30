import assert from "node:assert/strict";
import test from "node:test";
import { coherent, controler, formatNsn, lireCsv, nsnValide } from "./qa-lot-g-187.mjs";

const lot = [
  { code: "FICTIF-001", nom_fr: "Pompe rotative", part_number: "0000001" },
  { code: "FICTIF-002", nom_fr: "Coude de tuyauterie", part_number: "0000002" },
];

test("formatNsn et nsnValide n'acceptent qu'un NSN à 13 chiffres", () => {
  assert.equal(formatNsn("5945014782482"), "5945-01-478-2482");
  assert.equal(nsnValide("5945-01-478-2482"), true);
  assert.equal(nsnValide("5938-821-8821"), false, "valeur revendeur au format court");
  assert.equal(nsnValide("5938821"), false);
  assert.equal(nsnValide("0123-56-789-0123"), false, "FSC hors plage 1000-9999");
  assert.equal(nsnValide(""), false);
});

test("coherent refuse un FSC dont la désignation contredit le nom de la fiche", () => {
  assert.equal(coherent("4320-01-347-8213", "Pompe rotative").ok, true);
  const faux = coherent("1240-01-498-2086", "Fin de course");
  assert.equal(faux.ok, false);
  assert.equal(coherent("9999-01-498-2086", "Pompe").inconnu, true);
  assert.equal(coherent("9999-01-498-2086", "Pompe").ok, false);
  assert.equal(nsnValide("X4320-01-347-8213"), false);
  assert.equal(formatNsn("X4320-01-347-8213"), "");
  assert.equal(coherent("5995-00-772-8813", "Lubrifiant").ok, false);
  assert.equal(coherent("4320-01-347-8213", "Câble, en ensemble").ok, false);
});

test("controler exige une ligne de contrôle par fiche et refuse les doublons de code", () => {
  const bon = [
    { code: "FICTIF-001", nom_fr: "Pompe rotative", nsn_propose: "4320-01-347-8213" },
    { code: "FICTIF-002", nom_fr: "Coude de tuyauterie", nsn_propose: "4730-01-574-0819" },
  ];
  assert.deepEqual(controler(bon, lot).erreurs, []);
  const doublon = [...bon, { ...bon[0] }];
  assert.ok(controler(doublon, lot).erreurs.some((e) => e.includes("doublon")));
  const incomplet = [bon[0]];
  assert.ok(controler(incomplet, lot).erreurs.some((e) => e.includes("non contrôlée")));
  const inconnu = [...bon, { code: "FICTIF-999", nom_fr: "X", nsn_propose: "" }];
  assert.ok(controler(inconnu, lot).erreurs.some((e) => e.includes("absent du lot")));
});

test("lireCsv lit un export point-virgule avec BOM et guillemets", () => {
  assert.deepEqual(lireCsv('a;b\n"t;u";"x""y\nz"\r\n'), [{ a: "t;u", b: 'x"y\nz' }]);
  for (const bad of ["a;a\n1;2", 'a;b\n"abc;def', "a;b\n1;2;3", ""]) {
    assert.throws(() => lireCsv(bad), /CSV invalide/);
  }
  const rows = lireCsv('\uFEFF"code";"nom_fr";"nsn_propose"\n"FICTIF-001";"Pompe rotative";"4320-01-347-8213"\n');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].code, "FICTIF-001");
  assert.equal(rows[0].nsn_propose, "4320-01-347-8213");
});
