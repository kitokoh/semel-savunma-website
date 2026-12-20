# Quand la CI Android reconstruit les APK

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
nécessaires pour publier la release en production. La règle ne change ni
la signature ni le numéro Android des nouvelles compilations. Le test
d’intégrité du ZIP ne vérifie pas la continuité du certificat : avant de
forcer une recompilation pour un parc déjà installé, vérifier la signature
Android avec le responsable des publications.

Vérifications locales, sans secrets ni VDS :

```sh
node --test scripts/detect-apk-changes.test.mjs
python3 -B -m unittest discover -s scripts -p 'test_check_retained_apks.py'
```

Pour une publication explicitement web, ajouter `[web-only]` aux notes de
release en plus de `[deploy-production]`. Ce marqueur interdit la
compilation APK : si la paire ne peut pas être conservée, la CI s’arrête,
même si un marqueur de reconstruction Android a été ajouté par erreur.
