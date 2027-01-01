# Recette EI · #189 — Hero et catégories

Lot EI · branche `lot/ei-hero-parcours`, base commune `e74dfd3d`.
Aucun secret, aucune donnée réelle, aucune production, aucun envoi.

Périmètre touché : `e2e/hero-ei.spec.ts`, `e2e/playwright.ei.config.ts`,
`docs/recette-ei.md`. Aucun autre fichier, aucun fichier d'un autre lot.

## 1. Ce qui est vérifié

La bascule du Hero de l'accueil entre ses quatre présentations, les médias
propres à chaque emplacement, le mode de mouvement réduit et les liens
catalogue.

| Mode (`showcase.vehicles`) | Ce que l'accueil rend |
| --- | --- |
| `classic` | la bannière d'origine, rien d'autre |
| `interactive` | le véhicule interactif remplace la bannière |
| `both` | la bannière reste, un bouton ouvre le véhicule |
| `stacked` | la bannière, puis le véhicule plus bas (`#vehicle-focus`) |

Les choix par emplacement vivent dans `showcase.hero.slots` (clé distincte,
facultative) : le bloc `production` — le premier Hero — et chacune des six
tuiles de plateforme peuvent porter leur propre média, image ou vidéo.

Le test `e2e/hero-ei.spec.ts` simule **toutes** les réponses : `cms.publicSettings`,
`products.paged`, `products.categories`, les images (`/images/**`) et les vidéos
(`/videos/**`) sont interceptés par `page.route`. Aucune requête ne quitte le
poste, aucune base n'est touchée.

## 2. Méthode

```bash
cd e2e
npx playwright test --config playwright.ei.config.ts
```

La config `e2e/playwright.ei.config.ts` lance `vite preview` sur le site compilé
(`dist/public`, port 5195 par défaut, `SEMEL_EI_PORT` pour en changer) et
n'utilise que le fichier `hero-ei.spec.ts`. Elle est volontairement séparée de
`playwright.config.ts`, qui garde sa propre liste `testMatch`.

## 3. Scénarios du fichier de test

31 scénarios, regroupés en sept blocs.

### 3.1 Bascule des quatre modes

| Scénario | Attendu |
| --- | --- |
| `classic` | bannière visible, `h1` de la bannière, aucun explorateur, aucune bascule, aucun `#vehicle-focus` |
| `interactive` | `section[data-explorer="m60"]`, `h1` = « M60 / M48 », bannière absente |
| `both` | bannière + bouton `[data-open-hero]` ; clavier : Entrée ouvre, focus sur la fermeture, Entrée referme et rend le focus au bouton ; toucher : appui ouvre, appui sur « × » referme |
| `stacked` | bannière, puis `#vehicle-focus` contenant l'explorateur (`h2` = « M60 / M48 »), placé après la bannière dans le document |
| retour à `classic` | depuis `interactive`, les réglages publics relus (rechargement) : bannière seule, plus d'explorateur |

### 3.2 Médias propres à chaque emplacement

| Scénario | Attendu |
| --- | --- |
| image de production | `img[src="/images/ei-production.jpg"]` dans le Hero, plus de `hero-stage__frame` (les trois relais sont remplacés) |
| vidéo de production | `video[src]` + `poster`, `muted`, `loop`, `playsInline`, pas d'image de scène |
| média par tuile | M113 → son image ; HMMWV → sa vidéo et son poster ; les quatre autres gardent leur image par défaut |
| étanchéité | le média de production ne déborde pas sur les tuiles (la tuile M60 garde `/images/tank.jpg`) |

### 3.3 Mouvement réduit (`prefers-reduced-motion: reduce`)

| Scénario | Attendu |
| --- | --- |
| bannière classique | `animation-name: none` sur les relais, une seule image à opacité 1, bouton de pause atteignable au clavier (`aria-pressed` bascule) |
| vidéo de production | `video.paused === true`, muette, en boucle, `playsInline` |
| vidéo de tuile | non lancée |
| explorateur empilé | assemblage activable au clavier (Entrée), familles cliquables |

### 3.4 Liens catalogue

| Scénario | Attendu |
| --- | --- |
| les quatre modes | lien `main a[href="/urunler"]` visible, six cartes `a[href^="/urunler?kategori="]`, focus clavier + anneau ≥ 2 px, Entrée ouvre `/urunler?kategori=m113-a1-a2-a3-m577-a2-m901` |
| toucher 360 px | un seul appui sur la carte HMMWV ouvre `/urunler?kategori=hmmve` |
| explorateur interactif | lien « Explorer les pièces » vers `/urunler`, rameau de famille `m48a5-m60-molf` après sélection |

