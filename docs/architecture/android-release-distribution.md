# Distribution Android : GitHub Releases, VDS et voie Firebase test

Référence : issue #163 (parent #158). Ce document décrit la préparation des
prochaines versions **sans modifier la release en cours ni la signature
durable**. Aucun secret, certificat ni fichier de clé n'est écrit ici.

## 1. Ce qui existe déjà et ne change pas

| Élément | Où | Rôle |
|---|---|---|
| Compilation des deux APK | `.github/workflows/ci.yml` → `build-android` | Stock et Client, `versionCode = github.run_number` |
| Signature isolée | `sign-android` + `scripts/sign-android.sh` | Certificats épinglés par application |
| Publication des assets | `publish-android-release-assets` + `scripts/publish-android-release-assets.sh` | Paire + manifeste SHA-256 sur la GitHub Release |
| Déploiement VDS | `deploy-vps` + `scripts/activate-release.sh` | Bascule atomique des deux liens `latest*.apk` |
| Manifestes publics | `scripts/android_manifests.py` | `/mobile-updates/v1/{stock,client}.json` |
| Rétention | `scripts/plan-semel-retention.py` | Inventaire en lecture seule |

Rappels de garde-fous, tous déjà en place :

- un **merge ne crée pas de release** et un **upload ne déploie pas le site** :
  `publish_mobile_assets` et `deploy_production` sont deux entrées distinctes
  de `workflow_dispatch`, sur un tag `vAAAA.MM.JJ-N` publié issu de `main` ;
- la paire est publiée **atomiquement** : le manifeste `semel-android-<tag>.sha256`
  est envoyé en dernier et sert de marqueur de complétion ; un asset déjà
  présent doit être identique octet pour octet, sinon l'upload échoue ;
- aucun APK seul n'est publié si l'autre échoue (`sign-android` vérifie les
  deux avant de sceller) ;
- les secrets de signature restent dans l'environnement GitHub
  `semel-android-signing` ; rien n'est écrit dans le dépôt, les issues ou les logs.

## 2. Assets GitHub Releases

### 2.1 Ce que porte une release

Sur un tag `vAAAA.MM.JJ-N` explicitement publié (ni brouillon, ni préversion) :

- `semel-stock-<tag>.apk`
- `semel-client-<tag>.apk`
- `semel-android-<tag>.sha256` (marqueur de complétion)

### 2.2 Contrôles à faire sur les assets téléchargés

Depuis un poste de confiance, avec un dossier Build Tools Android épinglé :

```bash
gh release download vAAAA.MM.JJ-N --pattern 'semel-*' --dir /tmp/semel-assets
cd /tmp/semel-assets && sha256sum --check semel-android-vAAAA.MM.JJ-N.sha256

# Identité et certificat de chaque APK
aapt2 dump badging semel-stock-vAAAA.MM.JJ-N.apk | head -1
apksigner verify -Werr --print-certs semel-stock-vAAAA.MM.JJ-N.apk
aapt2 dump badging semel-client-vAAAA.MM.JJ-N.apk | head -1
apksigner verify -Werr --print-certs semel-client-vAAAA.MM.JJ-N.apk
```

Attendu :

| Application | Paquet | Certificat SHA-256 |
|---|---|---|
| Stock | `com.semelsavunma.semel_stock` | `b294fb8c951b1ceb8117432c91a6739a0b67b5eb6afdc553174098bcfad3ca51` |
| Client | `com.semelsavunma.client` | `c9c71cd741616d5f2e8e6b7263e98cb5ba87d51c38131bd4818fe0885a72df35` |

Le `versionCode` doit être **strictement supérieur** à celui de la paire
active sur le VDS. Le contrôle hors ligne équivalent est
`scripts/verify-android-update.py` (voir `docs/architecture/android-update-continuity.md`).

### 2.3 Dépôt public → dépôt privé

