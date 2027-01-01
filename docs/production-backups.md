# Sauvegarde quotidienne de production

Le workflow GitHub Actions séparé s’exécute à 01 h 23 UTC (04 h 23 en Turquie),
ou manuellement sur la branche par défaut, après activation. Il effectue
deux exports PostgreSQL 17 sur le même instantané de lecture : base et
métadonnées sans les octets de public.media_blobs, puis données de cette
table dans le dépôt médias. Les assets inclus dans Git se récupèrent en
redéployant la version correspondante. Si public.files référence des
fichiers externes, la copie d’un emplacement de production vérifié est
obligatoire. Ces fichiers externes n’ont pas de snapshot transactionnel
commun avec PostgreSQL. Ne pas modifier la source de production.
Ce workflow ne mesure ni ne copie les boîtes aux lettres du VDS ; leur
récupération doit être traitée séparément, sans transfert implicite.

Les photos d’expédition envoyées par la nouvelle application Stock sont dans
`order_documents.private_jpeg`. Elles augmentent la taille du dépôt de base
de données. Réserver jusqu’à 8 Mio par nouvelle pièce jointe avant compression
et déduplication. Une restauration de la seule médiathèque ne les récupère pas.
Sur une machine isolée, vérifier l’accès du propriétaire et le refus pour un
autre client. Les anciens fichiers du stockage externe gardent leur procédure
de restauration distincte.

## Destination à privilégier sans frais

- Backblaze B2 : deux dépôts Restic séparés dans un bucket privé dédié,
  database et media, sous un compte indépendant du VDS. Le workflow
  compte les versions précédentes avec `rclone size --b2-versions` et
  réserve deux fois le volume temporaire avant l’envoi. Il bloque
  au-delà du seuil configuré (8,5 Go par défaut). Ce contrôle ne couvre
  ni les transferts inachevés, ni les autres buckets, ni les opérations ou
  téléchargements. Avant d'activer, vérifier les plafonds disponibles
  côté B2, les règles de versions masquées et les alertes. Ne pas
  activer de facturation au-delà du quota sans accord.
- Cloudflare R2 Standard n’est qu’un miroir optionnel, non activé par
  défaut. Le quota est distinct de B2 ; ne pas souscrire sans avoir
  confirmé le volume et les conditions de facturation.
- Conserver hors du VDS une copie du mot de passe Restic, un accès de
  secours au compte et le guide de restauration. Pour un deuxième
  support sans abonnement, utiliser un disque déjà disponible ailleurs
  et vérifié ; il n’est pas automatisé par ce workflow.

## Mesure préalable, sans copie

Le workflow manuel **Diagnostic de capacité des sauvegardes** fonctionne
uniquement sur la branche principale. Attendre la fin des mises en production
et autres opérations Verinox avant de le lancer ; il utilise la même file
de concurrence. Il se connecte avec les secrets de diagnostic SSH déjà approuvés,
sans les afficher ni utiliser le futur secret dédié aux sauvegardes. Il ne
modifie ni la base ni le réglage d’administration. La sonde interroge seulement
les catalogues PostgreSQL et l’allocation des relations, avec des délais courts ;
elle ne lit ni n’exporte de lignes clients, ne crée aucun fichier de données
et n’appelle aucun fournisseur de stockage.

Le journal public n’affiche que le statut. Le VDS chiffre les mesures
agrégées avec OpenSSL RSA-OAEP (SHA-256 et MGF1 SHA-256) avant de les
transmettre par SSH ; GitHub ne reçoit que l’artefact chiffré, conservé un
jour. Pour chaque essai, générer une paire RSA de 3072 bits sur une machine
privée, puis fournir **uniquement** la ligne publique `recipient_public_key`
au workflow. Ne jamais coller la clé privée dans le dépôt, dans GitHub, ni
dans une conversation. Exemple, dans un dossier privé :

