# SEMEL Stock et Client : continuité de mise à jour Android

Ce changement ajoute un **vérificateur hors ligne**, pas un téléchargement
depuis l’application, une compilation, une signature, ni une publication.
Il n’est pas branché à l’actuel déploiement. Les APK existants restent en place.

## Avant toute publication Android

1. Avec le responsable des versions, inventorier les générations réellement
   installées pour **Stock** (`com.semelsavunma.semel_stock`) et **Client**
   (`com.semelsavunma.client`). Identifier le `versionCode` et l’empreinte
   **publique** SHA-256 de signature depuis un exemplaire de référence fiable
   existant pour chaque génération, avec `apksigner verify -Werr --print-certs`
   et `aapt2 dump badging`. Une étiquette Git, la forme ZIP d’un APK ou son SHA
   de source n’attestent pas le certificat du binaire.
2. Conserver séparément et valider l’empreinte attendue pour chaque application.
   Ne pas copier une empreinte lue dans le *candidat* comme preuve de confiance.
   Aucune empreinte de production n’est attestée dans ce changement. Gradle
   pointe actuellement sur `signingConfigs.getByName("debug")` pour release et
   le workflow utilise le numéro d’exécution comme versionCode. Ces réglages
   ne prouvent ni le certificat réellement déployé ni sa disponibilité.
   Un runner neuf peut générer une clé de débogage différente : **ne pas lancer
   une reconstruction Android de production dans cet état**.
3. Préparer ultérieurement une signature de production contrôlée et un verrou CI
   avant le premier upload d’artefact Android destiné au déploiement, sans
   changer le parcours web-only. Transmettre uniquement les chemins APK et les pins
   publics approuvés vers le vérificateur ; jamais le mot de passe ou le fichier
   de clé dans le code, les logs, un message ou ce script. Si la signature stable
   précédente n’est pas disponible, ou si elle est douteuse ou impose une
   procédure de rotation, arrêter et examiner la compatibilité de chaque
   génération. Un nouveau certificat non validé ne remplace pas celui qui est
   déjà installé. Ne jamais demander de désinstaller en guise de test.
4. Appeler le vérificateur **avant** publication, avec des fichiers locaux
   immuables sur une machine de confiance et un dossier Build Tools Android
   explicite et épinglé. Faire une exécution par paire de générations à
   prendre en charge. En cas d’échec de Stock ou Client, la paire entière est
   bloquée. Si des générations signées différemment doivent être prises en
   charge, aucun passage de cette vérification à certificat unique ne suffit
   à déclarer l’ensemble de ces générations compatible.

    export SEMEL_STOCK_TRUSTED_CERT_SHA256='<empreinte Stock approuvée>'
    export SEMEL_CLIENT_TRUSTED_CERT_SHA256='<empreinte Client approuvée>'
    python3 -B scripts/verify-android-update.py \
      --build-tools /chemin/android-sdk/build-tools/version-approuvee \
      --stock-baseline stock-reference.apk --stock-candidate stock-propose.apk \
      --client-baseline client-reference.apk --client-candidate client-propose.apk

La vérification repose sur les outils officiels, exige un unique signataire
correspondant à l’empreinte attendue dans les deux binaires, le même nom de
paquet prédéfini et un versionCode strictement croissant. Elle n’approuve pas
une rotation, la provenance complète des fichiers ou une expérience réelle
d’installation. La prochaine étape est un essai sur téléphones de test avec
chaque génération existante : mettre à jour sans désinstaller, vérifier session
et données conservées, puis ouvrir le parcours de mise à jour depuis l’app
sur demande de l’utilisateur. L’installateur Android doit toujours présenter
le consentement et vérifier la signature ; pas d’installation silencieuse.

Test local avec SDK simulé et fichiers fictifs :

    python3 -B -m unittest discover -s scripts -p 'test_verify_android_update.py'

Références Android : [signature et mises à jour](https://developer.android.com/studio/publish/app-signing),
[`apksigner`](https://developer.android.com/tools/apksigner),
[`versionCode`](https://developer.android.com/studio/publish/versioning).
