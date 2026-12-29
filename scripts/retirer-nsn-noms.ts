/**
 * Retire le NSN recopié en tête du nom des fiches, dans les six langues.
 *
 * Le catalogue contient des fiches dont le nom commence par la référence
 * (« 5945 01 249 4761 JC J2A 003 M6106 19 014 RELAY ») : le titre affiché et
 * indexé commence par des chiffres, alors que le NSN est déjà dans la colonne
 * `nsn`. La référence est retirée du nom — forme espacée (`5945 01 249 4761`)
 * ou collée (`5945012494761`) — et nulle part ailleurs : le NSN reste dans sa
 * colonne, les autres références (P/N, code M…) restent dans le nom.
 *
 * Règles :
 *   - seules les fiches dont `nsn` est renseigné et dont le nom (`name_tr`)
 *     **commence** par ce NSN sont retouchées ; le NSN en fin de nom
 *     (« Pièce mécanique — M/S 290GDT — NSN 2460102001 ») n'est pas touché ;
 *   - le retrait se fait dans les six colonnes `name_*`, chacune avec son
 *     propre texte (les traductions ne portent pas le NSN au même endroit) ;
 *   - un nom qui deviendrait vide ou réduit à une seule référence n'est pas
 *     modifié : la fiche est signalée dans le rapport ;
 *   - garde `xmin` : une fiche modifiée pendant le traitement est laissée
 *     telle quelle.
 *
 *   npx tsx scripts/retirer-nsn-noms.ts --rapport            # ce qui serait fait
 *   npx tsx scripts/retirer-nsn-noms.ts --apply --prefixe    # écrit en base
 *
 * `--prefixe` étend le retrait aux noms qui commencent par une référence sans
 * que la colonne `nsn` soit renseignée (ex. « 11608338 AMPLIFIER
 * DEMODULATOR » → « AMPLIFIER DEMODULATOR »).
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { products } from "../drizzle/schema";
import { and, eq, sql } from "drizzle-orm";

const apply = process.argv.includes("--apply");
/** `--prefixe` : retirer un préfixe de référence en tête du nom, même quand la
 *  colonne `nsn` est vide (les 5 fiches dont le NSN n'a jamais été saisi). */
const prefixe = process.argv.includes("--prefixe");
const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;
const FIELD: Record<string, string> = {
  tr: "nameTr",
  fr: "nameFr",
  en: "nameEn",
  ar: "nameAr",
  ru: "nameRu",
  uk: "nameUk",
};
const NAME_COLUMN: Record<string, string> = {
  tr: "name_tr",
  fr: "name_fr",
  en: "name_en",
  ar: "name_ar",
  ru: "name_ru",
  uk: "name_uk",
};

type Row = {
  id: string;
  revision: string;
  code: string;
  nsn: string | null;
  name_tr: string | null;
  name_fr: string | null;
  name_en: string | null;
  name_ar: string | null;
  name_ru: string | null;
  name_uk: string | null;
};

/** Le NSN tel qu'il est recopié dans un nom : « 5945 01 249 4761 » ou « 5945012494761 ». */
function nsnPatterns(nsn: string): RegExp[] {
  const digits = nsn.replace(/\D/g, "");
  const spaced = nsn.split("-").join(" ");
  return [
    new RegExp(spaced.replace(/ /g, "\\s+"), "g"),
    new RegExp(digits, "g"),
  ];
}

/** Retire un groupe de chiffres en tête (« 11608338 AMPLIFIER » → « AMPLIFIER »). */
export function stripLeadingReference(name: string): string | null {
  const out = name.replace(/^\s*\d[\d\s.-]*\s+/, "").replace(/\s+/g, " ").trim();
  if (!out) return null;
  if (/^(?:P\/N|NSN)?\s*[A-Z0-9][A-Z0-9./ -]*$/i.test(out) && out.replace(/[^A-Za-z]/g, "").length < 3) return null;
  return out;
}

