# Recette ED · #74 et #78 — mise à jour des deux APK

Lot ED · branche `lot/ed-mise-a-jour-mobile`, base `854f791e95d6f93a56f92c452f37d391be87e2c5`.
Travail local uniquement : aucun téléchargement, aucune signature, aucune
modification du workflow, aucun envoi, aucune donnée client, aucun secret.

## 1. Périmètre livré

| Fichier | Rôle |
|---|---|
| `scripts/qa-apk-ed.mjs` | Comparaison hors ligne des deux applications sur manifestes fictifs |
| `scripts/qa-apk-ed.test.mjs` | Neuf cas de validation |
| `docs/recette-ed.md` | Cette fiche |

Les fonctions existantes sont lues sans modification : `mobile/lib/app_update_policy.dart`
(règle de décision), `scripts/android_manifests.py` (les quatre champs publics et
les deux empreintes), `scripts/verify-android-update.py` et
`scripts/check-retained-apks.py` (garde-fous de publication). Aucun fichier commun
n'est modifié : le script ne s'ajoute à la CI que si le PM le décide (raccordement
possible : un appel `node --test scripts/qa-apk-ed.test.mjs` à côté des autres
tests `node --test` du workflow, et la ligne de commande ci-dessous dans la recette
lourde).

## 2. Ce que le script compare

Pour chaque application (Semel Stock, Semel Client), à partir de manifestes
fictifs :

- **identifiant Android** (`com.semelsavunma.semel_stock` / `com.semelsavunma.client`) ;
- **version installée** (`installed.versionCode`) ;
- **version proposée** (`manifest.versionCode`) et version attendue de la paire
  publiée vérifiée ;
- **empreinte de signature** (`signerSha256`) installée, proposée, et empreinte
  épinglée de la variante ;
- **mouvements hors ligne** (nombre en attente et nombre refusé).

La décision reprend exactement `evaluateAppUpdate` :

| Situation | Statut | Décision |
|---|---|---|
| Même paquet, même certificat, version proposée plus récente | `available` | `mise-a-jour-proposee` |
| Même paquet, même certificat, version égale ou plus ancienne | `current` | `a-jour` |
| Manifeste d'un autre paquet (paire mélangée) | `incompatible` | `paire-melangee` |
| Empreinte de signature différente ou non épinglée | `incompatible` | `signature-differente` |
| Manifeste lu différent de la paire publiée attendue | `available` ou `current` | `manifeste-en-cache` |
| Compte sans accès requis (Stock : magasin, Client : client) | — | `compte-en-attente` |
| Mouvements en attente ou refusés sur le téléphone | — | `mouvements-en-attente` |
| Manifeste absent, mal formé, schéma ≠ 1, version hors bornes | `unavailable` | `manifeste-absent` / `manifeste-invalide` |

L'ordre des priorités est celui du diagnostic : paire mélangée, signature,
compte, mouvements hors ligne, cache du manifeste, puis proposition. Un
mouvement en attente n'est jamais masqué par une mise à jour disponible.

### Diagnostic et conduite à tenir

- **Signature différente** — le manifeste propose un APK signé par un autre
  certificat que l'application installée. La mise à niveau Android est impossible
  sans perte de données : *ne pas désinstaller, ne pas effacer les données*,
  transmettre le cas au responsable de livraison. Le message ne demande jamais de
  désinstaller.
- **Ancien manifeste encore en cache** — le manifeste lu ne correspond pas à la
  paire publiée vérifiée : ne rien installer, faire revalider le cache du
  manifeste, puis relancer la vérification hors ligne.
- **Mouvements hors ligne** — synchroniser ou traiter les mouvements avant toute
  mise à jour ; la désinstallation effacerait les mouvements non synchronisés.
- **Compte en attente** — ne rien installer tant que l'accès n'est pas ouvert
  (administration pour Stock, compte client pour Client).

## 3. Tests exécutés

Depuis la racine du dossier ED :

```sh
node --test scripts/qa-apk-ed.test.mjs
```

Résultat : **9 tests, 9 passés, 0 échec** (Node v26.14.0, sans dépendance
installée dans le dossier — le script n'utilise que `node:fs`, `node:path` et
`node:assert`).

Tests Flutter de mise à jour, relancés dans `mobile/` après
`flutter pub get --offline` (cache pub local, aucun téléchargement) :

```sh
flutter test --no-pub test/app_update_policy_test.dart   # 6/6 passés
flutter test --no-pub test/update_download_test.dart     # 4/4 passés
```

Flutter 3.50.2 / Dart 3.14.2, Windows ; le lanceur `flutter` exige
`powershell.exe` dans le `PATH` (le shim `pwsh` du profil n'est pas un
exécutable valide).

Cas couverts :

