// Traduit les noms de produits encore en turc vers fr / en / ar / ru.
//
//   node --experimental-strip-types scripts/traduire-catalogue.mjs --rapport
//   node --experimental-strip-types scripts/traduire-catalogue.mjs --sql
//
// Sources, dans l'ordre :
//   1. la fiche a déjà son nom russe → on réutilise les paires turc→russe du
//      catalogue comme terminologie (déjà relue) ;
//   2. le nom turc entier figure dans drizzle/data/terminologie-catalogue.ts ;
//   3. mot à mot : les références (NSN, P/N, codes en capitales) sont gardées
//      telles quelles, les mots turcs sont traduits depuis la même table.
//
// Rien n'est inventé : un mot inconnu laisse la fiche de côté, et le rapport
// dit combien de fiches restent turques et pourquoi.
import { readFileSync, writeFileSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const TERMES_PATH = `${ROOT}drizzle/data/terminologie-catalogue.ts`;
const sqlIdx = process.argv.indexOf("--sql");
const SQL_PATH = sqlIdx > 0 && process.argv[sqlIdx + 1] && !process.argv[sqlIdx + 1].startsWith("--")
  ? `${ROOT}${process.argv[sqlIdx + 1]}`
  : `${ROOT}drizzle/migrations/0042_traductions_catalogue_restantes.sql`;
const JOURNAL = `${ROOT}drizzle/migrations/meta/_journal.json`;

const { TERMES, MOTS_OUTILS } = await import(`file://${TERMES_PATH}`);

/** Pli turc : « İ » → « i », « I » → « ı », puis suppression des diacritiques. */
export function plier(mot) {
  return mot
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/'{1,2}/g, "") // guillemets ouverts (« 12 ''NSN »)
    .replace(/\s+/g, " ")
    .trim();
}

/** Mots de tête dont la traduction porte une particule (« Jeu de joints »). */
const TETES = new Set([
  "seti", "kiti", "tertibati", "takimi", "sistemi", "unitesi", "grubu", "duzenegi",
  "parcasi", "elemani", "kablosu", "valfi", "pompasi", "kutusu", "kapagi", "mili",
  "kolu", "yayi", "contasi", "vanasi", "hortumu", "lambasi", "plakasi", "halkasi",
  "govdesi", "montaji", "montaj",
]);

// Un mot défini deux fois garde la dernière définition : les têtes composées
// ajoutées en fin de table écrasent donc volontairement les noms simples.
const plies = new Map();
for (const [k, v] of Object.entries(TERMES)) plies.set(plier(k), v);
const outils = new Map();
for (const [k, v] of Object.entries(MOTS_OUTILS)) outils.set(plier(k), v);
// Un mot de tête ne compte que s'il termine le nom : ailleurs c'est un mot
// ordinaire (« CONTA SETI » = jeu de joints, mais « SET » seul = jeu).
const teteSeule = new Map();
for (const mot of TETES) {
  const tete = outils.get(mot);
  if (tete) teteSeule.set(mot, tete);
}

/** Une référence technique : NSN, P/N, code fabricant — à recopier tel quel. */
function estReference(mot) {
  if (/^[\d.\-/]+$/.test(mot)) return true; // 5945-01-478-2482
  if (!/[\p{L}\p{N}]/u.test(mot)) return true; // « – », « ® », « = » : ponctuation
  // « ''NSN » : guillemets ouverts collés à une référence.
  if (/^[''"]{1,2}\p{L}/u.test(mot)) return true;
  // MMS205, TO-5, PCB — mais pas un mot turc écrit en capitales (ÇUBUĞU) ni un
  // mot de la terminologie (CONTA en capitales est du turc).
  if (/^[A-Z0-9][A-Z0-9.\-/]*$/.test(mot) && !/[ÇĞİÖŞÜ]/.test(mot)) {
    return !plies.has(plier(mot)) && !outils.has(plier(mot));
  }
  return false;
}

/** Retire la glose grecque d'un nom turc (parenthèse ou après un tiret). */
export function sansGlose(nomBrut) {
  return (nomBrut
    .replace(/\s*[(（][^)）]*[\u0370-\u03FF][^)）]*[)）]/gu, "")
    .replace(/\s*[–-]\s*[^–-]*[\u0370-\u03FF][^–-]*$/gu, "")
    .trim()) || nomBrut;
}

/** Traduit un nom turc. `{ inconnus }` si un mot n'est pas couvert. */
export function traduire(nomBrut) {
  const nom = sansGlose(nomBrut);

  const entier = plies.get(plier(nom));
  if (entier) return entier;

  // Sans l'unité collée en fin de nom (« RULMAN .020 ΙΝ » → « RULMAN .020 »).
  const sansUnite = plies.get(plier(nom.replace(/\s+(IN|ΙΝ|INÇ|INC)$/i, "")));
  if (sansUnite) return sansUnite;

  // Guillemets ouverts avant une référence (« 12 ''NSN: … ») : apostrophes
  // simples retirées des deux côtés.
  const sansGuillemets = plies.get(plier(nom.replace(/'{1,2}/g, "")));
  if (sansGuillemets) return sansGuillemets;

  const sortie = { fr: [], en: [], ar: [], ru: [] };
  const inconnus = [];
  const mots = nom.split(/(\s+|[,;:()\[\]/])/); // garde les séparateurs
  for (const mot of mots) {
    if (!mot.trim() || /^[,;:()\[\]/\s]+$/.test(mot)) {
      for (const l of Object.keys(sortie)) sortie[l].push(mot === "," ? "," : mot.trim() ? mot : " ");
      continue;
    }
    if (estReference(mot)) {
      for (const l of Object.keys(sortie)) sortie[l].push(mot);
      continue;
    }
    const cle = plier(mot);
    const t = plies.get(cle) ?? outils.get(cle) ?? teteSeule.get(cle);
    if (!t) {
      inconnus.push(mot);
      continue;
    }
    for (const l of Object.keys(sortie)) sortie[l].push(t[l]);
  }
  if (inconnus.length) return { inconnus };

  const nettoyer = (s) =>
    s
      .replace(/\s+/g, " ")
      .replace(/\s+([,;:)])/g, "$1")
      .replace(/([(])\s+/g, "$1")
      .trim();
  return { fr: nettoyer(sortie.fr.join("")), en: nettoyer(sortie.en.join("")), ar: nettoyer(sortie.ar.join("")), ru: nettoyer(sortie.ru.join("")) };
}

// ── Lecture du catalogue à traduire ─────────────────────────────────────────
// `--entree fichier.json` : [{ code, tr, fr, en, ar, ru }] (export de la base).
const entreeIdx = process.argv.indexOf("--entree");
const fichier = entreeIdx > 0 ? process.argv[entreeIdx + 1] : `${ROOT}.abacusai-bot/scratch/a-traduire.json`;
const lignes = JSON.parse(readFileSync(fichier, "utf8"));

// ── Ordre des mots ─────────────────────────────────────────────────────────
// Le turc empile les compléments devant le nom (« RULMAN SETI » = jeu de
// roulements). Français, anglais et russe inversent les deux derniers termes
// quand le premier qualifie le second ; l'arabe garde l'ordre turc (état
// construit). Seuls les couples connus sont inversés : rien n'est deviné.

const INVERSER = new Set([
  "set", "takim", "kiti", "tertibat", "sistemi", "unitesi", "grubu", "duzenegi",
  "parcasi", "elemani", "kablosu", "valfi", "pompasi", "kutusu", "kapagi", "mili",
  "kolu", "yayi", "contasi", "vanasi", "hortumu", "lambasi", "plakasi", "halkasi",
]);

/**
 * Ordre turc → ordre des langues cibles : le mot turc final (tête du groupe)
 * passe devant (« CONTA SETI » → « Jeu de joints »). La conjonction reste
 * devant le dernier terme.
 */
export function inverserGroupe(texteTr, texteCible) {
  // Parenthèses (« CONTA SETI (ALT) ») : mises de côté, rendues en fin de nom.
  const paren = texteCible.match(/\([^)]*\)/g) ?? [];
  const tr = texteTr.replace(/\([^)]*\)/g, "").trim().split(/\s+/);
  // « de Induit » / « d'Induit » : un seul mot dans les deux cas.
  const cible = texteCible.replace(/\([^)]*\)/g, "").trim().split(/\s+/);
  if (tr.length < 2 || cible.length < 2) return texteCible;
  // « Arbre de entraînement » : le « de » s'élide en « d' ».
  const elider = (s) => s.replace(/\bde ([aeiouéèêh])/gi, "d'$1");
  // Le turc met la tête en dernier. Elle passe devant, avec sa particule
  // (« Jeu de ») si elle en a une : « Joint Jeu de » → « Jeu de Joint ».
  // Seuls les mots de tête connus sont déplacés ; un nom simple (« FREN SEVRO »)
  // garde l'ordre turc, qui reste lisible.
  const dernierTr = plier(tr[tr.length - 1]);
  if (!TETES.has(dernierTr)) return texteCible;
  // « YAKIT POMPASI » est déjà dans la table comme un nom entier (« Pompe à
  // carburant ») : on ne le découpe pas en mots, il garde son ordre.
  if (TERMES[plier(tr.join(" "))]) return texteCible;
  // La particule peut être collée à la tête (« Ensemble de ») ou suivie de son
  // complément (« de Induit ») : on la sort avec son complément.
  const estParticule = (m) => /^(de|of|для)$/i.test(m ?? "");
  // « à » et « de » font partie du nom turc traduit (« Pompe à carburant ») :
  // ce n'est pas la tête, le nom garde son ordre.
  if (/^(à|au|aux|de|du|des)$/i.test(cible[cible.length - 1] ?? "") && /^(à|au|aux)$/i.test(cible[cible.length - 1] ?? "")) return texteCible;
  const particule = estParticule(cible[cible.length - 1]) ? (cible.pop() ?? "") : "";
  const tete = cible.pop() ?? "";
  // La conjonction turque (« VE ») sépare deux termes : côté cible elle reste
  // entre la tête et le reste — « Ensemble de Induit et Frein ».
  const iConj = cible.findIndex((m) => /^(et|and|и)$/i.test(m));
  const conjonction = iConj >= 0 ? (cible.splice(iConj, 1)[0] ?? "") : "";
  // La conjonction ne se colle jamais à la particule (« Ensemble d'et » est
  // fautif) : elle suit le premier terme du complément.
  const apres = particule ? Math.min(3, 2 + cible.length) : 1;
  const mots = [tete, particule, ...cible];
  if (conjonction) mots.splice(apres, 0, conjonction);
  const texte = elider(mots.filter(Boolean).join(" "));
  return [texte, ...paren].join(" ").trim();
}

/**
 * Réordonne un nom turc vers l'ordre des langues cibles.
 * 1. chaque groupe (séparé par une virgule, hors parenthèses) est inversé si
 *    son dernier mot turc est un nom de tête (« CONTA SETI » → « Jeu de joints ») ;
 * 2. les groupes d'un même nom sont pris de droite à gauche, comme en turc.
 */
export function ordonnerNom(nomTr, cible, langue) {
  const groupesTr = nomTr.split(/,\s*/).map((g) => g.trim());
  const groupesCible = cible.split(/,\s*/).map((g) => g.trim());
  if (groupesTr.length !== groupesCible.length) return cible;
  // Tête d'un groupe = premier mot de sa traduction (« Jeu de Joint » → Jeu).
  const teteDe = (groupe) => groupe.trim().split(/\s+/)[0] ?? "";
  // « Montage de » attend « Montage de … » ; « Jeu » attend « Jeu de … ».
  const particule = (m) => /\s(de|of|для)$/i.test(m ?? "");
  // Tête turque attendue pour ce groupe : le dernier mot du groupe turc, ou sa
  // traduction (« seti » → « Jeu de »), sans la particule.
  const teteTurque = (i) => {
    const tr = groupesTr[i] ?? "";
    const dernier = plier(tr.replace(/\([^)]*\)/g, "").trim().split(/\s+/).pop() ?? "");
    // La tête porte sa particule (« Montage de ») : on la garde pour comparer.
    const t = plies.get(dernier) ?? outils.get(dernier) ?? teteSeule.get(dernier);
    return t ? t[langue] : "";
  };
  const sortie = groupesCible.map((groupe, i) => {
    const tr = groupesTr[i] ?? "";
    const dernierTr = plier(tr.replace(/\([^)]*\)/g, "").trim().split(/\s+/).pop() ?? "");
    // Déjà dans le bon ordre (« Jeu de Joint ») : on n'y touche pas. On ne
    // réordonne que si la tête attendue porte une particule (« Montage de ») et
    // que la traduction ne l'a pas encore (« Montage Circuit Carte »), ou si la
    // conjonction turque n'est pas à sa place (« Frein et Ensemble d'Induit »).
    const tete = teteTurque(i);
    const teteComposeeIci = TETES.has(dernierTr);
    if (!teteComposeeIci) return groupe;
    const memeMot = tete && teteDe(groupe).toLowerCase() === tete.replace(/\s+(de|of|для)$/i, "").toLowerCase();
    const memeParticule = /^(de|of|для)$/i.test(groupe.trim().split(/\s+/)[1] ?? "");
    const conjonctionAvant = /(^|\s)(et|and|и)(\s|$)/i.test(groupe.trim()) && !/^(et|and|и)(\s|$)/i.test(groupe.trim());
    // « Induit et Frein Ensemble de » : la tête est en fin, c'est l'ordre turc
    // d'une entrée brute — on la réordonne. Seul un nom dont la tête ouvre et
    // dont la particule suit déjà est laissé tel quel.
    if (memeMot && (!particule(tete) || memeParticule) && !conjonctionAvant) return groupe;
    // Conjonction déjà déplacée (« Frein et Ensemble d'Induit ») : la tête est
    // devant et sa particule est restée à sa place turque. On remet la tête et sa
    // particule en fin de groupe pour repartir de l'ordre turc, sinon le nom
    // ressort inversé une deuxième fois.
    let entree = groupe;
    if (conjonctionAvant) {
      const mots = groupe.trim().split(/\s+/);
      const cibleTete = tete.replace(/\s+(de|of|для)$/i, "").toLowerCase();
      const estPart = (m) => /^(de|of|для|d['’])/i.test(m);
      const iTete = mots.findIndex((m) => m.toLowerCase() === cibleTete);
      if (iTete >= 0) {
        const suiv = mots[iTete + 1] ?? "";
        // « Ensemble d'Induit » : la particule élidée est écrite « de Induit »
        // pour que l'inversion la reconnaisse, puis l'élision est refaite à la fin.
        const part = /^d['’]./i.test(suiv) ? `de ${suiv.slice(2)}` : estPart(suiv) ? suiv : "";
        if (part) mots.splice(iTete + 1, 1);
        const motTete = mots.splice(iTete, 1)[0];
        entree = [...mots, motTete, part].filter(Boolean).join(" ");
      }
    }
    return teteComposeeIci || INVERSER.has(dernierTr) ? inverserGroupe(tr, entree) : groupe;
  });
  // Une seule tête par nom : pas de permutation entre groupes si un groupe
  // n'a pas été inversé (le nom est alors une énumération : « A, B, C »).
  // « Jeu de joint » → « Jeu de joints » : après « jeu de », « kit de »,
  // « ensemble de », « série de », « lot de », seul le nom de tête du complément
  // se met au pluriel (« Jeu de roulements à billes », « Ensemble de vannes »).
  // Sont laissés tels quels les mots déjà au pluriel, les collectifs
  // (« équipement », « matériel »…), les références et les mots étrangers.
  const SINGULIERS = /^(Joint|Roulement|Bague|Vanne|Vérin|Pièce|Vis|Écrou|Rondelle|Circlip|Cale|Ressort|Piston|Filtre|Pompe|Câble|Flexible|Tube|Tuyau|Boulon|Goupille|Cosse|Clavette|Bride|Palier|Arbre|Roue|Pignon|Engrenage|Courroie|Chaîne|Aimant|Contact|Fusible|Relais|Bouton|Levier|Poignée|Couvercle|Capot|Support|Bras|Tige|Manchon|Douille|Raccord|Bouchon|Cage|Segment|Disque|Tambour|Mâchoire|Plaquette|Sabot|Amortisseur|Récepteur|Émetteur|Capteur|Sonde|Voyant|Lampe|Faisceau|Connecteur|Broche|Prise|Douille|Boîtier|Carter|Collecteur|Radiateur|Ventilateur|Durite|Collier|Sangle|Crochet|Anneau|Chaînon|Poulie|Volant|Manivelle|Chape|Rotule|Silentbloc|Soufflet|Bourrelet|Membrane|Ressort|Rivet|Agrafe|Cavalier|Entretoise|Bride|Bague|Butée|Poussoir|Came|Rocker|Injecteur|Bougie|Bobine|Alternateur|Démarreur|Régulateur|Thermostat|Compresseur|Échangeur|Réservoir|Tuyauterie|Canalisation|Raccord|Embout|Buse|Gicleur|Ajutage|Clapet|Soupape|Robinet|Purgeur|Vase|Siphon|Crépine|Tamiseur|Grille|Tamis|Filtre|Cartouche|Élément|Module|Bloc|Coffret|Tableau|Armoire|Coffre|Bâti|Châssis|Berceau|Traverse|Entretoise|Platine|Équerre|Console|Pied|Patte|Bride|Maneton|Manille|Croc|Piton|Émerillon|Tendeur|Ridoir|Moufle|Palant|Cabestan|Treuil|Treuil|Enrouleur|Dérouleur|Galet|Rouleau|Tambour|Cylindre|Vérin|Pompe|Moteur|Groupe|Unité|Ensemble|Système|Mécanisme|Dispositif|Appareil|Instrument|Outil|Accessoire)$/;
  const pluriel = (mot) => (/[sxz]$/i.test(mot) ? mot : SINGULIERS.test(mot) ? `${mot}s` : mot);
  return sortie
    .join(", ")
    .replace(/(^|[,\s])(Jeu|Kit|Ensemble|Série|Lot|Assortiment|Paire) (de |d')(\p{Lu}[\p{L}-]*)/gu,
      (m, avant, tete, de, mot) => `${avant}${tete} ${de}${pluriel(mot)}`)
    .replace(/(^|[,\s])(Ensemble|Série|Lot) d'(\p{Lu}[\p{L}-]*)/gu,
      (m, avant, tete, mot) => `${avant}${tete} d'${pluriel(mot)}`);
}

const traduites = [];
const restantes = [];
for (const fiche of lignes) {
  const r = traduire(fiche.tr);
  if (r.inconnus) {
    restantes.push({ ...fiche, inconnus: r.inconnus });
    continue;
  }
  // Une traduction de bloc complet est déjà dans l'ordre de la langue.
  const entier = Boolean(plies.get(plier(sansGlose(fiche.tr))));
  const ordonne = entier
    ? { fr: r.fr, en: r.en, ru: r.ru }
    : { fr: ordonnerNom(fiche.tr, r.fr, "fr"), en: ordonnerNom(fiche.tr, r.en, "en"), ru: ordonnerNom(fiche.tr, r.ru, "ru") };
  traduites.push({ code: fiche.code, tr: fiche.tr, ar: r.ar, ...ordonne });
}

const totalMots = restantes.flatMap((r) => r.inconnus);
const frequence = new Map();
for (const m of totalMots) frequence.set(m, (frequence.get(m) ?? 0) + 1);

if (process.argv.includes("--rapport")) {
  console.log(`fiches à traduire : ${lignes.length}`);
  console.log(`traduites        : ${traduites.length}`);
  console.log(`restantes        : ${restantes.length}`);
  console.log(`mots inconnus    : ${frequence.size} distincts`);
  console.log(
    "\n" +
      [...frequence.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40)
        .map(([m, c]) => `${m}:${c}`)
        .join(" "),
  );
  writeFileSync(`${ROOT}.abacusai-bot/scratch/restantes.json`, JSON.stringify(restantes, null, 1));
  writeFileSync(`${ROOT}.abacusai-bot/scratch/traduites.json`, JSON.stringify(traduites, null, 1));
  process.exit(0);
}

if (process.argv.includes("--ordre")) {
  // Réordonne les traductions déjà en base (tête turque en dernier) sans les
  // retraduire : noms turcs, traductions par langue, codes.
  const quote = (v) => `'${String(v).replace(/'/g, "''")}'`;
  const valeurs = lignes.map((l) => {
    // Seules les langues déjà en majuscules ou déjà traduites sont réordonnées ;
    // l'anglais déjà propre est laissé tel quel.
    // L'entrée peut être une traduction brute (turc) : on l'ordonne ; une entrée
    // déjà réordonnée n'est pas retouchée deux fois (ordonnerNom est idempotent).
    // Un nom déjà traduit comme un tout dans la table (« Pompe à carburant »)
    // n'est pas redécoupé : son ordre est déjà le bon.
    const nomEntier = TERMES[plier(l.tr.trim())];
    let fr = nomEntier ? nomEntier.fr : ordonnerNom(l.tr, l.fr, "fr");
    // Une particule ne reste jamais seule devant une virgule, ni en tête de nom.
    fr = fr
      .replace(/\s+(de|d['’]|of|для)\s*,/gi, ",")
      .replace(/^(de|d['’]|of|для)\s+/i, "")
      // « d'Arme Système » : la particule élidée se recolle au mot qui la suit
      // dans l'ordre turc, pas à la tête.
      .replace(/\b(d['’])(\p{Lu}\p{Ll}+)\s+(\p{Lu}\p{L}*)/gu, "$3 $1$2");
    return { tr: l.tr, fr, en: l.en, ru: l.ru };
  });
  const chemin = process.argv[process.argv.indexOf("--ordre") + 1];
  // Seules les langues fournies sont écrites : une entrée sans nom anglais ne
  // vide pas la colonne anglaise.
  const langues = ["fr", "en", "ru"].filter((l) => valeurs.every((v) => v[l]));
  const tuples = valeurs.map(
    (v) => `  (${quote(v.tr)}, ${langues.map((l) => quote(v[l])).join(", ")})`,
  );
  const sets = langues.map((l) => `"name_${l}" = v.${l}`).join(", ");
  const condition = langues.map((l) => `p."name_${l}" <> v.${l}`).join(" OR ");
  const sql = `-- Traductions du catalogue : ordre des mots et pluriel français.
--
-- Corrige les traductions déjà en base (« de Vanne Corps Ensemble » →
-- « Ensemble de Vanne Corps », « Jeu de Joint » → « Jeu de Joints »). Une
-- colonne n'est changée que si elle contient autre chose que la nouvelle
-- valeur : une saisie Admin n'est jamais écrasée.
-- Fichier généré par scripts/traduire-catalogue.mjs.

UPDATE "products" AS p
   SET ${sets}, "updated_at" = now()
  FROM (VALUES
${tuples.join(",\n")}
  ) AS v(tr${langues.map((l) => `, ${l}`).join("")})
 WHERE BTRIM(p."name_tr") = v.tr
   AND (${condition})
`;
  writeFileSync(`${ROOT}${chemin}`, sql);
  console.log(`${valeurs.length} fiches réordonnées → ${ROOT}${chemin}`);
  process.exit(0);
}

if (process.argv.includes("--sql")) {
  const quote = (v) => `'${String(v).replace(/'/g, "''")}'`;
  const values = traduites.map(
    (t) => `  (${quote(t.tr)}, ${quote(t.fr)}, ${quote(t.en)}, ${quote(t.ar)}, ${quote(t.ru)})`,
  );
  const sql = `-- Traductions du catalogue : noms encore en turc (français, anglais, arabe, russe).
--
-- Ne remplit que les colonnes vides : une traduction saisie depuis
-- Admin → Catalogue n'est jamais écrasée, et la migration peut être rejouée.
-- Fichier généré par scripts/traduire-catalogue.mjs : modifier
-- drizzle/data/terminologie-catalogue.ts, pas ce fichier.

UPDATE "products" AS p
   SET "name_fr" = CASE WHEN p."name_fr" IS NULL OR BTRIM(p."name_fr") = BTRIM(p."name_tr") THEN v.fr ELSE p."name_fr" END,
       "name_en" = CASE WHEN p."name_en" IS NULL OR BTRIM(p."name_en") = BTRIM(p."name_tr") THEN v.en ELSE p."name_en" END,
       "name_ar" = CASE WHEN p."name_ar" IS NULL OR p."name_ar" = p."name_tr" THEN v.ar ELSE p."name_ar" END,
       "name_ru" = CASE WHEN p."name_ru" IS NULL OR BTRIM(p."name_ru") = BTRIM(p."name_tr") THEN v.ru ELSE p."name_ru" END,
       "updated_at" = now()
  FROM (VALUES
${values.join(",\n")}
  ) AS v(tr, fr, en, ar, ru)
 WHERE BTRIM(p."name_tr") = v.tr
   AND (p."name_fr" IS NULL OR BTRIM(p."name_fr") = BTRIM(p."name_tr")
     OR p."name_en" IS NULL OR BTRIM(p."name_en") = BTRIM(p."name_tr")
     OR p."name_ar" IS NULL OR p."name_ar" = p."name_tr"
     OR p."name_ru" IS NULL OR BTRIM(p."name_ru") = BTRIM(p."name_tr"));
`;
  writeFileSync(SQL_PATH, sql);

  if (process.argv.includes("--sans-journal")) {
    console.log(`${traduites.length} fiches → ${SQL_PATH}`);
    process.exit(0);
  }
  const journal = JSON.parse(readFileSync(JOURNAL, "utf8"));
  if (!journal.entries.some((e) => e.tag === "0042_traductions_catalogue_restantes")) {
    const last = journal.entries[journal.entries.length - 1];
    journal.entries.push({
      idx: last.idx + 1,
      version: "7",
      when: Date.now(),
      tag: "0042_traductions_catalogue_restantes",
      breakpoints: true,
    });
    writeFileSync(JOURNAL, JSON.stringify(journal, null, 2) + "\n");
  }
  console.log(`${traduites.length} fiches → ${SQL_PATH}`);
  process.exit(0);
}

console.log("usage : --rapport | --sql [--entree fichier.json]");
