# Inspiration de wbparts.com pour le site Semel Savunma

Relecture des pages publiques de wbparts.com le 25 décembre 2026 (accueil,
`directory.cfm`, `cage-lookup.cfm`, `compare.cfm`, `faq.cfm`, une page RFQ
`/rfq/<NSN>.html` et une page de recherche `search.cfm?q=<P/N>`).
Ce document ne change rien au site : c'est une liste de propositions.

## Ce que fait wbparts.com

- Recherche unique en haut de chaque page (« Search over 19 million available
  part numbers ») qui accepte un NSN ou un P/N. Si le résultat est unique, le
  site ouvre directement la fiche du NSN, sans page de liste.
- Fiche NSN (`/rfq/<NSN>.html`) : nom, NSN, P/N associés, description,
  groupe FSG, galerie « Drawings & Photos », historique des demandes,
  tableau « Cross Reference » (Part Number, Cage Code, Manufacturer),
  caractéristiques techniques, « Related Products », bloc « Request a Quote ».
- Tableau de recherche : colonnes Part Number, NSN, Description, FSCG Title
  et case « Compare NSNs » pour cocher plusieurs lignes.
- Outils : « NSN Compare » (comparaison côte à côte), « Cage Code Lookup »
  (annuaire des cages : code, société, pays, État, type), « Part Directories »
  (78 groupes FSG et 645 classes FSC).
- Confiance : certifications ISO-9001, AS-9120, ASA-100, mission, valeurs,
  témoignages clients, FAQ, numéro de téléphone visible dans l'en-tête.

## Idées pour notre site

| Priorité | Idée reprise de WBParts | Situation actuelle | Fichiers concernés |
|---|---|---|---|
| 1 | Résultat unique → ouverture directe de la fiche | La recherche `/urunler?q=…` affiche toujours la liste | `client/src/pages/Products.tsx`, `server/routers.ts` |
| 1 | Adresse `/nsn/<NSN>` qui redirige vers `/urun/<code>` (et `/rfq/<NSN>.html` en alias) | Seule l'adresse `/urun/<code>` existe | `client/src/App.tsx`, serveur SEO |
| 1 | Bloc « Cross Reference » : P/N, cage, fabricant | Colonne `alternates` (2 527 fiches) et attributs (1 311 fiches) non présentés en tableau | `client/src/pages/ProductDetail.tsx` |
| 1 | Galerie multi-photos « Drawings & Photos » | Galerie déjà prévue côté CMS (`produit-<code>`), à activer quand une fiche a plusieurs photos | `ProductDetail.tsx`, `components/GalleryFiles.tsx` |
| 2 | Comparateur de fiches (2 à 6) avec cases à cocher | Inexistant | `Products.tsx`, nouvelle route |
| 2 | Annuaire FSG/FSC généré depuis le préfixe NSN des fiches actives | Inexistant (seulement 6 familles techniques) | serveur + page dédiée |
| 2 | Bloc « Related Products » par NSN voisin (même FSC) | « related » existe déjà, à compléter par le code FSC | `server/db.ts`, `ProductDetail.tsx` |
| 3 | Annuaire cage code (code, société, pays) | Données partielles dans certains attributs | import + page dédiée |
| 3 | Bandeau de confiance (certifications, services) sur l'accueil | À vérifier selon les documents réels de Semel | `client/src/pages/Home.tsx` |

## Règles à garder

- Ne reprendre ni texte, ni photo, ni logo de wbparts.com sans accord écrit.
  Les photos WBParts portent la mention « Image © WBParts, Inc. ».
- Les idées d'interface sont libres à réutiliser ; les données et visuels ne
  le sont pas.
- Tout nouveau contenu doit rester vrai pour Semel Savunma (ne pas afficher
  de certification ou de chiffre non vérifié).
