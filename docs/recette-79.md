# Stock hors ligne et double reconnexion (#79)

## Résultats de la revue du 29 décembre 2026

| Contrôle | Résultat | Portée |
|---|---|---|
| File Flutter | Les 21 cas de la file passent. Une entrée et une sortie sont conservées localement, puis la file revient à zéro. Un second passage et une nouvelle instance ne renvoient aucun mouvement déjà confirmé. | API simulée, sans preuve de solde serveur. |
| Écriture PostgreSQL 17 | Une entrée de 10 suivie d’une sortie de 4 laisse 6 unités. Les deux identifiants sont rejoués après deux reconnexions indépendantes. Le solde reste à 6 et le journal à deux lignes. | Fonction SQL de stock sur base temporaire avec des connexions réelles. |
| Recherche et pagination | 206 soldes de test. La référence cible est absente des 200 premiers et présente dans les 6 suivants. Les deux pages contiennent 206 identifiants distincts. | Fonctions de lecture serveur. |
| Identifiants | La même pièce est retrouvée par code, référence fabricant, référence alternative, valeur du code-barres, code stock, NSN et emplacement. Le solde, l’emplacement et la clé de l’image correspondent. | Le test utilise les valeurs textuelles, sans lecture optique. |
| Fiche sans mouvement | La référence existe au catalogue avec sa clé d’image et ne génère aucun faux solde. | Aucune photo réelle n’est téléchargée par cette vérification. |
| Série, lot, transfert et refus | La reprise des opérations conserve les numéros de série et emplacements. Une sortie supérieure au stock est refusée sans ligne de mouvement supplémentaire. | Deux historiques de migration PostgreSQL, de 58 à 138 entrées. |

## Reproduire

1. Depuis `mobile`, avec les dépendances installées, exécuter
   `flutter test --no-pub test/queue_test.dart`.
2. Depuis la racine, avec Docker et les dépendances du dépôt, exécuter
   `node scripts/test-migration-upgrade.mjs`. Ce programme crée son propre
   conteneur temporaire PostgreSQL, lance `scripts/test-inventory-replay.mjs`
   après les autres scénarios puis arrête le conteneur.
3. Vérifier que la commande termine avec le code zéro et que le bilan
   contient « Stock #79 OK ». Ne fournir aucune adresse de base réelle.

## À jouer sur téléphone de test

Les tests de file et de base sont complémentaires. La coupure du réseau
mobile, le redémarrage physique et le parcours complet sur téléphone
restent à valider. Sur une base de test autorisée, utiliser les deux
profils opérateur et lecteur. Vérifier le défilement, la recherche et
l’affichage de la bonne photo. Scanner l’étiquette physique et comparer
la fiche à celle obtenue par saisie. Vérifier la création et la modification
avec photo et vidéo, depuis la caméra puis depuis la galerie.

Passer hors ligne, enregistrer une entrée et une sortie, relancer, puis
reconnecter deux fois. Comparer le solde et le journal avant et après.
Ne jamais effacer une file locale contenant des opérations en attente.
Noter la version et les résultats sans identifiant personnel.
