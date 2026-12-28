# Contenu de la prochaine version, retour arrière et rapprochement

## Contenu de la prochaine version

Avant de créer un tag, comparer le contenu exact du tag issu de `main` à la
révision déployée (`node scripts/preview-main.mjs`), vérifier la réussite des
tests, le maintien des correctifs ciblés et l'état de la paire Android. Un
numéro de version supérieur ne suffit pas : le tag doit pointer vers un commit
présent sur `main` et différent de la révision déployée (voir #80).

## Règle expand/contract pour un retour arrière compatible

Une version publiée doit pouvoir revenir à la version précédente sans perte de
données. Les migrations ajoutées depuis le tag précédent doivent donc être
**additives** :

- ajouter tables, colonnes, index et contraintes avec des valeurs par défaut ;
- ne pas supprimer ni renommer une table, une colonne ou un type ;
- ne pas changer le type d'une colonne existante ;
- ne pas exécuter `UPDATE ... SET`, `DELETE FROM`, `TRUNCATE` ni
  `ON CONFLICT ... DO UPDATE` sur des données existantes ;
- ne pas poser `SET NOT NULL` sans valeur par défaut.

Une suppression ou une réécriture se fait en deux temps : d'abord une version
qui n'écrit plus l'ancienne forme (expand), puis, une fois le retour arrière
devenu inutile, une migration de nettoyage (contract) marquée explicitement :

```sql
-- ROLLBACK-COMPATIBLE-EXCEPTION: colonne retirée après migration des données
DROP TABLE ancienne_table;
```

Le contrôle est exécuté par `node scripts/check-rollback-compat.mjs` (option
`--base <tag>` pour choisir la version de référence, `--json` pour un rapport
structuré). Il s'appuie sur `scripts/migration-order.mjs` et refuse aussi toute
migration historique modifiée, supprimée ou renommée. Il est branché dans la CI
à côté du contrôle d'ordre des migrations.

## Rapprochement après publication

Après une publication autorisée, rapprocher version, révision et migrations :

```bash
node scripts/reconcile-release.mjs --file rapport.json
```

Le fichier JSON contient la révision et le tag déployés (avec le nombre de
migrations appliquées et attendues), le tag et la révision publiés, et la
décision de release enregistrée (`production_release_decisions`). Le script
imprime `PASS`/`FAIL` par contrôle et `RAPPROCHEMENT_OK` ou
`RAPPROCHEMENT_ECHEC`, et sort en erreur au premier écart.

Ensuite, tester manuellement la vitrine, le compte client, l'administration,
les téléchargements et le contact en `.com.tr`. Aucun APK n'est remplacé avant
le feu vert de la recette mobile.

## État de vérification

Les tests hors ligne `node --test scripts/rollback-compat.test.mjs` couvrent
les règles ci-dessus et le rapprochement. **Aucun de ces contrôles n'a encore
été exécuté sur le VDS ni sur GitHub Actions**, et le rapprochement réel après
publication reste à faire lors de la prochaine livraison autorisée.
