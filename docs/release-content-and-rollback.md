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
- soumettre tout `SET NOT NULL` sur une colonne existante à une revue
  explicite. Une valeur par défaut ne corrige ni les anciennes valeurs
  nulles ni les écritures explicites de `NULL` de la version précédente.

Une suppression ou une réécriture se fait en deux temps : d'abord une version
qui n'écrit plus l'ancienne forme (expand), puis, une fois le retour arrière
devenu inutile, une migration de nettoyage (contract) marquée explicitement :

```sql
-- ROLLBACK-COMPATIBLE-EXCEPTION: colonne retirée après migration des données
DROP TABLE ancienne_table;
```

### Décision avant publication

Exécuter les commandes à la racine du dépôt depuis la révision à tester,
après avoir récupéré les tags et vérifié que le dossier est propre.

1. Lancer `node scripts/preview-main.mjs`. Relever la révision du site sur
   `.com` et la comparer à la révision affichée par son point de santé.
   Si la production ne peut pas être identifiée, suspendre la décision.
2. Lancer `node scripts/check-rollback-compat.mjs --base <révision-déployée> --json`.
   Remplacer le paramètre par la révision relevée. Le code de sortie doit
   être zéro, le rapport lisible, `base` exacte et `errors` vide. Comparer
   `added` au journal. Un résultat vide ne valide rien. Le contrôle de la CI
   peut partir du commit précédant le push et couvrir moins de changements.
3. Relire le SQL et les exceptions. Ce contrôle par motifs repère certaines
   opérations destructrices et les changements de fichiers historiques.
   Il ne démontre ni la compatibilité applicative ni la restauration.
   Répéter la migration et la restauration isolée avant de donner le feu vert.

### Passage des migrations 0137 à 0139

- La migration 0138 arrête le traitement si deux exclusivités acceptées
  s'appliquent à une même zone normalisée. Faire examiner le conflit sans
  supprimer de proposition. Le contrôle suivant ne renvoie aucun nom de zone.

```sql
SELECT count(*) AS zones_en_conflit
FROM (
  SELECT upper(btrim(zone_code))
  FROM distributor_proposals
  WHERE "exclusive" AND state = 'accepted'
  GROUP BY upper(btrim(zone_code))
  HAVING count(*) > 1
) AS conflits;
```

- À partir de 0139, prévoir une reconnexion des comptes dont la session ne
  comporte pas d'identifiant enregistré. Avant le changement, les opérateurs
  Stock doivent synchroniser les mouvements en attente et vérifier les soldes.
- **Ne pas réactiver directement une ancienne application qui ignore la
  révocation des sessions.** Le contrôle du journal refuse aussi une cible
  qui connaît moins de migrations que la base. Une réponse positive du
  point de santé seul ne suffit donc pas. En cas d'incident, conserver la
  base et les écritures, maintenir le site en maintenance, vérifier son
  échéance et préparer sur le schéma courant un correctif ciblé qui conserve
  le journal et les contrôles de session. Tester la déconnexion, le refus
  d'une session révoquée, les rôles et les données avant toute reprise.
  Ne pas supprimer de migration ni remplacer la clé de chiffrement.
  Faire approuver séparément la nouvelle version et son activation.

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

Vérifier la présence de `RAPPROCHEMENT_OK` et un code de sortie zéro.
Un écart produit `RAPPROCHEMENT_ECHEC` et le code 1. Un rapport illisible
ou un argument manquant renvoie 2. Ne pas inclure de secrets dans ce fichier.
Tester la vitrine, le compte client, l'administration, les téléchargements
et le contact en `.com`. Contrôler le routage du courrier en `.com.tr`
séparément. Aucun APK n'est remplacé avant le feu vert de la recette mobile.

## État de vérification

Les tests hors ligne `node --test scripts/rollback-compat.test.mjs` couvrent
le contrôle SQL et les deux commandes avec des données fictives. Le
rapprochement réel reste à effectuer après chaque livraison autorisée.