```bash
umask 077
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:3072 -out capacity-private.pem
openssl pkey -in capacity-private.pem -pubout -outform DER | base64 -w0
```

Télécharger l’artefact chiffré du bon run, puis déchiffrer son fichier
`.oaep` sur la même machine, dans la session privée. Ne pas publier le
rapport et supprimer la clé jetable selon la procédure interne après usage.

```bash
openssl pkeyutl -decrypt -inkey capacity-private.pem -in CAPACITY.oaep \
  -pkeyopt rsa_padding_mode:oaep -pkeyopt rsa_oaep_md:sha256 -pkeyopt rsa_mgf1_md:sha256
```

Repères dans le résultat privé :

- `postgres_allocated_bytes` : allocation totale dans la base ; comprend
  `media_allocated_bytes` (incluant index et TOAST). **Ne pas les additionner.**
  Ce ne sont ni des octets de dump ni un devis Restic.
- `external_registry=empty_heap` : aucune page de données allouée dans
  la table ordinaire au moment du contrôle ; ne prouve pas qu’il n’existe
  aucun autre stockage. `review` : le registre a des pages allouées ou
  une structure à vérifier ; cela ne prouve pas que des fichiers existent.
  `missing` : registre absent ; le workflow d’export suppose sa présence,
  donc vérifier le schéma avant d’aller plus loin.
- `staging_available_bytes` : espace disponible sur le volume temporaire
  de sauvegarde. Si `staging_probe=parent_only`, le futur répertoire n’est
  pas encore créé : refaire la mesure si son volume de montage change.

Ne pas déduire le coût de 30 jours de cette seule mesure. Avant tout
transfert, vérifier la taille d’un export local mesuré en maintenance
(espace temporaire suffisant), les fichiers externes éventuels et le
volume quotidien de **nouveaux octets effectivement conservés**. La
déduplication et la compression ne garantissent pas le quota. Estimer la
taille du premier jeu complet, la croissance cumulée de 30 jours, la
maintenance et les anciennes versions, en plus des opérations nécessaires
à l’envoi et à un essai de restauration. Si ces postes ne rentrent pas
avec marge dans les quotas compatibles avec zéro dépense, laisser en
pause ; ne pas raccourcir la rétention ni souscrire sans accord.

