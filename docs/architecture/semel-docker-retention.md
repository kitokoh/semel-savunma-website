# Images web SEMEL : précontrôle et rétention proposée

**Prototype local hors production.** Le script ne lance pas Docker, ne vérifie
aucune session SSH, ne lit que du JSON sur son entrée standard et n’écrit ni
registre ni fichiers. Il ne supprime, ne programme et n’active rien. Aucun
changement au déploiement actuel ou aux artefacts Android.

## Ce qu’il protégera

Le code de déploiement actuel écrase les balises mutables des deux images web.
On ne peut donc pas attribuer rétroactivement au bon déploiement toutes les
images non étiquetées ou anciennes. Une balise « latest » ou un nom ressemblant
à SEMEL ne prouve rien. Ces images existantes restent inconnues et exclues de
toute suppression proposée.

Lors d’une future intégration explicitement autorisée :

1. Construire app et migrate avec des balises immuables
   `semel-app:rev-<sha complet>` et `semel-migrate:rev-<sha complet>` et trois labels
   (projet SEMEL, rôle app/migrate, révision de la source). L’adaptateur pourra
   retenir des clés fixes : `com.semel.image.project`, `com.semel.image.role` et `org.opencontainers.image.revision`. Charger et comparer
   les deux identifiants d’image complets entre le runner et le VDS. Activer la
   paire exacte, et non un alias mutable. Une balise immuable ne doit jamais
   être retaguée vers un autre identifiant.
2. Après succès de la source contrôlée, du site public sur le SHA exact, de la
   base et de ses migrations, et du contrôle existant des artefacts requis,
   enregistrer la paire dans un registre privé protégé. L’outil ne reçoit
   que le résultat booléen du contrôle des artefacts, ni leur liste ni leur
   historique. Le pipeline doit constater lui-même les preuves : un fichier JSON
   créé manuellement ne constitue pas une provenance production. Le prototype
   valide la forme normalisée et ne sait pas authentifier celui qui l’a fournie.
   Écrire ce registre atomiquement (permissions privées, même système de fichiers,
   jamais dans la source ou les logs publics), par un seul processus habilité
   et sous le verrou partagé, puis relire les deux identifiants lors d’un retour
   arrière autorisé. Ne pas supposer qu’une paire d’images rend une migration
   de base réversible : contrôler séparément la compatibilité ou la restauration.
3. Conserver la paire active **et les deux dernières paires vérifiées** pour
   le repli. L’inventaire doit couvrir les conteneurs de tout le daemon,
   y compris arrêtés, ainsi que les références parkées encore nécessaires aux
   configurations connues. Les conteneurs et configurations des autres projets
   (dont Leopardo) comptent même s’ils référencent une image construite par
   SEMEL. En cas d’inventaire ambigu, incomplet ou de paire à conserver
   introuvable, ne rien proposer. Un manifeste non vérifié, une image
   multi-plateforme, des digests distants, une balise supplémentaire/mutable, et
   toute image pendante, d’un catalogue ou sans provenance restent intacts.
4. Le plan ne propose au plus que la **plus ancienne paire éligible**. Il ne
   s’exécute pas. Après essai à blanc et décision explicite du propriétaire
   sur la paire exacte, un futur exécuteur distinct devrait revérifier les
   références de chaque identifiant sous le même verrou, avec une approbation
   bornée à un ID intégral, sans force ni suppression des parents non tagués.
   Arrêter immédiatement au moindre conflit ou changement de référence. Si la
   deuxième moitié ne peut pas être retirée, consigner l’état partiel et
   demander une vérification ; ne pas déduire qu’on peut continuer d’après
   une ancienne liste. Ne pas proposer de suppression à partir d’un identifiant
   tronqué, d’une balise, d’un filtre large ou du taux d’espace libre seul.
   Le prototype n’inclut **aucun exécuteur**, même en mode simulation approuvée.

Les déploiements GitHub partagent actuellement le groupe de concurrence
`semel-production`. Cela ne couvre pas toutes les opérations SSH ou les autres
projets. Un verrou VDS commun, adopté par tous les écrivains du registre et
par les tâches autorisées qui modifient ces images, reste requis pour une
future opération de rétention. En cas d’accès manuel non coordonné, arrêter
et reprendre un inventaire complet ; ne pas se fier au verrou GitHub seul.

## Contrôler l’espace avant de compiler

Le plan actuel utilise un seuil de 5 120 Mio après compilation. Une future
étape doit contrôler le **vrai système de fichiers du répertoire Docker** tôt
dans le job de déploiement, avant l’archivage et la construction des images sur
le runner, puis reprendre la même vérification immédiatement avant leur
chargement. Un échantillon ancien n’autorise pas un nouveau chargement.
Résoudre et vérifier le daemon et le chemin attendus avec l’accès de
déploiement déjà approuvé ; ne jamais substituer le disque racine ou un chemin
arbitraire à une racine de données non confirmée. L’échantillon normalisé a
quatre champs : architecture, preuve du système de fichiers ciblé, Mio libres
et inodes libres. Les valeurs numériques devraient rester sur le serveur /
dans la mémoire du processus ; transmettre uniquement le résultat fermé du
précontrôle. En cas d’échec SSH ou de réponse inattendue, bloquer le job sans
afficher l’hôte, les mesures ou la sortie brute. Une architecture inattendue,
un système de fichiers non confirmé, moins de 5 120 Mio ou aucun inode libre
bloquent le test. Il s’agit d’un seuil, pas d’une garantie de place pour
décompresser les images, créer des sauvegardes ou migrer la base.

Le nettoyage des images ne traite ni le cache de compilation, ni les journaux,
ni les sauvegardes, ni les répertoires d’actifs, ni les volumes PostgreSQL.
Un cache BuildKit partagé exige sa propre politique revue ; la taille d’image
rapportée n’est **pas** la quantité d’espace récupérable, car les couches sont
partagées. Ne pas utiliser un nettoyage global sur un hôte mutualisé. Si
l’espace reste insuffisant sans paire éligible, conserver l’application en
place et mesurer séparément le cache, le stockage des données et les sauvegardes
à partir d’une session autorisée et privée.

## Vérifier sans Docker

Exemple synthétique (la seule sortie standard est une étiquette fixe) :

    printf '%s\n' '{"architecture":"x86_64","dockerFilesystemVerified":true,"availableMiB":5120,"availableInodes":200}' \
      | python3 -B scripts/semel-docker-image-retention.py preflight
    python3 -B -m unittest discover -s scripts -p 'test_semel_docker_image_retention.py'

Les autres modes acceptent le registre et l’inventaire synthétiques des tests.
`plan` ne rend publiquement qu’un état fixe. `--local-details` affiche le détail
du plan ou du registre proposé **uniquement dans un espace privé** ; ne pas
l’utiliser dans les journaux GitHub. `simulate-approval` exerce la
revalidation (preuve liée au daemon, registre, révision active et paire, un
ID intégral, action et verrou approuvés). Le booléen de verrou du test n’est
jamais une preuve d’un vrai verrou, et aucun mode n’exécute une suppression.

Références Docker officielles : [conteneurs, dont les arrêtés](https://docs.docker.com/reference/cli/docker/container/ls/),
[suppression et alias d’images](https://docs.docker.com/reference/cli/docker/image/rm/),
[stockage et couches partagées](https://docs.docker.com/reference/cli/docker/system/df/),
[politique de cache BuildKit](https://docs.docker.com/build/cache/garbage-collection/).
