// Génère les patchs de traduction des noms de produits + valeurs INC.
// Lecture seule sur la base : produit un fichier JSON de patchs, à relire avant application.
import fs from "node:fs";
import path from "node:path";
import { Client } from "pg";

const root = process.cwd();
const dictPath = path.join(root, "scripts", "i18n", "inc-dictionnaire.json");
const dict = JSON.parse(fs.readFileSync(dictPath, "utf8"));

const TURKISH = /[çğıöşüÇĞİÖŞÜ]/;

const client = new Client({
  host: process.env.PGHOST ?? "127.0.0.1",
  port: Number(process.env.PGPORT ?? 5433),
  user: process.env.PGUSER ?? "messavunma",
  password: process.env.PGPASSWORD ?? "messavunma",
  database: process.env.PGDATABASE ?? "messavunma",
});

const INC_LABELS = [
  "Ürün Adı Kodu (INC)",
  "Ürün Adı",
  "Öğe Adı",
  "Ürün Adı Kodu",
  "Item Name Code (INC)",
  "Item Name",
];

// Les valeurs INC sont stockées "code ( DESIGNATION )" ou "code (DESIGNATION)".
// On isole la désignation pour la traduire, et on reconstruit avec le même code.
function splitInc(raw) {
  const s = String(raw).trim();
  const m = /^(\d{3,8})\s*\(\s*([\s\S]*?)\s*\)\s*$/.exec(s);
  if (m) return { code: m[1], label: m[2].trim() };
  return { code: "", label: s };
}

function incValues(attributes) {
  if (!attributes) return [];
  const out = [];
  const push = (label, value) => {
    if (!value || typeof value !== "string") return;
    const l = String(label ?? "").trim();
    if (!INC_LABELS.some((k) => l.toLowerCase().includes(k.toLowerCase()))) return;
    out.push(String(value).trim());
  };
  if (Array.isArray(attributes)) {
    for (const row of attributes) {
      if (!row || typeof row !== "object") continue;
      push(row.label ?? row.name ?? row.key ?? "", row.value ?? row.val ?? "");
    }
  } else if (typeof attributes === "object") {
    for (const [k, v] of Object.entries(attributes)) push(k, v);
  }
  return out;
}

const run = async () => {
  await client.connect();
  const { rows } = await client.query(
    `select id, code, name_tr, name_en, name_ru, attributes
       from products where active = true order by code`,
  );

  const patches = [];
  const unknownInc = new Map();

  for (const p of rows) {
    const patch = { id: p.id, code: p.code };

    // 1. Noms : uniquement ceux dont name_en ou name_ru contient encore du turc.
    const tr = (p.name_tr ?? "").trim();
    const en = (p.name_en ?? "").trim();
    const ru = (p.name_ru ?? "").trim();
    const known = dict[tr];
    if (known) {
      if (en === tr || en === "") patch.name_en = known[0];
      if (ru === tr || ru === "" || !/[А-Яа-яЁё]/.test(ru)) patch.name_ru = known[1];
    } else if (TURKISH.test(en) || TURKISH.test(ru)) {
      unknownInc.set(`NAME:${tr}`, { en, ru });
    }

    // 2. Valeurs INC turques dans les attributs.
    const vals = incValues(p.attributes);
    const attrs = vals
      .map((raw) => ({ raw, ...splitInc(raw) }))
      .filter((v) => TURKISH.test(v.label))
      .map((v) => {
        const d = dict[v.label];
        if (!d) { unknownInc.set(v.label, null); return null; }
        // On garde le format d'origine de la fiche ("code ( X )") pour l'affichage.
        const pad = /^\d+\s*\(\s/.test(v.raw);
        const wrap = (t) => (v.code ? `${v.code} (${pad ? ` ${t} ` : t})` : t);
        return { raw: v.raw, en: wrap(d[0]), ru: wrap(d[1]), valueEn: wrap(d[0]) };
      })
      .filter(Boolean);
    if (attrs.length) patch.attributesInc = attrs;

    if (patch.name_en || patch.name_ru || patch.attributesInc) patches.push(patch);
  }

  const outPath = path.join(root, "archive", "i18n-patchs.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(patches, null, 1), "utf8");

  const nbNameEn = patches.filter((p) => p.name_en).length;
  const nbNameRu = patches.filter((p) => p.name_ru).length;
  const nbAttr = patches.filter((p) => p.attributesInc).length;
  const totalAttr = patches.reduce((n, p) => n + (p.attributesInc?.length ?? 0), 0);

  console.log(`produits actifs         : ${rows.length}`);
  console.log(`patchs générés          : ${patches.length}`);
  console.log(`  name_en corrigés      : ${nbNameEn}`);
  console.log(`  name_ru corrigés      : ${nbNameRu}`);
  console.log(`  produits avec INC     : ${nbAttr} (${totalAttr} valeurs)`);
  console.log(`entrées dictionnaire    : ${Object.keys(dict).length}`);
  console.log(`inconnues restantes     : ${unknownInc.size}`);
  if (unknownInc.size) {
    const list = [...unknownInc.keys()].slice(0, 60);
    console.log(list.join("\n"));
  }
  console.log(`fichier                 : ${outPath}`);
  await client.end();
};

run().catch(async (e) => {
  console.error(e);
  try { await client.end(); } catch {}
  process.exit(1);
});
