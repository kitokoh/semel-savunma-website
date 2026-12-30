# Recette #149 — Dimensions et codes-barres des étiquettes

Lot AD · dossier `D:/Codex-Semel/30-ad-impression` · branche `qa/30-ad-impression` ·
base `1ae16474`.

Environnement local, données **fictives** uniquement (NSN de test, référence longue
inventée, lettres turques), aucun secret, aucun client réel, aucun accès à la
production. Aucun courriel, push, fusion ni déploiement.

## 1. Périmètre

Le gabarit d'impression est `client/src/lib/catalogue-labels.ts` (`labelSvg`,
`code128Bars`, `printPage`, `resolveSize`). La recette porte sur :

- le format physique à 100 % (`width`/`height` en mm, `@page`, `viewBox`) ;
- la marge du code-barres (zone utile, bandeau de secours, module minimal) ;
- les débordements de texte (cadre, code-barres, logo) sur deux tailles :
  70×30 mm (`semel`) et 45×20 mm (`compact`), plus le modèle `technical` 90×40 mm ;
- les caractères turcs (`ĞŞİÇÖÜ ığşçöü`) et une référence longue dans les textes
  et dans le code-barres.

Corrections limitées à ce fichier ; aucun autre fichier de production modifié.

## 2. Constats avant correction

Mesures faites dans un navigateur réel (Edge 159, moteur Chromium, `getBBox()` sur
le SVG rendu), pas à l'œil sur une capture.

| Cas (données fictives) | Taille | Constat mesuré |
| --- | --- | --- |
| `semel-turc-long` | 70×30 | Texte des champs optionnels `LOT … · S/N … · LOC …` : bas à y=296,04 > cadre 291 → **débord hors cadre** ; code-barres de 59 caractères : 370 unités de large (x 40→410), sur les lignes de texte |
| `compact-turc-long` | 45×20 | Même débord (bas 296,04) |
| `technical-turc-long` | 90×40 | `NCAGE TN127` (y 195,7–236,1) **sur le code-barres** (y 196–218, aire 2 486 u²) ; code technique `SEM-…` aussi sur les barres (aire 1 277 u²) ; champs optionnels hors cadre |
| `technical-turc-marge` (marge 4 mm) | 90×40 | `NCAGE TN127` toujours sur le code-barres (aire 807 u²) ; le code-barres restait à x=40 alors que le cadre est à x=21 |

Cause : le code-barres était posé en dur à `translate(40,196)` avec une échelle
fixe 0,55, sans tenir compte de la marge, de la largeur disponible ni de la
hauteur du bandeau ; les textes n'étaient pas ajustés à la zone utile et rien
ne garantissait leur hauteur (accents, majuscules turques).

## 3. Correction appliquée (gabarit seulement)

- **Zone utile** calculée depuis le cadre et la marge : `16..684 × 16..284`,
  resserrée par `marginMm` (bornée comme avant à un quart du petit côté).
- **Code-barres** : part de `usable.left`, hauteur 22 unités, posé **au-dessus**
  du bandeau des champs optionnels (hauteur 22) ; largeur = modules × échelle,
  échelle = largeur disponible / modules, plafonnée à 0,55 ; le module ne descend
  pas sous 0,3 unité (0,03 mm à 70 mm de large) — en dessous le code n'est pas
  tracé plutôt que de déborder. La zone QR (100 unités) est réservée à droite.
- **Bandeau blanc de secours** sous le code-barres et les champs : les glyphes
  plus hauts que prévu (accents, `ĞŞİÇÖÜ`, `ş`) restent lisibles au lieu de
  tomber sur les barres ou hors de l'étiquette. En modèle `technical`, `NCAGE`
  reste à y 228 (au-dessus du code-barres), le code-barres se place entre
  `NCAGE` et le titre (y 242..264), et le bandeau ne couvre que la hauteur des
  barres pour ne pas effacer le titre.
- **Textes** : l'identité (`NSN …` ou code), le titre (`technical`) et les champs
  optionnels reçoivent `textLength` + `lengthAdjust="spacingAndGlyphs"` dès que
  leur largeur estimée dépasse la zone ; le titre vide n'est plus rendu.
- **Code 128** : `code128Modules` (11 modules par symbole + arrêt 13) et
  `barcodeText` (ASCII imprimable 32–126) exportés ; les caractères non ASCII
  restent dans les textes mais pas dans le code-barres.
- Inchangés : `resolveSize` (bornes 20–300 mm, arrondi, taille incomplète →
  gabarit), `printPage` (`@page size Wmm Hmm; margin:0`, titre du document),
  l'échappement XML, l'API publique (`labelSvg`, `printPage`, `outputLabel`,
  `layouts`, `resolveSize`, `code128Bars`).

## 4. Tests ajoutés

`client/src/lib/catalogue-labels-geometry.test.ts` (dédié, 9 cas) :

- taille en mm des trois gabarits et `@page` aligné sur une taille personnalisée ;
- pour 70×30 et 45×20 : code-barres dans le cadre avec marge intérieure ≥ 4 unités,
  échelle ≥ 0,3, bandeau blanc couvrant la hauteur des barres, textes dans la
  zone utile, textes turcs conservés, ajustement `textLength` des textes longs ;
- modèle `technical` : `NCAGE` au-dessus du code-barres, bandeau couvrant ;
- Code 128 : largeur en modules, caractères non imprimables retirés du code-barres
  mais gardés dans les textes.

