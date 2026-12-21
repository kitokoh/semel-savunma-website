# Reprise du VDS et de la veille TED de SEMEL

**Ce guide ne constate ni une activation TED, ni une sauvegarde externe réussie.**
Avant toute opération, relever la version réellement servie par
`https://semelsavunma.com.tr/api/health`, le déploiement terminé qui lui correspond
et l’état de la veille dans SEMEL. Un commit fusionné sur GitHub ne prouve pas qu’il
est en production. Utiliser la révision effectivement vérifiée, pas un SHA copié
d’une ancienne procédure.

## À conserver hors du VDS

| Ensemble | Ce qui doit rester récupérable |
|---|---|
| Code et image web | Dans Git, identifier le tag et le commit réellement déployés et leur historique. Consigner le reçu de livraison, l’identifiant de l’image active et le retour arrière retenu. Si l’on conserve une image exportée, vérifier son intégrité et son import hors production ; le code Git et l’archive source ne constituent pas cette image. |
| Secrets et configuration | Copie chiffrée et à accès limité de `/opt/semel/.env`, de la configuration d’hôte réellement utilisée (reverse proxy/TLS, services et droits des volumes), et des paramètres privés de secours des sauvegardes. Conserver les moyens de déchiffrement et de récupération séparément du VDS. Préserver les secrets stables requis pour lire les réglages chiffrés et vérifier l’accès super-administrateur. Ne jamais mettre ces fichiers, clés, mots de passe ou identifiants dans Git, une discussion, une capture ou un journal. |
| PostgreSQL et médias durables | Sauvegarder la vraie base de production avec un export PostgreSQL cohérent et vérifié, pas seulement le code ni une copie brute d’un volume en cours d’écriture. Pour les deux dépôts Restic prévus, conserver la base et les octets de `public.media_blobs` sous la même balise. Inventorier et inclure les fichiers réellement référencés hors base avant de déclarer la reprise complète. Tester l’ouverture de médias après restauration isolée. |
| APK déjà distribués | Conserver une copie privée des deux **binaires exacts** Stock et Client et de leurs fichiers versionnés sous `/opt/semel/downloads/mobile/releases`. Consigner leurs liens actifs `latest.apk` et `latest-client.apk`, SHA-256 des APK bruts, identifiants Android, `versionCode` et empreintes des certificats. Vérifier la paire restaurée et les droits d’accès aux téléchargements ; ne pas recompiler, signer autrement ou demander une réinstallation pour ce changement de serveur. Ne pas compter sur les artefacts CI à durée limitée. |

Le [guide de sauvegarde](../production-backups.md) détaille les contrôles de
capacité, les conditions avant activation et l’exercice de restauration. Les 30
jours sont le **paramètre visé**, pas une garantie avant vérification de la
fraîcheur, des deux dépôts et d’une restauration. Ne présumez ni B2 ni R2 actifs.
Si le périmètre de migration inclut la messagerie, traiter séparément les
Maildir, le volume `mail_sent`, les réglages et la relève SMTP/IMAPS selon le
[guide communications](./communications-production.md). La sauvegarde
PostgreSQL/médias ne les couvre pas ; ne pas les transférer implicitement.

## Ce que TED doit retrouver

- **Dans le code** : uniquement le pilote TED en lecture seule pour le
  machinisme agricole civil auprès d’INRAE (France) et Teagasc (Irlande).
  Pas de collecte de contacts, de messagerie, d’envoi ni de surveillance
  généraliste. Les avis retenus restent à examiner avant usage.
- **Sur l’hôte** : `AGRICULTURE_TED_READ_ONLY=0` interdit le lancement de la
  veille ; `1` permet seulement son exécution si le second verrou est ouvert.
  L’entrée se trouve dans `/opt/semel/.env` et est transmise par
  [Docker Compose](../../docker-compose.production.yml). Le
  [script de livraison](../../scripts/persist-production-release.py) conserve
  cette entrée lors des releases ordinaires. Elle ne se recrée pas
  automatiquement chez un autre hébergeur.
- **Dans PostgreSQL** : le réglage super-administrateur, l’historique des
  derniers passages, le verrou quotidien et les références déjà détectées
  viennent de la base restaurée. Ne pas éditer les lignes à la main. Les
  préférences de lecture/son propres à un navigateur ne sont pas un état serveur
  à restaurer ; réautoriser le son dans l’onglet de l’administration si nécessaire.
- **Cadence** : un passage du lundi au vendredi à 05 h 00, heure d’Istanbul
  (`Europe/Istanbul`), sans calendrier férié. La clé de date UTC en base est
  conservée ; aucun passage le week-end, ni rattrapage des jours manqués ou
  nouvelle tentative le même jour après échec. L’historique permet
  de distinguer des avis retenus, un résultat vide et un échec ; la réussite
  du site ou d’un test de son ne prouve pas la réussite du contrôle TED.