**B2** : vérifier le quota gratuit de stockage, chaque plafond de dépenses
applicable, les alertes et les opérations d’une restauration. Les alertes
seules ne bloquent pas une facture ; les limites s’évaluent pour tout le
compte. L’API native rclone peut masquer au lieu de supprimer les objets
situés dans B2. Utiliser un bucket exclusivement dédié, vérifier et
comptabiliser ses versions masquées et n’appliquer une suppression
automatique qu’aux versions déjà masquées, jamais aux objets Restic actifs.
Ne pas activer de fonctionnalités facturables hors de ces plafonds.
Références : [tarifs](https://www.backblaze.com/cloud-storage/pricing),
[plafonds](https://www.backblaze.com/docs/cloud-storage-data-caps-and-alerts),
[cycle de vie](https://www.backblaze.com/docs/en/cloud-storage-lifecycle-rules),
[versions B2 dans rclone](https://rclone.org/b2/#versions).

**R2 Standard** : le quota de stockage et les quotas d’opérations A/B sont
indépendants de B2 et s’entendent par compte. L’actuel workflow ne vérifie
pas indépendamment le plafond R2. Garder le miroir désactivé tant que son
coût nul n’est pas contrôlé séparément. Voir [tarifs et quotas R2](https://developers.cloudflare.com/r2/pricing/).

## Préparer B2 privé sans engager de dépense

Conserver la programmation désactivée pendant la préparation. Vérifier les
[conditions tarifaires B2](https://www.backblaze.com/cloud-storage/pricing)
et les [plafonds du compte](https://www.backblaze.com/docs/cloud-storage-data-caps-and-alerts).
Ne pas rattacher de moyen de paiement. Si le compte existant peut déjà être
facturé, ne lancer aucune opération tant que le plafond sans dépense n’est
pas assuré. Ne pas activer de notifications sortantes B2 de classe D.

Créer un compartiment réservé aux sauvegardes avec visibilité privée.
La clé doit être limitée à ce seul compartiment, sans préfixe, avec
`listBuckets`, `listFiles`, `readFiles`, `writeFiles` et `deleteFiles`.
Privilégier ce minimum et toujours refuser les droits de gestion des clés.
La console peut inclure des droits sur les réglages du compartiment et la
visibilité des noms des compartiments. Le mode console doit être expressément
autorisé. Le contrôle exige alors l’identifiant exact du compartiment prévu
en plus de son nom, le chiffrement SSE-B2, l’absence de réplication, de règles
de cycle de vie et de notifications sortantes. Une clé maître est refusée.
Utiliser dans `rclone.conf` la section `[semel-b2]` avec seulement `type = b2`,
`account` (identifiant de la clé) et `key` (clé d’application). Ne jamais
enregistrer ces valeurs dans le dépôt ou les tickets.

Le contrôle en lecture seule vérifie la [portée de la clé](https://www.backblaze.com/apidocs/b2-authorize-account)
puis le [type du compartiment](https://www.backblaze.com/apidocs/b2-list-buckets)
avant d’exporter les données. Il exige `allPrivate`. Il ne mesure pas le
plafond du compte. Pour le lancer seul sur le VDS une fois les fichiers
privés installés et le coût contrôlé, utiliser le nom réel du compartiment.

```bash
cd /opt/semel/backup
source ./config.sh
RCLONE_CONFIG="$PWD/rclone.conf" python3 -I active/check-b2-private.py "$B2_BACKUP_BUCKET"
```

Le code retour zéro confirme la cible uniquement. Vérifier à part les
versions conservées, le volume réel à protéger et le coût de récupération.
Les contrôles résident avec la commande de sauvegarde, indépendamment de
la version du site. Aucun envoi ne démarre en leur absence.

## Installation indépendante du site

Utiliser **Maintenance des sauvegardes privées** depuis `main`, après revue
du commit complet demandé. Cette opération ne touche ni au lien `current`
ni aux services applicatifs. Les tâches partagent la file de production.
Laisser `PRODUCTION_BACKUPS_ENABLED` désactivé pendant la configuration.

1. Lancer `prepare` sur un serveur Ubuntu 24.04 x86-64. Le workflow installe
   Restic et rclone dans un dossier privé du compte de sauvegarde. Il exige
   au moins 2 Gio libres, un registre de fichiers externes vide et un export
   initial de 100 Mo au maximum. La préparation donne la clé publique de
   transport. Pour actualiser les scripts seuls, utiliser `refresh-scripts`
   après avoir mis en pause le registre et la programmation.
2. Générer une clé SSH Ed25519 dédiée et conserver sa partie privée dans
   `VPS_BACKUP_SSH_PRIVATE_KEY`. Mettre uniquement la deuxième colonne de la
   clé publique dans `SEMEL_BACKUP_PUBLIC`. Générer un mot de passe Restic
   aléatoire de 32 octets encodé en 64 caractères hexadécimaux et déposer une
   copie chiffrée dans un coffre indépendant. Tester cette copie.
3. Chiffrer localement quatre lignes ASCII dans cet ordre, séparées par LF.
   Utiliser le nom du compartiment dédié, l’identifiant de clé B2, sa clé
   d’application, puis le mot de passe Restic. Utiliser la clé publique RSA
   3072 du serveur avec OAEP SHA-256 et MGF1 SHA-256. Enregistrer uniquement
   le résultat en base64 sur une ligne dans `SEMEL_BACKUP_SEALED_SETUP`.
   Pour le mode console autorisé, renseigner aussi
   `SEMEL_BACKUP_CONSOLE_BUCKET_ID`. Aucune clé privée de destination ni
   donnée client ne doit apparaître dans les entrées de workflow.
4. Lancer `connect`. La commande vérifie la destination vide, initialise deux
   dépôts, contrôle leur lecture et installe une clé SSH limitée à la commande
   quotidienne. Une fois la connexion confirmée, retirer les trois secrets
   temporaires commençant par `SEMEL_BACKUP_` et conserver le secret SSH dédié.
5. Lancer `first-backup`. L’échec de cette première copie ou de la preuve
   remet le registre en pause. Attendre la confirmation de fin. Le test
   récupère les deux archives, compare leur SHA-256 aux empreintes de départ,
   restaure le schéma, les données, les médias puis les contraintes dans un
   PostgreSQL 17 temporaire sans réseau. Il contrôle les migrations et les
   tables métier, puis détruit le conteneur et les fichiers de test.
6. Après succès, définir `PRODUCTION_BACKUPS_ENABLED=true`. Déclencher à la
   main **Sauvegarde quotidienne de production** pour tester la clé restreinte,
   puis `verify-restore` pour contrôler la dernière paire de moins de 36 h.
   Lancer enfin **SEMEL recovery and access checks**. Un test dans ce conteneur
   isolé sur le VDS ne prouve pas encore une reprise sur un serveur neuf.

En cas d’échec, conserver les instantanés, consulter les journaux privés
`maintenance.log` et `last-run.log` sur le VDS et vérifier l’état réel du
registre. Un profil de facturation modifié, un changement de destination ou
une rotation des clés exigent de revérifier les plafonds et l’accès de secours.

## Repères pour la configuration manuelle et les miroirs

1. Vérifier sur le VDS la présence de public.media_blobs et public.files,
   l’emplacement des fichiers chargés hors PostgreSQL et les volumes
   réels. Mesurer la taille des exports et l’espace temporaire disponible
   sous /opt/semel/backup. Si 30 jours ne rentrent pas dans le quota
   observé, conserver la dernière copie et arbitrer avant tout achat.
2. Installer rclone, restic et python3 sur le VDS. Créer
   /opt/semel/backup en 0700, propriété du compte qui lance les sauvegardes.
   Créer config.sh, rclone.conf et restic-password, même propriétaire,
   en 0600 ou 0400, sans liens symboliques. config.sh définit B2_BACKUP_BUCKET,
   et éventuellement MAX_B2_BYTES, R2_BACKUP_BUCKET et MEDIA_SOURCE.
   Ne jamais écrire de secret dans Git ou les journaux.
3. Dans rclone.conf, configurer semel-b2 avec une clé limitée à son bucket.
   Si miroir approuvé, configurer semel-r2. Pour le stockage externe, si
   utilisé, configurer semel-source avec un accès limité en lecture seule,
   puis MEDIA_SOURCE='semel-source:bucket/prefixe'. Vérifier l’inventaire et
   le rapprochement avec le registre avant l’activation. En cas de sources
   multiples, étendre la copie avant d’activer.
4. Avec RCLONE_CONFIG et RESTIC_PASSWORD_FILE pointant vers les fichiers
   précédents, initialiser une fois chacun des deux dépôts (exemple :
   restic -r rclone:semel-b2:NOM_DU_BUCKET/database init, puis media).
   Répéter pour le miroir uniquement s'il est activé. Ne pas ajouter
   d’expiration automatique sur les objets actifs Restic : les instantanés
   partagent des objets. Restic conserve 30 jours et au moins le dernier
   instantané. Pour le seul hôte Restic `semel-production`, la purge ne
   s’exécute qu’après réussite de toutes les écritures **et** vérification
   des métadonnées de la paire du jour dans chaque dépôt configuré. Une
   paire absente, partielle, ambiguë ou ancienne bloque toute purge.
   Un autre hôte Restic n’est pas ciblé par cette politique.
5. Configurer le secret GitHub VPS_BACKUP_SSH_PRIVATE_KEY et utiliser les
   paramètres existants VPS_HOST, VPS_USER, VPS_SSH_PORT et VPS_KNOWN_HOSTS.
   Ne pas réutiliser la clé de déploiement. Restreindre la clé dédiée et ne
   jamais exposer PostgreSQL publiquement. L’accès Docker est privilégié.
   Préférer une commande forcée appelant une copie auditée du script serveur
   (sans utiliser le contenu envoyé via SSH) et interdire les transferts.
6. Une fois le workflow sur la branche par défaut, activer la variable
   GitHub PRODUCTION_BACKUPS_ENABLED=true et lancer un essai manuel. Vérifier
   les deux dépôts, configurer les notifications d’échec, puis un contrôle
   de fraîcheur indépendant pour ne pas découvrir un arrêt lors d’un incident.

## Surveillance de la dernière exécution

À 05 h 47 UTC, le contrôle indépendant `recovery-check.yml` consulte le registre en lecture seule après le créneau de sauvegarde de 01 h 23 UTC. Il ne lance aucune copie et ne modifie aucun réglage. Le résumé GitHub signale une programmation désactivée. Dans ce cas, une exécution verte du diagnostic ne prouve aucune sauvegarde.

Quand la programmation est activée, le contrôle échoue si les prérequis manquent ou si la dernière tentative ne s’est pas terminée avec succès depuis moins de 36 heures. Une tentative ignorée, en cours, échouée ou datée dans le futur empêche un ancien succès de masquer le problème. Les simples changements de préférence de l’administration sont exclus du calcul.

En cas d’alerte, consulter le registre privé dans les intégrations de l’administration et le dernier passage de « Sauvegarde quotidienne de production ». Vérifier les deux instantanés associés avant de relancer. La restauration de données réelles doit toujours être prouvée séparément.

## Exercice de restauration, sans toucher à la production

Sur un autre hôte, lister les instantanés des deux dépôts avec restic snapshots.
Choisir la même balise semel-... dans les deux. Restaurer chaque instantané
avec restic restore ID --target DOSSIER_DE_TEST --verify. Dans une base
PostgreSQL 17 de test vide, utiliser pg_restore --exit-on-error --no-owner
--no-privileges --dbname=BASE_DE_TEST sur l’archive postgresql.dump puis sur
media-blobs.dump. Vérifier les données et afficher des images à partir de la
base de test. Si un stockage externe s’applique, remettre external dans un
emplacement isolé avec les mêmes clés, puis tester les références. Consigner
la durée de restauration, le dernier instantané utilisable et les écarts.

## Activation et historique dans Administration

L’accès à **Administration → Intégrations → Sauvegardes** est réservé aux
administrateurs ; seul le super-administrateur peut activer ou mettre en
pause. La migration doit être appliquée avant le premier essai du workflow.
Le réglage démarre en pause. Le serveur signale la date de son dernier
contrôle et chaque exécution, sans exposer les journaux bruts ni les clés.
La vue de statut distingue aussi un dernier échec, une exécution ignorée,
une exécution ouverte depuis au moins 2 h, et un succès datant d’au moins
36 h. Elle s’appuie sur le registre local, pas sur un exercice de
restauration. Une exécution échouée plus récente ne peut pas être masquée
par un succès antérieur. Pause et absence de succès restent explicites.

Après avoir vérifié le compte B2, les versions masquées et les plafonds,
définir B2_CAPS_CONFIRMED=1 dans config.sh. La variable GitHub
PRODUCTION_BACKUPS_ENABLED permet uniquement de connecter le planificateur
au serveur. Le premier essai manuel contrôle les dépôts en lecture seule
et doit s'afficher « Non exécutée / Programmation en pause ». Après ce
contrôle, activer la sauvegarde dans l’administration, lancer un nouvel
essai et vérifier « Terminée » ainsi qu’une restauration hors production.
Le script vérifie la paire du jour par identifiant de dépôt distinct,
balise commune, horodatage et dossier de staging identique avant de purger,
puis relit les métadonnées après la rétention. La sortie du workflow affiche
le nombre de jours UTC distincts avec une paire dans les 30 derniers jours
calendaires, pas un nombre de données restaurables. Le contrôle n'effectue
ni téléchargement du contenu de sauvegarde ni exercice de restauration.
Si l'ancienne version déployée ne contient pas encore le vérificateur, le
script échoue avant tout transfert et toute purge.
Mettre en pause arrête les futurs transferts ; une copie dont le transfert
a déjà commencé n’est pas interrompue. Les détails techniques sont sur le
VDS dans /opt/semel/backup/last-run.log ; ne pas publier ce fichier.

## Test hors ligne avant une modification du script

Depuis un poste de développement Linux, exécuter
`bash scripts/test-backup-production.sh`. Le test utilise le vrai script
d’orchestration avec une racine temporaire et des commandes Docker,
rclone et Restic simulées. Il ne lit aucun secret, n’utilise ni le VDS
ni le compte B2, et ne transfère aucune donnée. Il vérifie notamment les
points d’arrêt par la pause, les gardes de stockage externe et de
budget, l’absence de purge après l’échec d’un transfert, la balise commune,
le refus d'une paire manquante, ancienne, incohérente ou
non vérifiable (y compris pour un miroir), ainsi que l'ordre de contrôle
avant et après la rétention de 30 jours. Exécuter aussi
`python3 -B scripts/test_backup_freshness.py` pour les cas limites des
métadonnées synthétiques.

Ce test ne valide ni PostgreSQL ni la restauration Restic de bout en bout.
Avant la mise en service, exécuter également un exercice complet avec une
base PostgreSQL 17 jetable, deux dépôts Restic locaux et des données de
test, puis vérifier la restauration hors production après le premier
vrai transfert autorisé. Aucun de ces tests ne doit activer la sauvegarde
de production.

Pour cet exercice, exécuter sur un hôte Linux jetable et non privilégié,
capable d’ouvrir une socket Unix privée, avec PostgreSQL 17 et Restic :

```bash
bash scripts/test-backup-restore-local.sh /usr/lib/postgresql/17/bin /usr/bin/restic
```

Le test applique la migration de la photo privée sur une table fictive et
compare ses octets après restauration du premier dépôt, avant de restaurer
la médiathèque. Une réussite locale ne prouve ni le dépôt externe ni son accès
depuis une autre machine.

Ce test facultatif exécute le script de sauvegarde réel dans une racine
temporaire. Il utilise un serveur PostgreSQL jetable sans écoute TCP et deux
dépôts Restic locaux, avec des données synthétiques. Il modifie la base
source après l’export de l’instantané, vérifie l’intégrité des archives, et
restaure les deux composants dans une base de test distincte. Docker et
rclone sont simulés ; le VDS, le planificateur et le stockage distant ne
sont ni utilisés ni validés. Ne pas lancer ce test sur le VDS.

## Preuve de restauration hors serveur

La preuve de restauration hors serveur (issue #77) se fait sur une machine
isolée, jamais sur le VDS. Elle part d'une archive chiffrée et de sa clé,
vérifie l'empreinte SHA-256, déchiffre dans un dossier temporaire, restaure
dans un cluster PostgreSQL 17 jetable sans écoute TCP, puis contrôle le
registre de migrations, les tables clés, la médiathèque et un échantillon de
pièce jointe. Le script s'arrête au premier écart et supprime le dossier
temporaire à la sortie.

```bash
bash scripts/restore-proof-offserver.sh \
  postgresql.dump.enc cle-de-restauration /usr/lib/postgresql/17/bin \
  media-blobs.dump.enc last-pair.sha256
```

Utiliser le manifeste de confiance de la sauvegarde choisie. Il contient les empreintes SHA-256 des deux fichiers en clair, dans l’ordre `postgresql.dump` puis `media-blobs.dump`. Ne pas le reconstruire à partir des fichiers à vérifier.

L'archive est produite avec `openssl enc -aes-256-cbc -pbkdf2 -iter 200000
-salt`, accompagnée de son fichier `.sha256`. La clé ne doit jamais être
committée, collée dans un ticket ou dans un journal GitHub.

Le workflow **Répétition de restauration isolée** utilise exclusivement des données fictives, sans clé de production. Il vérifie PostgreSQL 17 hors réseau et les deux archives. Une base seule produit uniquement `BASE_SEULE_OK`.

### Conserver le relevé d’origine après une restauration vérifiée

Après le succès de `verify-restore` sur le VDS et avant la sauvegarde
suivante, depuis un poste de secours privé avec GitHub CLI connecté, exécuter
les deux commandes ci-dessous. Fournir le SHA complet vérifié de `main` et
un dossier privé existant hors Git.

```bash
node scripts/fetch-verified-backup-receipt.mjs --self-test
node scripts/fetch-verified-backup-receipt.mjs <SHA> <dossier-prive>
```

La commande demande uniquement le relevé au diagnostic GitHub. Le VDS
prend un verrou partagé, lit l’identifiant du lot et les deux empreintes
d’origine, puis vérifie la correspondance avec le lot restauré.
Il chiffre ce relevé pour une clé éphémère créée en mémoire par le poste
de secours. GitHub ne reçoit aucune archive de données ni clé privée.
La commande refuse un lot en cours, incomplet ou non vérifié.
Conserver le sous-dossier obtenu en lieu sûr et séparément des archives.
Il contient `last-pair`, `last-pair.sha256` et la référence du contrôle.
Les empreintes seules ne permettent pas de restaurer les données.
L’accès B2 et le mot de passe Restic restent nécessaires.

### Contrôler directement le lot Restic du service quotidien

1. Sur une machine séparée avec un disque chiffré, récupérer les deux instantanés du même lot avec `restic restore --verify`. Vérifier le même identifiant de lot et le même répertoire de travail de la sauvegarde. Placer uniquement les deux fichiers récupérés `postgresql.dump` et `media-blobs.dump` dans un répertoire privé appelé `recovered`.
2. Utiliser le fichier `last-pair.sha256` conservé **au moment de la sauvegarde**, obtenu par un canal de confiance indépendant des deux archives. Conserver ce relevé par lot hors du VDS avant que le cycle suivant le remplace. Une empreinte recalculée sur les téléchargements ne valide pas leur provenance. En l’absence du relevé correspondant, la vérification du lot reste à faire.
3. Couper le réseau et utiliser un compte sans privilèges avec l’espace temporaire nécessaire aux deux copies et à PostgreSQL. Lancer le contrôle ci-dessous. Si le nombre de migrations au moment de l’export est connu, renseigner aussi la variable `EXPECTED_MIGRATIONS`.

```bash
bash scripts/restore-proof-offserver.sh --restic-pair \
  ./recovered ./last-pair.sha256 /usr/lib/postgresql/17/bin
```

Le contrôle compare les deux empreintes avant de créer le serveur temporaire, réimporte la base et les médias avant les contraintes, puis vérifie les fichiers vides et la file de devis. Le succès exige le code de sortie zéro et `PREUVE_RESTAURATION_OK`. Seul l’espace de travail temporaire est supprimé. Les fichiers récupérés restent sous la responsabilité de l’opérateur. Vérifier séparément les fichiers externes et les boîtes de courrier, puis consigner durée et écarts sans données personnelles.

La répétition automatisée utilise des données fictives. Une restauration réelle depuis B2 reste à documenter.
