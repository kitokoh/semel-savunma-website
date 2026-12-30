# Note d'intégration — renumérotation de la migration distributeur (#165, lot P)

Destinataire : responsable intégration.
Branche : `qa/165-partner-territories` (commit `a907af25`).
Objet : collision de numéro entre la migration du lot P et deux migrations
déjà présentes sur `origin/main`. **Aucune renumérotation n'a été faite dans le
lot** ; le lot est prêt à être renuméroté sans autre changement de code.

## 1. Constat

| Où | Fichier | `idx` | `when` |
| --- | --- | --- | --- |
| `origin/main` | `0134_product_price_min_qty.sql` | 137 | 1815401050000 |
| `origin/main` | `0135_label_custom_size.sql` | 138 | 1815401060000 |
| lot P (`a907af25`) | `0134_distributor_program.sql` | 137 | 1815401050000 |

La branche est partie de `4188d1af` (merge PR #251), où `origin/main` s'arrêtait
à `0133_communication_supports` (`idx` 136). Depuis, `origin/main` a avancé
jusqu'à `fa50870a` et a consommé **0134 et 0135**. Le lot P réutilise donc à la
fois le numéro de fichier **0134** et l'`idx` **137**, avec exactement le même
`when` que `0134_product_price_min_qty`.

Trois conflits en découlent :

1. **Nom de fichier** : deux fichiers `0134_*` dans `drizzle/migrations/`.
2. **Index du journal** : deux entrées `idx: 137`.
3. **Horodatage** : même `when`, alors que `checkMigrationOrder`
   (`scripts/migration-order.mjs`) exige un `when` strictement croissant après
   la migration d'ancrage — et que le migrateur Drizzle n'applique une migration
   que si `created_at < folderMillis` (donc un `when` déjà vu est **sauté**).

## 2. Numéro cible

Renuméroter le lot P en **`0136_distributor_program`**, `idx` **139**,
`when` **1815401070000** (soit `+ 10 000` après `0135`, même pas que
l'historique récent).

Cette cible suppose la fusion (ou le rebase) sur `origin/main` : sur la branche
seule, `idx` doit rester **137** (consécutif à 136) et `when` reste unique.
Autrement dit : le `when` 1815401070000 est bon dans les deux cas, seul l'`idx`
dépend de la présence effective de 0134/0135 dans l'arbre au moment de la
fusion. Ne renuméroter qu'**une fois** 0134 et 0135 présentes.

Vérification après renumérotation — à faire **après** fusion ou rebase sur
`origin/main` : `entries.length` = 139, `max idx` = 139, aucun doublon
d'`idx`, `checkMigrationOrder(entries)` renvoie `[]`.

> Simulation faite sur la branche seule (sans les deux migrations de `main`) :
> `checkMigrationOrder` renvoie `["0136_distributor_program : index non
> consécutif."]`, ce qui est **attendu** — l'index 138 n'existe pas encore ici
> (c'est `0135_label_custom_size` sur `main`). Sur la branche seule, l'index
> doit rester consécutif à 136 (`idx` 137) ; c'est la fusion qui impose 139.

## 3. Changements exacts (3 emplacements, aucun autre)

1. `drizzle/migrations/0134_distributor_program.sql`
   → `drizzle/migrations/0136_distributor_program.sql` (renommage, contenu
   **inchangé**, `git mv` pour conserver l'historique).
2. `drizzle/migrations/meta/_journal.json`, dernière entrée :

   ```json
   {
     "idx": 139,
     "version": "7",
     "when": 1815401070000,
     "tag": "0136_distributor_program",
     "breakpoints": true
   }
   ```

3. `docs/recette-165.md` : mettre à jour les trois mentions du tag
   (tableau §2 et §6) — seule autre référence du dépôt au tag, vérifiée par
   recherche sur `0134_`, `0135_` et `distributor_program`.

Aucun code applicatif ne référence le tag : le service importe les tables
depuis `drizzle/schema.ts`, pas la migration.

## 4. Faux positif à ne pas corriger

`drizzle/migrations/0135_label_custom_size.sql` contient
`-->> statement-breakpoint` (double chevron) dans son en-tête. Le marqueur
reconnu par Drizzle est `--> statement-breakpoint` : le texte de tête reste donc
dans le premier `ALTER TABLE`, où il est un commentaire SQL valide. C'est
inoffensif — **ne pas** « corriger » le fichier d'un autre lot.

## 5. Piège d'exploitation : la table `drizzle.__drizzle_migrations`

Le suivi ne se fait pas par tag mais par `created_at` (bigint) :

- une base déjà à jour a `max(created_at) = 1815401060000` (0135) ;
- avec `when = 1815401050000`, le migrateur lit
  `lastDbMigration.created_at < folderMillis` → **faux** → la migration du lot P
  est **sautée silencieusement** et les tables du programme distributeur
  n'existent pas ;
- avec `when = 1815401070000`, la condition est vraie et la migration s'applique.

Vérification attendue après déploiement :

```sql
select tag, when from drizzle/migrations/meta/_journal.json ; -- 0136 en dernier
select max(created_at) from drizzle.__drizzle_migrations ;   -- 1815401070000
select to_regclass('public.distributor_proposals');          -- non null
```

## 6. Après renumérotation — commandes de contrôle

```bash
node -e "import('./scripts/migration-order.mjs').then(m=>{const j=require('./drizzle/migrations/meta/_journal.json');console.log(m.checkMigrationOrder(j.entries))})"
node node_modules/vitest/vitest.mjs run shared/distributor-program.test.ts server/distributor-program.test.ts
```

Attendu : `[]` pour l'ordre, puis **2 fichiers / 25 tests passés** (la recette
applique tout le journal sur une base PostgreSQL 17 jetable, elle valide donc
aussi la nouvelle numérotation).

## 7. Ce que la renumérotation ne doit pas casser

- L'index unique partiel `distributor_proposals_zone_exclusive_uq`
  (`zone_code WHERE exclusive AND state = 'accepted'`) : c'est la seule
  garantie base de l'exclusivité de zone. Il est créé par la migration et
  référencé par le service via `isUniqueViolation(...)`.
- Les contraintes d'état (`state IN ('proposed','accepted','declined','expired','revoked')`)
  et de durée (`duration_days BETWEEN 1 AND 3650`).
- Le caractère strictement additif : `CREATE TABLE IF NOT EXISTS`,
  `CREATE INDEX IF NOT EXISTS`, un seul `INSERT ... ON CONFLICT DO NOTHING`
  sur `distributor_program_settings` (id 1).

## 8. Empreinte de référence (contrôle d'intégrité du contenu)

- `0136_distributor_program.sql` après renommage (commit de fusion `d33facfa`) :
  **3 893 octets**, fins de ligne LF, sha256
  `c45739e644681f39860462ee8788b8a1b63545d1bf2f96204ba2625f4784a8bf` —
  identique à l'octet près à `0134_distributor_program.sql` de `a907af25`.
- Toute différence signalerait une édition involontaire.

## 9. État du lot — renumérotation effectuée

- Fusion de `origin/main` dans `qa/165-partner-territories` : commit `d33facfa`
  (seul conflit : `drizzle/migrations/meta/_journal.json`, résolu en gardant
  0134 et 0135 de `main` puis 0136 du lot P).
- Renommage effectué : `drizzle/migrations/0136_distributor_program.sql`.
- Journal : `idx` 139, `when` 1815401070000, `tag` `0136_distributor_program` ;
  `checkMigrationOrder` renvoie `[]`, aucun `idx` en double.
- Recette rejouée après fusion : `shared/distributor-program.test.ts`
  24 passés, `server/distributor-program.test.ts` 1 passé.
- Commits locaux : `a907af25` (lot P), `653ba3ac` (présente note),
  `d33facfa` (fusion + renumérotation). Aucun push.
- Aucune donnée de production lue ni modifiée.