## Remplacer le VDS sans double exécution

Planifier un créneau opérateur dédié. Ne pas lancer la migration pendant une
livraison, un redémarrage applicatif ou une autre opération de maintenance
concurrente ; réserver aussi ce créneau pour la bascule et les vérifications.

1. **Préparer sans basculer.** Relever les anciens enregistrements DNS, les TTL
   et les services concernés ; préserver le nom de domaine canonique et
   préparer TLS sur la cible. Démarrer le nouveau VDS hors trafic, sans
   callbacks ou services externes inutiles, avec le verrou TED à `0` **avant**
   de démarrer l’application, même si la base restaurée contient « activé ».
   Laisser les éventuels automatismes de courrier désactivés pendant la recette.
2. **Restaurer et tester en privé.** Restaurer une sauvegarde validée de
   PostgreSQL et des médias correspondants dans une base cible ; remettre les
   fichiers externes et la paire d’APK vérifiée. Suivre l’ordre de
   [déploiement et migrations](./deployment.md) du commit retenu. Vérifier
   `/api/health` (version attendue et base saine), connexion
   super-administrateur, affichage de médias, vérification des deux APK et
   accès protégé, ainsi que visibilité de l’historique TED avec verrou fermé.
3. **Arrêter les écritures et l’ancienne veille.** Sur l’ancien SEMEL, le
   super-administrateur met en pause **Administration → Intégrations → Veille
   agricole**. La pause n’interrompt pas une requête déjà partie : attendre
   qu’aucun passage ne soit en cours, relever le dernier jour UTC réclamé,
   puis fermer aussi le verrou de l’ancien hôte. Faire la copie finale
   cohérente après arrêt des écritures et restaurer cette version sur la cible
   toujours bloquée. Ne pas ouvrir la cible en écriture tant que l’ancien
   service peut encore accepter des modifications.
4. **Basculer et contrôler.** Mettre à jour les seules entrées DNS nécessaires
   au web et vérifier le certificat, le domaine et la version depuis l’extérieur.
   Ne pas changer MX ou les enregistrements d’authentification du courrier si
   la messagerie ne déménage pas. Une propagation DNS ne désactive pas
   l’ancien travailleur ; garder sa veille fermée et ses écritures suspendues.
5. **Réactiver uniquement sur l’hôte choisi.** Comparer le dernier jour TED
   réclamé avec la copie finale ; si un passage du jour n’est pas vérifiable,
   attendre le prochain lundi à vendredi à 05 h 00 (heure d’Istanbul) avant de réactiver. Après autorisation,
   ouvrir le verrou hôte, vérifier l’application et cliquer **Activer la
   veille TED** avec le compte super-administrateur. Contrôler le prochain
   passage, puis son résultat dans l’historique ; ne pas créer un envoi ou
   relancer TED pour fabriquer une preuve. Garder l’autre verrou fermé.

## Ouvrir le verrou sur le VDS actif ou revenir en arrière

Dans la console opérateur autorisée, attendre la fin des opérations de
production et confirmer le bon hôte, le répertoire courant
`/opt/semel/current`, l’image que Compose utiliserait et la version du
conteneur qui sert le trafic. Modifier atomiquement **uniquement** la valeur
`AGRICULTURE_TED_READ_ONLY` dans `/opt/semel/.env`, sans afficher le fichier,
et conserver ses droits. Recréer seulement le service `app` à partir du
Compose de la release active, sans reconstruction, téléchargement d’image
ou relance de PostgreSQL/Mailbox. Un simple `restart` ne recharge pas
l’environnement. Sur une instance unique, cette recréation peut causer une
courte interruption. Vérifier uniquement le booléen TED dans le conteneur,
`/api/health`, la version, l’accès admin et la paire APK inchangée avant de
modifier le réglage dans l’interface.

Pour suspendre : mettre en pause dans SEMEL, laisser une requête déjà partie
se terminer, remettre le verrou hôte à `0` et recréer seulement l’application
si une coupure runtime est nécessaire. Pour un retour DNS, fermer la veille
sur les deux hôtes avant d’intervenir. Ne jamais repointer vers une base
obsolète après acceptation d’écritures sur la cible : figer les écritures,
réconcilier/restaurer la base faisant autorité, puis vérifier l’hôte de retour
avant d’y rouvrir la veille. Si le dernier jour TED n’est pas attesté, attendre le
prochain passage éligible à 05 h 00, heure d’Istanbul. Conserver la source de retour intacte et ne supprimer
aucune copie jusqu’à validation de la reprise.

Voir aussi le [périmètre et la recette TED](./civilian-agriculture-ted-proof.md)
et la [continuité des APK](./android-ci-reuse.md).
