# Restauration isolée d’une sauvegarde SEMEL (#77)

## Reproduire le contrôle

Depuis un environnement Linux jetable avec PostgreSQL 17 et OpenSSL, lancer le scénario de `.github/workflows/restore-proof.yml`. Il monte les scripts dans `/scripts` et exécute `restore-proof-fixture.sh` sous un utilisateur sans privilèges. Les deux archives chiffrées, la clé et les données sont générées pour le test. Les messages restent dans la base.

Le script `restore-proof-offserver.sh` vérifie les empreintes, déchiffre les archives, restaure les tables et les médias puis relit les enregistrements. Il utilise le champ réel `completed_at` pour compter les tâches de devis inachevées. Une tâche terminée ne démontre pas la livraison d’un courriel.

## Contrôle exécuté sur PostgreSQL 17 isolé

Le scénario local a restauré une entrée de migration, un média de trois octets, une photo privée d’expédition et deux tâches de devis, dont une en attente. Il a terminé par `PREUVE_RESTAURATION_OK`.

Les tests `node --test scripts/restore-proof.test.mjs` utilisent des commandes PostgreSQL simulées pour reproduire les échecs d’archive, d’empreinte, de clé et de données. Voir aussi `python3 -B scripts/test_backup_freshness.py` pour les alertes de fraîcheur.

## Courrier et historique des envois

Le workflow `recovery-check.yml` lance aussi `scripts/exercise-mail-recovery.py`
dans un conteneur hors réseau, sous un compte sans privilèges. Il fabrique deux
boîtes fictives, une pièce reçue, une pièce envoyée et un contact. Les deux
boîtes contiennent un fichier du même nom. L'exercice conserve la base SQLite
ouverte avec des modifications validées dans le journal WAL. La copie passe par
l'API de sauvegarde SQLite pour intégrer ces écritures.

Le contrôle crée un dépôt Restic local éphémère, vérifie le rejet d'un mauvais
mot de passe et restaure le numéro exact de l'unique instantané avec
`--verify`. Il compare le manifeste d'origine, contrôle l'intégrité SQL et les
liens entre les tables, puis relit les deux boîtes avec le lecteur de
l'application. Il vérifie aussi le refus d'une destination existante et d'un
message altéré. Le succès exige la sortie zéro et `MAIL_RECOVERY_FIXTURE_OK`.

Pour le reproduire après construction de l'image locale `recovery-test` décrite
dans le workflow, exécuter depuis la racine du dépôt

```bash
docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges \
  --tmpfs /tmp:rw,nosuid,nodev,noexec,size=160m,mode=1777 \
  --entrypoint python3 -v "$PWD/scripts:/fixture/scripts:ro" recovery-test \
  -B /fixture/scripts/exercise-mail-recovery.py
```

## Limites et reprise réelle

L'essai ne lit aucune boîte réelle. Les deux dépôts Restic de la sauvegarde
quotidienne PostgreSQL et médias ne contiennent pas le courrier. Le test ne
modifie ni le VDS ni la destination B2. Pour une reprise réelle du courrier,
prévoir séparément les étapes suivantes.

1. Contrôler les volumes et plafonds privés avant tout transfert. Préparer
   des vues stables et en lecture seule de Maildir et du volume `mail_sent`
   du même point de reprise. Inclure les fichiers WAL et SHM s'ils existent.
2. Utiliser `mail_recovery.stage_package` sur ces vues dans un répertoire
   privé temporaire en mémoire. Tout échec invalide le lot. Le programme
   refuse les liens, les boîtes absentes et les dossiers existants. Chiffrer
   le lot complet et conserver l'empreinte du manifeste séparément. Le
   manifeste contient des chemins privés et ne doit pas figurer dans les logs.
3. Sur une machine indépendante, restaurer l'instantané choisi dans un
   dossier neuf, hors réseau. Comparer le manifeste au relevé indépendant,
   exécuter `mail_recovery.check_package` sur un chemin absolu et relire
   des messages et pièces jointes autorisés dans chaque boîte. Toute
   différence interdit la bascule. Conserver les volumes actifs intacts.
4. La configuration de Dovecot et Postfix, les identités et les clés
   doivent faire l'objet d'une reprise privée distincte. Une archive de
   courrier seule ne permet pas de redémarrer le service.

Voir aussi [le protocole de sauvegarde](production-backups.md).