Tests existants conservés et rejoués : `client/src/lib/catalogue-labels.test.ts`
(15 cas) et `server/catalogue-studio.test.ts` (8 cas).

## 5. Résultats

| Test | Résultat |
| --- | --- |
| `npx vitest run client/src/lib/catalogue-labels.test.ts client/src/lib/catalogue-labels-geometry.test.ts server/catalogue-studio.test.ts` | 3 fichiers, 32 cas, tous verts (commande locale ciblée, un seul processus) |
| Rendu réel Edge 159 des 10 étiquettes fictives | voir §6 |
| Page imprimée en PDF (Edge headless, sans en-tête ni pied) | 70×30 → 69,85×29,97 mm ; 90×40 → 90,00×39,88 mm (arrondi au point PostScript près) |

`server/catalogue-studio.test.ts` exige deux fichiers suivis absents de la copie
partielle, récupérés tels quels depuis la révision de base `1ae16474` :
`catalogue/2520-01-067-8933/semel-2520-01-067-8933.webp` et
`client/public/images/logo-semel.png` (+ `logo-semel-mark.png`).

## 6. Mesures après correction (navigateur réel)

Reproduit par les scripts jetables de `.qa-ad-149/` (non commités) :
`matrix2.mjs` → `.qa-ad-149/rapport-apres.json`.

| Cas | Taille | Cadre | Barres | Code-barres x | Débordements |
| --- | --- | --- | --- | --- | --- |
| `semel-court` | 70×30 | 9 | 0 | — | aucun |
| `semel-turc-long` | 70×30 | 9 | 229 | 16 → 476,9 (bas 262) | aucun |
| `semel-turc-marge` (4 mm) | 70×30 | 21 | 43 | 25 → 110,8 (bas 275) | aucun |
| `compact-court` | 45×20 | 9 | 0 | — | aucun |
| `compact-turc-long` | 45×20 | 9 | 229 | 16 → 476,9 (bas 262) | aucun |
| `compact-turc-marge` (4 mm) | 45×20 | 21 | 43 | 25 → 110,8 (bas 275) | aucun |
| `technical-court` | 90×40 | 9 | 0 | — | aucun |
| `technical-turc-long` | 90×40 | 9 | 229 | 16 → 476,9 (bas 264) | aucun |
| `technical-turc-marge` (4 mm) | 90×40 | 21 | 43 | 25 → 110,8 (bas 255) | aucun |
| `semel-sans-nsn` | 70×30 | 9 | 43 | 16 → 101,8 (bas 284) | aucun |

Lecture : le code-barres part du bord utile gauche (16, ou 25 avec une marge de
4 mm), se cale au-dessus du bandeau des champs optionnels (ou entre `NCAGE` et
le titre en modèle technique), et reste sous le bord utile droit (684). Le
texte blanc qui touche les barres est couvert par le bandeau blanc de secours
(`y 240..284`, ou `242..264` en technique) : aucune zone non couverte mesurée.

Limite du code-barres long : avec la référence de 59 caractères, 229 modules
occupent 460,9 unités (échelle 0,55) et restent dans la zone utile ; un code
plus long verrait son échelle réduite, et en dessous de 0,3 unité par module
il ne serait plus tracé du tout (voir §7).

## 7. Points non démontrés

- **Aucune lecture physique** : pas de scanner, pas de téléphone, pas
  d'imprimante dans ce lot. Le code 128 est vérifié par sa géométrie et sa
  table, jamais par décodage optique. Une étiquette imprimée à 100 % puis lue
  au scanner (mobile_scanner, Code 128) reste à faire.
- **Module physique** : le gabarit garde le même `viewBox` 700×300 pour toutes
  les tailles ; à 70 mm de large un module vaut 0,1 × échelle ≈ 0,055 mm et à
  45 mm ≈ 0,035 mm, très en dessous du minimum usuel de 0,25 mm. Ce point est
  antérieur au lot (échelle 0,55 fixe) et n'est pas corrigé ici : un code-barres
  long ne sera pas scannable à ces tailles sans changer le viewBox ou la taille
  physique. À trancher.
- **Seuil de tracé** : sous 0,3 unité de viewBox par module (0,03 mm à 70 mm),
  le code-barres n'est pas tracé ; ce cas n'est pas exercé par les 10 cas de la
  recette (le plus long est à 229 modules, échelle 0,55).
- **Police** : mesures faites avec Arial (substitution système) ; le rendu réel
  d'impression (pilote, marge non imprimable, papier) n'est pas testé. La marge
  du code-barres (zone blanche à gauche/droite) n'est pas garantie au-delà de
  4 unités de viewBox ; aucune exigence de « quiet zone » de 10 modules n'est
  implémentée.
- **QR** : le carré QR reste un pavé « QR » décoratif (inchangé), non scannable.
- **`lengthAdjust`** : le navigateur réduit l'espacement des glyphes ; sur des
  textes très longs le rendu réel peut rester dense (vérifié sans débord, pas
  pour la lisibilité).
- **Autres navigateurs / moteurs** (Firefox, Safari, impression directe depuis
  l'iframe de `outputLabel`) non rejoués.
- **Tests d'interface** (`CatalogueStudio.tsx`) non exercés : la recette porte
  sur le gabarit et la page imprimée.
