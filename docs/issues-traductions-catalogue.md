# Issue — traductions du catalogue (EN / RU)

## État au 9 décembre 2026

| Mesure | Valeur |
| --- | --- |
| Fiches du catalogue | 3 561 |
| Noms turcs distincts sans traduction | 2 331 |
| Noms traduits (TSV) | 2 339 (2 318 distinct) |
| Fiches avec nom anglais et russe | 702 / 3 561 (12 avant ce travail) |
| Descriptions techniques (`spec_*`) | 12 / 3 561, dans les cinq langues |

Le catalogue importé du site d'origine n'a que `name_tr`, `name_fr` et
`name_ar`. Les colonnes `name_en`, `name_ru`, `spec_en` et `spec_ru` existent
depuis la migration 0006, mais seules 12 fiches les utilisent.

## Ce qui est déjà fait

1. **Admin → Catalogue** : onglets par langue (TR, FR, EN, AR, RU) pour le nom
   et la description, pastille verte quand la langue est remplie.
2. **Filtre « Traduction manquante · XX »** et compteur de couverture par
   langue en haut de l'écran. Liste paginée côté serveur
   (`products.adminPaged` avec `missing`, `products.translationStats`).
3. **Correction** : `specEn` et `specRu` étaient retirés par la validation Zod
   (`productInput`), donc jamais enregistrés depuis l'admin. Corrigé.
4. **Table de travail** `drizzle/data/product-translations.tsv` (415 lignes) et
   générateur `scripts/build-product-translations.mjs`.

## Format du TSV

```
name_tr@@@name_en@@@name_ru
```

- `=` dans une colonne recopie le turc (nom déjà en anglais, référence NSN/P/N).
- Une ligne couvre toutes les fiches qui portent ce `name_tr`
  (690 fiches pour 415 noms).

## Procédure pour continuer

1. Ajouter les lignes manquantes au TSV
   (`docker exec messavunma-db psql -U messavunna -d messavunna -At -c
   "select distinct name_tr from products where coalesce(btrim(name_en),'')='' order by 1"`).
2. `node scripts/build-product-translations.mjs` régénère
   `drizzle/migrations/0028_traductions_catalogue.sql`.
3. Ajouter `0028_traductions_catalogue` au journal Drizzle — **seulement quand
   le TSV est complet** : une migration déjà appliquée ne se rejoue pas, donc
   l'enregistrer trop tôt fige une traduction partielle.
4. `pnpm run db:migrate`, puis vérifier `/api/health`
   (`expected` = `applied`).

## Reste à faire

- [x] Traduire les 1 916 noms turcs restants (EN + RU) — terminé (offset 1924/1924).
- [ ] Relire les 415 noms déjà traduits (termes techniques, abréviations).
- [ ] Descriptions techniques : la source n'en contient que 12. Décider si on
      les rédige (contenu à valider par la société) ou si on laisse vide.
- [ ] Enregistrer 0028 au journal et appliquer sur la base de production.

## État admin au 28 décembre 2026

- La couverture affiche désormais les noms **et** les descriptions par langue
  (`products.translationStats`, champ `descriptions`).
- Le filtre « Traduction manquante » choisit le champ vérifié : désignation ou
  description (`products.adminPaged`, `missingField`).
- Chaque pastille de langue dans la liste ouvre directement l’onglet de la
  fiche ; deux points indiquent si le nom et la description sont remplis.
- La barre de filtres est compacte : recherche, actif/inactif et pagination
  restent visibles ; image, langue, champ, catégorie et taille de page sont
  repliés derrière « Filtres ».
- Aucune traduction automatique n’est publiée : l’admin saisit et vérifie la
  valeur langue par langue.