/**
 * Retire le NSN d'un libellé. Retourne le libellé nettoyé, ou `null` si le
 * résultat est vide ou n'est plus qu'une référence : dans ce cas la fiche
 * n'est pas modifiée.
 */
export function stripNsn(name: string, nsn: string | null): string | null {
  if (!nsn) return null;
  let out = name;
  if (nsn) for (const pattern of nsnPatterns(nsn)) out = out.replace(pattern, " ");
  out = out.replace(/\s+/g, " ").replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, "").trim();
  if (!out) return null;
  // Un nom qui n'est plus qu'une référence (P/N, code) n'est pas un nom.
  if (/^(?:P\/N|NSN)?\s*[A-Z0-9][A-Z0-9./ -]*$/i.test(out) && out.replace(/[^A-Za-z]/g, "").length < 3) return null;
  return out;
}

async function main() {
  const result = await db.execute(sql`
    select id, xmin::text as revision, code, nsn, name_tr, name_fr, name_en, name_ar, name_ru, name_uk
    from products
    where active = true and nsn is not null and nsn <> ''
    order by code
  `);
  const rows = ((result.rows ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    revision: String(r.revision),
    code: String(r.code ?? ""),
    nsn: (r.nsn as string) ?? null,
    name_tr: (r.name_tr as string) ?? null,
    name_fr: (r.name_fr as string) ?? null,
    name_en: (r.name_en as string) ?? null,
    name_ar: (r.name_ar as string) ?? null,
    name_ru: (r.name_ru as string) ?? null,
    name_uk: (r.name_uk as string) ?? null,
  })) as Row[];

  // Les clés doivent être les noms de colonnes du schéma Drizzle (nameTr, …).
  const updates: { id: string; revision: string; code: string; values: Record<string, string> }[] = [];
  const skipped: string[] = [];

  for (const row of rows) {
    // On ne touche qu'aux noms qui commencent par le NSN (forme espacée ou collée).
    const head = (row.name_tr ?? "").trim();
    const patterns = row.nsn ? nsnPatterns(row.nsn) : [];
    const starts = patterns.some((p) => new RegExp("^" + p.source.replace(/g$/, "")).test(head));
    const prefixeReference = prefixe && /^\d{4,}(?: +[0-9]+){2,}/.test(head);
    if (!starts && !prefixeReference) continue;

    const values: Record<string, string> = {};
    for (const locale of LOCALES) {
      const column = NAME_COLUMN[locale] as keyof Row;
      const current = ((row[column] ?? "") as string).trim();
      if (!current) continue;
      const cleaned = row.nsn
        ? stripNsn(current, row.nsn)
        : (prefixe ? stripLeadingReference(current) : null);
      if (cleaned === null) { skipped.push(`${row.code} (${locale}) : nom réduit à une référence`); continue; }
      if (cleaned !== current) values[FIELD[locale]] = cleaned;
    }
    if (Object.keys(values).length) updates.push({ id: row.id, revision: row.revision, code: row.code, values });
  }

  console.log("─ Fiches dont le nom commence par le NSN :", updates.length);
  for (const update of updates) {
    const shown = Object.keys(update.values).length;
    console.log(`  ${update.code} : ${shown} colonne(s)`);
  }
  for (const line of skipped) console.log("  ignoré :", line);
  if (!apply) {
    console.log("\nRapport seul : relancer avec --apply pour écrire en base.");
    process.exit(0);
  }

  let written = 0;
  for (const update of updates) {
    const changed = await db.update(products).set(update.values).where(and(
      eq(products.id, update.id),
      sql`xmin::text = ${update.revision}`,
    )).returning({ id: products.id });
    written += changed.length;
  }
  console.log("Fiches modifiées entre-temps, ignorées :", updates.length - written);
  console.log("\nFiches mises à jour :", written);
  process.exit(0);
}

main().catch((e) => {
  console.error("Échec du retrait des NSN. Vérifiez la connexion et relancez le rapport.");
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