### 3.5 Arabe et turc

| Scénario | Attendu |
| --- | --- |
| arabe 1440 px | `html[dir="rtl"]`, titre RTL, contraste > 7:1 sur le voile sombre, bascule clavier + fermeture avec focus rendu, cartes alignées à droite |
| turc 1440 px | `html[lang="tr"]`, CTA « Kataloğu incele », `aria-label` « Görsel geçişleri duraklat » |
| turc + arabe 360 px | aucun débordement horizontal (`scrollWidth - clientWidth ≤ 1`) |

### 3.6 Échecs du modèle et de la vidéo

| Scénario | Attendu |
| --- | --- |
| image de production en 404 | repli sur `/images/hero-vehicle.jpg`, image décodée (`naturalWidth > 0`) |
| vidéo de production en 404 | la balise reste avec son `poster`, titre et lien catalogue visibles |
| vidéo illisible (en-tête mp4 tronqué) | `video.error.code > 0`, titre, CTA et carte de plateforme toujours là |
| vidéo en échec | le Hero reste une bannière classique : titre, CTA, bouton de mouvement (`aria-pressed="false"`) |
| modèle 3D en échec | `VehicleStudio` refusé au chargement : le repli illustratif (`button[data-assembly]`) prend la place et reste activable |

### 3.7 360 et 1440 px

| Scénario | Attendu |
| --- | --- |
| 1440 px, les quatre modes | pas de débordement horizontal |
| 360 px, les quatre modes | pas de débordement horizontal |
| 1440 px, `classic` | hauteur du Hero ≥ hauteur du viseur (900) |
| 360 px, `classic` | hauteur ≥ 740, bouton de pause entièrement dans la largeur |

## 4. Écarts reproductibles

Constats **du code lu**, pas d'une exécution : le poste de recette n'a ni
`node_modules` ni `dist/`, et la consigne interdit toute installation, tout
build et tout démarrage de serveur. Chaque point est reproductible sur une
copie du dépôt avec `pnpm install && pnpm build` puis le scénario nommé.

| # | Écart | Où | Reproduire |
| --- | --- | --- | --- |
| 1 | La vidéo du Hero classique n'est **jamais relancée** après « Reprendre » : le bouton ne fait que basculer `paused`, et l'effet qui appelle `play()` ne dépend que de `media.url` | `client/src/components/home/HomeHero.tsx` (ref du `<video>`, `onTogglePaused` dans `Home.tsx`) | `classic` + vidéo de production, cliquer pause puis lecture : `paused` reste vrai |
| 2 | En mouvement réduit, une vidéo de tuile n'est pas mise en pause après un redimensionnement : la lecture n'est conditionnée qu'au montage du nœud | `client/src/components/home/HomePlatforms.tsx` (ref du `<video>`) | `reducedMotion: reduce`, tuile avec vidéo, redimensionner : `paused` peut repasser à faux |
| 3 | Le média de production n'est appliqué qu'au Hero classique : en mode `interactive`, le véhicule remplace la bannière et le média n'est pas rendu (comportement attendu, mais à confirmer côté produit) | `client/src/pages/Home.tsx` (`replacesHero`) | `interactive` + `showcase.hero.slots.production.media` : aucun média affiché |
| 4 | Le clic sur le bouton de fermeture de la bascule n'est couvert par aucun test existant avant ce lot ; le focus rendu dépend d'un `useEffect` sur `showDiagram` | `client/src/pages/Home.tsx` (`switchHero`) | scénario « les deux » du présent fichier |

Les points 1 et 2 sont des écarts de comportement, pas des échecs de recette :
le mouvement réduit reste utilisable, mais la reprise de lecture d'une vidéo de
Hero ne fonctionne pas.

## 5. Ce qui reste à vérifier

- Exécuter `e2e/hero-ei.spec.ts` sur un poste avec `node_modules` et `dist/`
  (`pnpm install`, `pnpm build`, puis `npx playwright test --config
  playwright.ei.config.ts`). Aucun résultat d'exécution n'est rapporté ici.
- Confirmer les points 1 à 4 du tableau ci-dessus, en particulier la reprise de
  lecture d'une vidéo de Hero.
- Recette manuelle sur un vrai mobile (toucher réel, 360 px) et sur un lecteur
  d'écran pour le mode `both` en arabe.
- Vérifier l'enregistrement réel de `showcase.hero.slots` depuis Admin →
  Contenu → Hero (hors périmètre : l'écran admin n'est pas testé ici).
- Vérifier les médias réels de production (URLs définitives) : le test n'utilise
  que des adresses simulées.
