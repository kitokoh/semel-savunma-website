# Recette BD — Télécharger la bonne application (#98, P1)

Périmètre : `client/src/pages/client/apk-status.ts`, l'écran `/hesabim/mobil`
(`client/src/pages/client/ClientMobileApp.tsx`) et leurs tests. Aucun appareil
physique n'a été utilisé : **tous les résultats ci-dessous viennent de réponses
HTTP locales simulées** (route Playwright `route.fulfill` ou `apkStatus()` sur des
en-têtes fabriqués). Aucun APK réel n'a été téléchargé, installé ni vérifié.

## 1. Ce que l'écran interroge

- Sonde `HEAD /api/mobile/client/latest.apk` (même origine, sans cache).
- Le lien de téléchargement `download="semel-client.apk"` n'apparaît que si la
  sonde renvoie `200`, `Content-Type: application/vnd.android.package-archive`
  et un `Content-Length` entier strictement positif et sûr.
- Le paquet **Stock** (`/api/admin/mobile/latest.apk`, `semel-stock.apk`) n'est
  jamais proposé dans le portail client : il n'existe que dans
  `AdminDownloads` (`client/src/components/AndroidDownloads.tsx`), affiché côté
  administration.

## 2. Réponses simulées couvertes

| Réponse simulée | `apkStatus()` | Écran `/hesabim/mobil` | Lien APK Client |
| --- | --- | --- | --- |
| `401` session expirée | `login` | message « Reconnectez-vous… » | absent |
| `403` accès refusé | `denied` | message « Ce compte n'a pas accès… » | absent |
| `404` paquet non publié | `missing` | message « pas encore été publiée » | absent |
| `200` + `text/html` (page HTML avec code 200) | `error` | message d'erreur + bouton Réessayer | absent |
| `200` + type APK + `Content-Length: 0` (APK vide) | `error` | message d'erreur + bouton Réessayer | absent |
| `200` + type APK + `Content-Length: 1250000` (APK Client valide) | `ready`, 1 250 000 octets | message « prête à télécharger » + taille | présent, `semel-client.apk` |

Cas complémentaires vérifiés dans `apk-status.test.ts` : `206`, `302`, `500`,
`Content-Length` absent / négatif / décimal / en notation scientifique /
au-delà de `Number.MAX_SAFE_INTEGER`, en-tête d'accès sans code d'accès
correspondant, type APK en majuscules avec paramètre `charset`.

## 3. Tests et résultats (branche `qa/30-bd-apk-clients`)

### Vitest (node, jsdom absent)

```sh
node node_modules/vitest/vitest.mjs run \
  client/src/pages/client/apk-status.test.ts \
  client/src/pages/client/ClientMobileApp.test.tsx \
  client/src/pages/client/ClientNavigation.test.tsx
```

- `apk-status.test.ts` : 7 cas — type APK, HTML 200, vide, tailles invalides,
  401/403/404, statuts 206/302/500, en-têtes incohérents, APK Client 1,25 Mo.
- `ClientMobileApp.test.tsx` : 11 cas — état « checking » dans les six langues
  sans lien, lien masqué tant que la sonde n'est pas valide, liens de magasin
  filtrés, sonde unique `HEAD` vers l'URL Client, aucune mention Stock dans les
  six langues.
- `ClientNavigation.test.tsx` : 4 cas — menu client (dont `/hesabim/mobil`)
  identique dans les six langues, aucun raccourci Administration pour un client.
- Résultat : **3 fichiers, 22 tests réussis**.

### Recette navigateur (Playwright, Chromium sans interface)

```sh
node node_modules/vite/bin/vite.js build        # site compilé dans dist/public
cd e2e
npx --no-install playwright test apk-98.spec.ts --reporter=line
```

`e2e/apk-98.spec.ts` parcourt 12 configurations : **six langues** (tr, fr, en,
ar, ru, uk) × **deux largeurs** (360 px mobile, 1440 px ordinateur). Dans chaque
configuration, il simule le visiteur (redirigé vers `/login`, aucun lien APK ni
Stock), puis un compte client et six réponses de sonde (valide, 401, 403, 404,
vide, HTML), puis un compte administrateur.

Contrôles par configuration :

- `lang` et `dir` du document (`rtl` en arabe), police chargée ;
- aucun débordement horizontal (`scrollWidth - innerWidth <= 1`) à 360 et 1440 px ;
- libellés exacts attendus par langue pour chaque réponse simulée ;
- lien APK Client présent seulement en `ready`, avec `download="semel-client.apk"`,
  et **focalisable au clavier** (`focus()` puis `toBeFocused()`) ;
- aucun lien `a[href^="/api/admin/mobile/"]` (Stock) dans le portail client ;
- panneau des préférences de cookies : bouton dans le flux (non `fixed`),
  ouverture au clic, fermeture par `Échap` avec retour du focus ;
- côté administration, les deux liens existent (Stock et Client) avec leurs
  libellés traduits ;
- aucune erreur de page ni réponse réseau inattendue (requêtes externes bloquées).

Résultat : **12 tests réussis** (durée ≈ 2 min).

## 4. Limites et points de vigilance

- **Simulation uniquement** : aucune installation Android réelle, aucun contrôle
  de signature, aucune mise à niveau avec données hors ligne, aucun téléphone
  ou tablette testé. Ces points restent à faire lors de la recette sur appareil.
- Le serveur (`server/client-apk.ts`) n'a pas été modifié. Ses réponses sont
  exercées par `server/client-apk.test.ts` (Hono en mémoire, session et achat
  simulés, `MOBILE_CLIENT_APK_PATH` pointé sur `package.json` comme fichier
  fictif, jamais un APK) : 401 pour une session expirée, 403 pour un compte
  refusé (admin, client sans commande, rôle autre que `user`), 404 pour un
  paquet absent ou un chemin qui n'est pas un fichier, 200 avec type APK et
  `Content-Length` exact pour un paquet valide (HEAD sans corps).
- `e2e/node_modules` n'était pas installé (dépendances partagées, non
  réinstallées) ; la recette a utilisé un lien de jonction local vers le cache
  npx Playwright 1.66.1 déjà présent, non versionné (dossier ignoré par Git).
- Les captures françaises restent dans `e2e/test-results`, exclu de Git.
- Aucun envoi réel, aucun secret, aucun accès production, aucun push ni fusion.