Aujourd'hui le dépôt est public : un asset de release est téléchargeable par
n'importe qui via `https://github.com/<owner>/<repo>/releases/download/<tag>/<fichier>`.

**Si le dépôt passe en privé**, ces URL renvoient 404 pour un visiteur non
authentifié. Conséquences à retenir :

- **ne jamais** utiliser un lien GitHub Release comme source de téléchargement
  pour un client anonyme ou pour l'application elle-même ;
- la source de téléchargement de production reste le VDS
  (`/api/mobile/client/latest.apk`, `/api/admin/mobile/latest.apk`) ;
- les assets GitHub Releases servent d'**archive longue durée** et de source de
  vérification pour l'équipe, pas de CDN public ;
- le contrôle de disponibilité du conteneur et les manifestes
  `/mobile-updates/v1/*.json` ne pointent pas vers GitHub et ne sont pas
  affectés.

## 3. Rétention sur le VDS

`scripts/activate-release.sh` écrit la paire sous
`/opt/semel/downloads/mobile/releases/<sha>.apk` et `<sha>-client.apk`, puis
bascule les deux liens symboliques `latest.apk` / `latest-client.apk` de façon
atomique (`.next` puis `mv -Tf`), avec restauration des liens précédents si
l'étape échoue.

Règle de conservation (voir `docs/architecture/semel-docker-retention.md`) :
garder la **paire active et les deux dernières paires vérifiées** pour le
téléchargement et le retour arrière. `scripts/plan-semel-retention.py` est un
inventaire **en lecture seule** : il ne supprime rien. Toute suppression reste
une décision explicite du propriétaire, après comparaison des fichiers
(empreintes) et des health checks.

## 4. Voie Firebase App Distribution (testeurs internes)

Objectif : un canal de test **séparé** de la distribution de production, sans
toucher aux liens `latest*.apk` ni aux manifestes publics.

### 4.1 Prérequis (à créer une fois, hors dépôt)

Dans la console Firebase du projet déjà utilisé par les deux applications
Android :

1. activer **App Distribution** ;
2. créer un groupe de testeurs interne (par exemple `semel-interne`) ;
3. créer un compte de service dédié à la CI, avec le rôle
   *Firebase App Distribution Admin*.

Secrets GitHub à ajouter (environnement `semel-android-signing` ou un
environnement dédié `semel-android-test`) :

| Secret | Contenu |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT_JSON` | JSON du compte de service (base64) |
| `FIREBASE_APP_ID_STOCK` | App ID Firebase de `com.semelsavunma.semel_stock` |
| `FIREBASE_APP_ID_CLIENT` | App ID Firebase de `com.semelsavunma.client` |
| `FIREBASE_TESTER_GROUPS` | Groupes de testeurs, séparés par des virgules |

### 4.2 Déclenchement

Le job `firebase-app-distribution` du workflow CI est **manuel uniquement** :
`workflow_dispatch` sur un tag de release, avec l'entrée
`publish_firebase_testers=true`. Il réutilise la paire signée déjà produite
par `sign-android` (aucune reconstruction, aucune nouvelle signature) et
n'écrit rien sur le VDS.

### 4.3 Durée de vie

Les builds distribués par Firebase App Distribution **expirent après 150
jours**. L'archive longue durée reste la GitHub Release : ne pas s'appuyer sur
Firebase pour conserver une version.

## 5. Recette avant clôture de #163

- [ ] Installer la paire depuis la GitHub Release sur un téléphone pilote ;
      vérifier `versionCode`, certificat et mise à jour sur place.
- [ ] Télécharger depuis le VDS (Stock en admin, Client en compte client) et
      comparer les empreintes avec les assets de la release.
- [ ] Simuler un retour arrière : basculer sur la paire précédente et vérifier
      que les deux liens restent cohérents.
- [ ] Vérifier qu'un dépôt privé ne casse aucun téléchargement de production.
- [ ] Envoyer une build au groupe de testeurs Firebase et vérifier qu'elle
      n'apparaît pas dans les liens de production.
