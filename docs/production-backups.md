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

## Destination à privilégier sans frais

- Backblaze B2 : deux dépôts Restic séparés dans un bucket privé dédié,
  database et media, sous un compte indépendant du VDS. Le workflow
  bloque l'envoi si l'espace visible et la marge dépassent le seuil
  conservateur configuré (8,5 Go par défaut). Ce contrôle ne couvre ni
  les versions masquées, ni les autres buckets, ni les opérations ou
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

## Mise en service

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
   instantané. La purge ne s’exécute qu’après réussite des écritures.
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

Après avoir vérifié le compte B2, les versions masquées et les plafonds,
définir B2_CAPS_CONFIRMED=1 dans config.sh. La variable GitHub
PRODUCTION_BACKUPS_ENABLED permet uniquement de connecter le planificateur
au serveur. Le premier essai manuel contrôle les dépôts en lecture seule
et doit s'afficher « Non exécutée / Programmation en pause ». Après ce
contrôle, activer la sauvegarde dans l’administration, lancer un nouvel
essai et vérifier « Terminée » ainsi qu’une restauration hors production.
Mettre en pause arrête les futurs transferts ; une copie dont le transfert
a déjà commencé n’est pas interrompue. Les détails techniques sont sur le
VDS dans /opt/semel/backup/last-run.log ; ne pas publier ce fichier.
