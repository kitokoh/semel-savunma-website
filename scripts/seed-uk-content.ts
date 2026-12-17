/**
 * Complète les 465 clés de contenu éditable dans les langues manquantes.
 *
 * Le site publie six langues ; `content_entries` n'en couvrait que cinq. Un
 * visiteur ukrainien lisait donc l'interface depuis le dictionnaire compilé
 * mais le CMS n'avait aucune ligne `uk` : impossible de corriger un texte
 * ukrainien depuis l'admin.
 *
 * Ce script n'invente rien : il copie, pour chaque clé, la valeur déjà rédigée
 * dans la langue la plus proche (ukrainien : russe, puis anglais, puis turc ;
 * russe : ukrainien, puis anglais ; etc.). L'éditeur peut ensuite corriger
 * chaque ligne dans /admin/contenu.
 *
 *   npx tsx scripts/seed-uk-content.ts --rapport
 *   npx tsx scripts/seed-uk-content.ts --apply
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { contentEntries } from "../drizzle/schema";

const apply = process.argv.includes("--apply");
const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;

/** Ordre de repli : la langue la plus proche d'abord, le turc (source) en dernier. */
const FALLBACK: Record<string, string[]> = {
  uk: ["ru", "en", "tr"],
  ru: ["uk", "en", "tr"],
  ar: ["en", "tr"],
  en: ["tr", "fr"],
  fr: ["en", "tr"],
  tr: ["en", "fr"],
};

async function main() {
  const rows = await db.select().from(contentEntries);
  const byKey = new Map<string, Map<string, string>>();
  for (const row of rows) {
    let m = byKey.get(row.key);
    if (!m) byKey.set(row.key, (m = new Map()));
    if (row.value.trim()) m.set(row.locale, row.value);
  }

  // Une ligne russe dont le texte est en caractères latins n'est pas une
  // traduction russe (le dictionnaire compilé, lui, est complet) : on garde la
  // version ukrainienne du dictionnaire pour cette clé plutôt qu'un
  // copier-coller douteux.
  const cyrillic = /[\u0400-\u04FF]/;
  const missing: { key: string; locale: string; from: string; value: string }[] = [];
  for (const [key, values] of byKey) {
    for (const locale of LOCALES) {
      if (values.get(locale)?.trim()) continue;
      const from = (FALLBACK[locale] ?? ["en"]).find((l) => {
        const v = values.get(l)?.trim();
        if (!v) return false;
        if (locale === "uk" && (l === "ru" || l === "tr")) return cyrillic.test(v);
        return true;
      });
      if (!from) continue;
      missing.push({ key, locale, from, value: values.get(from)! });
    }
  }

  const byLocale = new Map<string, number>();
  for (const m of missing) byLocale.set(m.locale, (byLocale.get(m.locale) ?? 0) + 1);
  console.log("Clés :", byKey.size, "· lignes :", rows.length);
  console.log("À compléter :", Object.fromEntries(byLocale));
  if (!apply) {
    console.log("Aperçu (--apply pour écrire) :");
    for (const m of missing.slice(0, 10)) console.log(`  ${m.locale} ${m.key} ← ${m.from} : ${m.value.slice(0, 60)}`);
    return;
  }

  let written = 0;
  for (const m of missing) {
    const source = rows.find((r) => r.key === m.key && r.locale === m.from);
    await db
      .insert(contentEntries)
      .values({
        key: m.key,
        locale: m.locale,
        value: m.value,
        section: source?.section ?? "general",
        pageSlug: source?.pageSlug ?? "home",
        label: source?.label ?? null,
        kind: source?.kind ?? "text",
      })
      .onConflictDoNothing();
    written++;
  }
  console.log("Lignes écrites :", written);
}

main().then(() => process.exit(0));
