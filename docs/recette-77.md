# Restauration isolée d’une sauvegarde SEMEL (#77)

## Reproduire le contrôle

Depuis un environnement Linux jetable avec PostgreSQL 17 et OpenSSL, lancer le scénario de `.github/workflows/restore-proof.yml`. Il monte les scripts dans `/scripts` et exécute `restore-proof-fixture.sh` sous un utilisateur sans privilèges. Les deux archives chiffrées, la clé et les données sont générées pour le test. Les messages restent dans la base.

Le script `restore-proof-offserver.sh` vérifie les empreintes, déchiffre les archives, restaure les tables et les médias puis relit les enregistrements. Il utilise le champ réel `completed_at` pour compter les tâches de devis inachevées. Une tâche terminée ne démontre pas la livraison d’un courriel.

## Contrôle exécuté sur PostgreSQL 17 isolé

Le scénario local a restauré une entrée de migration, un média de trois octets, une photo privée d’expédition et deux tâches de devis, dont une en attente. Il a terminé par `PREUVE_RESTAURATION_OK`.

Les tests `node --test scripts/restore-proof.test.mjs` utilisent des commandes PostgreSQL simulées pour reproduire les échecs d’archive, d’empreinte, de clé et de données. Voir aussi `python3 -B scripts/test_backup_freshness.py` pour les alertes de fraîcheur.

## Limite

L’exercice avec les archives synthétiques ne valide ni la récupération d’une sauvegarde réelle depuis B2, ni la restauration des boîtes de courrier. Suivre la procédure privée de [sauvegarde](production-backups.md) pour cet exercice.
