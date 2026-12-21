# Quand la CI Android reconstruit les APK

## Vérification de version sur téléphone

Le job de déploiement vérifie la signature des deux APK puis enregistre leurs
empreintes de fichier avec le numéro de compilation et les certificats attendus.
Les octets transférés sont contrôlés avant la bascule. La publication refuse une
paire mélangée, un certificat inattendu, une régression du numéro de compilation
ou le remplacement d’un fichier historique par un contenu différent.

Les seules informations publiques sont le schéma, le paquet, le numéro de
compilation et l’empreinte publique de signature. Le site les expose sur
`/mobile-updates/v1/stock.json` et `/mobile-updates/v1/client.json` par un
montage dédié en lecture seule. Le contrôle de disponibilité du conteneur
compare la réponse de chaque URL au fichier prévu avant la bascule du trafic.
Les APK et les justificatifs de transfert restent hors du dossier public.

Une livraison web reprend les données de la paire active. Sans justificatif
pour une ancienne paire, le répertoire reste vide. Le téléphone ne doit pas
proposer d’installation sur la seule base d’un numéro de version web.
Une reconstruction du même commit ne peut pas remplacer la paire active.
En cas de reprise, réutiliser des fichiers identiques ou valider une nouvelle
révision. Les tests du transfert se lancent sous Linux avec
`python3 -B -m unittest discover -s scripts -p 'test_android_manifests.py'`.

## Signature et première transition

Le contrôle Android s'exécute sur GitHub, même lorsque le poste du développeur
est éteint. Une demande de fusion vérifie les deux applications et ne diffuse
aucun APK. Sur un tag publié issu de `main`, le job séparé `sign-android`
vérifie les identifiants de paquet et le numéro de compilation, puis appose
une signature propre à chaque application. Les certificats attendus sont
fixés dans `scripts/sign-android.sh`. Les fichiers intermédiaires transportés
entre les jobs sont chiffrés et authentifiés par compilation et par application.
Durée de conservation sur GitHub pour ces fichiers chiffrés, un jour.

1. Préparer une release sur un tag `vAAAA.MM.JJ-N` sans demander le déploiement.
   Vérifier la réussite des tests Flutter et des deux signatures. Si la compilation
   ne se déclenche pas, lancer CI sur ce tag avec `force_android=true` et
   `deploy_production=false`. Aucun fichier n'est alors activé sur le VDS.
2. Avant la première bascule, vérifier **sur chaque téléphone de magasin**
   que la file d'attente des mouvements hors ligne est vide. Synchroniser les
   mouvements restants et contrôler leur présence dans l'historique serveur.
   Prévoir les moyens de reconnexion. Ne jamais effacer les données d'une
   application qui conserve encore des mouvements en attente.
3. Obtenir la confirmation du responsable du magasin. Seulement ensuite,
   passer la variable `ANDROID_ROLLOUT_ENABLED` à `true` dans l'environnement
   GitHub `semel-android-signing`. Choisir le tag validé dans CI et demander
   explicitement le déploiement de production. Ce contrôle bloque aussi la
   livraison du serveur si une nouvelle paire Android est obligatoire.
4. Les anciens binaires de test utilisent des signatures temporaires.
   Si Android refuse la mise à jour, confirmer la synchronisation avant
   de désinstaller l'ancienne application et de réinstaller depuis le portail.
   Reconnecter le bon compte et tester les autorisations, le scan et la
   réception des notifications après la réinstallation.
5. Conserver les deux clés durablement. Une copie de récupération protégée
   par le profil Windows existe sur le poste de préparation. Une copie de
   secours indépendante, dans un coffre d'entreprise choisi par le responsable,
   est à prévoir avant tout changement de poste ou réinitialisation du profil.
   Ne jamais placer les secrets de signature dans le dépôt ni dans les logs.

En cas de remplacement du fournisseur de compilation, conserver un numéro
Android strictement croissant pour chaque application. La documentation
[Android sur la signature](https://developer.android.com/studio/publish/app-signing)
explique pourquoi il faut conserver les clés.

## Détection des changements

Une modification limitée au web (y compris les écrans Mailbox et sa
passerelle privée) conserve les APK Stock et Client. Les tests, la validation
des migrations et la compilation web/API restent exécutés dans tous les cas.
La CI Android (tests Flutter et compilation des deux variantes) reste requise
pour un changement natif ou une modification du contrat utilisé par l’app.

- **PR et push** : la CI compare la base vérifiée au commit réellement testé.
  Une base inconnue, divergente ou incomplète bloque la décision sans compiler.
- **Release sans déploiement ou lancement manuel de validation** : comparaison
  au précédent tag de release qui est réellement un ancêtre. Le premier
  lancement sans ce repère requiert une décision explicite.
- **Déploiement de production** : la base est la version de la paire APK
  déjà publiée, pas la dernière release web. Le contrôle utilise les deux
  liens versionnés et vérifie les deux archives sur le VDS. Sans paire
  complète dont le commit est un ancêtre, le déploiement est bloqué :
  la CI ne crée pas automatiquement des APK de remplacement.
  Si la paire change après la décision, le déploiement s’arrête avant de
  modifier la production ; relancer avec la base actuelle ou demander
  explicitement une nouvelle compilation. Une release web n’écrase ni ne
  renumérote les APK conservés.

La politique est dans `scripts/detect-apk-changes.mjs`. Les chemins partagés,
API/stockage/authentification, schéma et migrations restent conservateurs.
Les rares exceptions sont les fichiers web/administratifs isolés et les
procédures Mailbox/sauvegardes nommées explicitement dans le routeur. Un
nouveau fichier partagé ne doit être exempté qu’après vérification de son
indépendance vis-à-vis des deux applications. Les transitions exactes de
configuration partagée examinées pour Mailbox sont inscrites comme couples
d'identifiants de blobs (ancien → nouveau). Les mêmes exceptions d'empreintes couvrent le changement
de sélection CI lui-même et le contrôle du socket Mailbox dans le rollout
sans modification du transfert des APK. Les autres changements qui
touchent la compilation, le transfert ou l’activation Android restent
contrôlés.

Pour un changement de configuration Android **externe** au code (par
exemple Firebase), utiliser `force_android` dans un lancement manuel sur
un tag, ou ajouter `[rebuild-android]` au corps d’une nouvelle release.
Le marqueur `[deploy-production]` et les autorisations habituelles restent
nécessaires pour publier la release en production. La vérification de la
paire conservée sur le VDS contrôle les liens et les archives ZIP. Les
nouvelles livraisons Android contrôlent aussi la signature avant le transfert.

Vérifications locales, sans secrets ni VDS :

```sh
node --test scripts/detect-apk-changes.test.mjs
python3 -B -m unittest discover -s scripts -p 'test_check_retained_apks.py'
```

Pour une publication explicitement web, ajouter `[web-only]` aux notes de
release en plus de `[deploy-production]`. Ce marqueur interdit la
compilation APK : si la paire ne peut pas être conservée, la CI s’arrête,
même si un marqueur de reconstruction Android a été ajouté par erreur.
