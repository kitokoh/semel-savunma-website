# Vérification des mises à jour depuis SEMEL Stock et Client

Le contrôle est manuel : **Paramètres → Vérifier les mises à jour** dans Stock,
et **Version de l’application → Vérifier les mises à jour** dans Client. Il ne
charge jamais un APK, ne transfère aucun identifiant de session et ne demande
aucune permission d’installation. Android fournit le nom de paquet, la
version numérique et l’empreinte SHA-256 du certificat actuel sur l’appareil.
L’empreinte locale ne quitte pas le téléphone. Les installations à signataires
multiples ou non identifiables ne bénéficient pas de ce contrôle.

Les seules métadonnées attendues sont deux fichiers JSON HTTPS, au plus 4 Kio,
sur l’origine canonique :

- `https://semelsavunma.com.tr/mobile-updates/v1/stock.json`
- `https://semelsavunma.com.tr/mobile-updates/v1/client.json`

Ils ne sont **ni publiés ni servis par ce lot** : tant qu’aucune métadonnée
valide n’est disponible, l’appli indique qu’aucune mise à jour n’a pu être
vérifiée. Les redirections de métadonnées sont refusées. La version web et
les en-têtes des téléchargements existants ne prouvent pas la version Android.
Exemple de forme, sans signer ni version de production :

    {"schema":1,"package":"com.semelsavunma.client","versionCode":12,"signerSha256":"<64 hex minuscules>"}

Après validation exacte du paquet, du certificat et d’un versionCode plus
élevé, un clic explicite ouvre uniquement le téléchargement HTTPS officiel
préexistant du produit dans le navigateur. S’il n’existe pas de session web, il
faut se connecter au site dans le navigateur puis réessayer ; aucun cookie natif
n’est transmis. L’OS effectue la vérification de signature finale lors d’une
mise à jour. Le bouton n’est ni un installeur automatique, ni une preuve que
le navigateur a effectivement reçu le binaire annoncé.

Ne publier des métadonnées que pour les binaires effectivement placés derrière
les liens officiels, après validation indépendante de la continuité de
signature et des versionCode, par les outils Android officiels. L’état absent
doit rester le défaut. Toute incohérence entre le binaire, le manifeste et
l’activation du lien doit retirer ou empêcher la publication des métadonnées.
Ne pas construire ces fichiers depuis la version web ou depuis les seules
compilations d’un runner. Rien ne modifie l’historique ni les liens APK ici.
Un déploiement soumis séparément doit tester les deux appareils de test, dont
au moins une génération précédemment distribuée, sans désinstallation ou perte
de session, avec retour disparaissant en cas d’échec du manifeste.

Répétition de la politique, avec métadonnées entièrement fictives :

    dart mobile/tool/check_app_update_policy.dart

Ce test autonome ne compile ni l’interface Flutter ni le pont Android et ne
produit pas d’APK.