1. paire cohérente — les deux applications proposent la version suivante ;
2. version plus ancienne installée — rien à proposer (`a-jour`) ;
3. paire mélangée — le manifeste de l'autre application est refusé
   (`paire-melangee`) ;
4. signature modifiée — refus, interdiction de désinstallation ;
5. ancien manifeste en cache — distingué d'une mise à jour ;
6. compte encore en attente — aucune proposition ;
7. mouvements hors ligne — prioritaires sur la mise à jour ;
8. manifestes absents, mal formés ou d'un autre paquet — refus sans proposition ;
9. identifiants distincts et empreinte attendue de la variante.

Commande de contrôle sur un scénario fictif (fichier JSON à fournir) :

```sh
node scripts/qa-apk-ed.mjs --scenario <scenario-fictif.json>
node scripts/qa-apk-ed.mjs --scenario <scenario-fictif.json> --out docs/qualite-apk-ed
```

Le rapport ne contient ni chemin, ni jeton, ni adresse de compte : uniquement
les identifiants publics, les versions, les décisions et les conseils.

### Tests ignorés et limites

- Les tests Flutter de mise à jour ont été relancés après `flutter pub get
  --offline` (cache pub local, aucun téléchargement réseau) :
  `test/app_update_policy_test.dart` 6/6 passés, `test/update_download_test.dart`
  4/4 passés. Le script reproduit la règle Dart en JavaScript et ne la remplace
  pas : la recette lourde centralisée garde `flutter test` sur les deux variantes.
- Aucun APK réel n'a été lu ni vérifié (pas de `apksigner`, pas de `aapt2` ici).
- Aucun clavier, aucune mesure d'écran, aucune capture : ces contrôles sont
  décrits en partie 4 pour l'appareil.
- Les scénarios sont fictifs ; les empreintes épinglées sont celles, publiques,
  de `scripts/android_manifests.py`.

## 4. Manipulation sur appareil (à faire, distincte des tests)

Cette partie n'est pas exécutée par le script. Elle se fait sur téléphone réel,
avec un compte de test, sans donnée client, et sans envoyer de capture non
anonymisée.

### 4.1 Préparation

1. Relever sur chaque appareil : identifiant de l'application, version installée,
   empreinte du certificat (Stock et Client séparément).
2. Vérifier que le manifeste public lu correspond à la paire publiée attendue
   (`schema`, `package`, `versionCode`, `signerSha256`).
3. Relever le nombre de mouvements en attente sur l'appareil.

### 4.2 Parcours

| # | Cas | Attendu |
|---|---|---|
| 1 | Paire cohérente, même certificat, version proposée plus récente | Proposition affichée, téléchargement et confirmation Android, application conservée |
| 2 | Version proposée égale ou plus ancienne | Aucune proposition, message « à jour » |
| 3 | Manifeste d'une autre application | Refus explicite, aucune installation, aucun message de désinstallation |
| 4 | Signature différente | Refus explicite, message « ne pas désinstaller », cas transmis au responsable de livraison |
| 5 | Ancien manifeste encore en cache | Aucune installation, message invitant à revalider le cache |
| 6 | Compte encore en attente | Aucune proposition, message d'accès |
| 7 | Mouvements hors ligne en attente | Synchronisation proposée avant la mise à jour |
| 8 | Refus de l'installation par Android | Application et données conservées, message de nouvelle tentative |

### 4.3 Clavier, écrans et langues

- Écran étroit **360 px** : bandeau hors-ligne, carte de mise à jour, boutons de
  synchronisation, dialogue d'installation ; clavier ouvert sur le champ de
  quantité et de recherche.
- Écran large **1440 px** : même contenu, aucune troncature ni débordement.
- Langues **FR, TR, EN, AR, RU, UK** : libellés de mise à jour, messages de
  refus, bandeau hors-ligne ; en arabe, vérifier le sens de lecture (RTL) du
  dialogue et des boutons. Le mobile prend en charge fr, en, tr et uk ; ar et ru
  se vérifient sur les écrans web partagés et sur le rendu des messages
  système.
- Grand clavier et police agrandie : le dialogue reste lisible et actionnable.

### 4.4 Preuves anonymisées attendues

- Identifiants publics et versions (sans numéro de série ni compte).
- Décision rendue par le script pour le scénario rejoué.
- Capture anonymisée de l'écran de mise à jour à 360 et 1440 px, en FR et AR.
- Mention de l'appareil et de la version Android, sans nom d'utilisateur.

## 5. Ce qui n'est pas fait

Aucun push, aucune fusion, aucune publication, aucune suppression de branche :
la revue finale et le push groupé sont réservés au PM. Aucune clé, aucun
téléchargement d'APK, aucune signature, aucune modification du workflow.
