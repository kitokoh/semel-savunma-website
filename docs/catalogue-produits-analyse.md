# Catalogue produits — état des lieux et plan

Date : 16 décembre 2026 · Périmètre : vitrine (`client/`), application mobile stock (`mobile/`), serveur (`server/`, `drizzle/`)

## 1. Ce qui existe déjà

| Besoin exprimé | Où c'est aujourd'hui | État |
|---|---|---|
| Catalogue vitrine lisible, filtrable, traduit (fr/en/ar/ru/uk + tr) | `client/src/pages/Products.tsx`, `ProductDetail.tsx`, `server/produit-localise.ts` | En place, lexique de terminologie + panneau qualité admin |
| Recherche vitrine (terme, catégorie, plateforme) | `productsRouter` (pagination 24) | En place |
| Fiche produit admin (création, modification, médias) | `client/src/pages/admin/AdminProducts.tsx`, `inventory.saveProduct`, `inventory.attachMedia` | En place |
| Photo / vidéo depuis le téléphone pour illustrer un produit | `mobile/lib/catalog.dart` (`image_picker` caméra + galerie, ≤ 8 Mio) | En place |
| Stock réel (lots, numéros de série, emplacements, mouvements) | `inventory_balances`, `inventory_movements`, `inventory.record` (ouverture, réception, production, transfert, sortie, ajustement, retour) | En place côté magasin |
| Lecture de codes-barres / QR à la caméra | `mobile_scanner` dans l'app mobile ; `barcode` pour générer les étiquettes | En place côté magasin |
| Demande / devis client sur un produit | `client/src/pages/client/ClientRequests.tsx`, `NewOrder.tsx` | En place (compte client) |

## 2. Les manques réels

### 2.1 Vitrine et application client

1. **Aucune visibilité du stock côté client.** Le client ne sait pas si la pièce est disponible : `products` n'expose pas de quantité, et c'est volontaire (le stock est interne). Il manque une **disponibilité dérivée**, non chiffrée : `en_stock` / `sur_commande` / `epuise`, calculée depuis `inventory_balances`, jamais la quantité exacte.
2. **La demande n'est pas à un clic depuis la fiche produit.** Elle passe par un formulaire de devis séparé. Il faut un bouton « Demander ce produit » qui pré-remplit la référence (code, NSN, P/N) et la quantité.
3. **Pas de code-barres sur la fiche vitrine.** Un client qui a la pièce en main ne peut pas la retrouver : la référence NSN / P/N est affichée mais non scannable.

### 2.2 Application mobile

4. **Le catalogue mobile ne montre pas le stock.** `Catalog` (`mobile/lib/catalog.dart`) liste code + libellé seulement. Aucun badge de disponibilité, aucun tri « disponibles d'abord », aucun filtre.
5. **Pas de recherche par code-barres dans le catalogue.** Le scanner est utilisé pour les mouvements, pas pour retrouver une fiche par NSN ou code stock.
6. **Aucune création de produit par scan.** Le flux souhaité — scanner le code d'une pièce reçue, créer la fiche, enregistrer l'entrée — n'existe pas : `ProductPage` demande une saisie manuelle complète.
7. **Pas de quantité sur la ligne de catalogue**, donc pas de moyen de vérifier avant de saisir un mouvement.

### 2.3 Administration

8. **Le catalogue admin n'a pas de vue stock.** `AdminProducts` gère la fiche ; les quantités sont dans un écran distinct (résumé magasin). Il faut une colonne « stock » et un filtre « ruptures ».
9. **Pas de génération d'étiquette par produit.** L'impression existe côté mobile, mais pas depuis la fiche admin pour réimprimer un code-barres.
10. **Pas de vue des mouvements par produit.** `inventory.movements` liste les 50 derniers mouvements globaux ; la fiche produit ne montre pas son historique.

## 3. Plan proposé, par lots livrables

Chaque lot est indépendant et testable seul.

### Lot A — Disponibilité sans chiffre (vitrine + client)
- `server/db.ts` : `getAvailabilityByProductIds(ids)` → `record<productId, "in_stock" | "backorder" | "out">`, dérivé de `sum(inventory_balances.quantity)` avec un seuil `in_stock_min` (réglage magasin).
- `productsRouter.bySlug` et `list` renvoient `availability`.
- `ProductDetail.tsx` : badge de disponibilité + bouton « Demander ce produit » (pré-remplit `ClientRequests`).
- Aucune quantité exposée.

### Lot B — Recherche et scan côté mobile
- Champ code-barres dans `Catalog` (scan NSN / code stock / P/N) → ouvre directement la fiche.
- Badge de disponibilité et quantité par ligne (réservé aux comptes magasin, donc sans risque).
- Tri « disponibles d'abord » et filtre catégorie.

### Lot C — Création par scan
- `ProductPage` : bouton « Scanner pour créer » → pré-remplit `code`/`nsn` depuis le code lu, catégorie par défaut, puis `inventory.saveProduct`.
- Enchaînement facultatif : après création, proposer immédiatement `inventory.record` (réception, quantité 1) pour que l'entrée soit enregistrée par l'utilisateur qui l'a créée.
- Garde-fou : si le code existe déjà, ouvrir la fiche existante au lieu de créer un doublon.

### Lot D — Admin
- `AdminProducts` : colonne « stock » (badge), filtre « ruptures », lien « historique » vers les mouvements du produit.
- Bouton « imprimer l'étiquette » (Code 128 du code stock + QR du NSN) depuis la fiche.
- `inventory.movements` : paramètre `productId` pour l'historique par fiche.

### Lot E — Codes-barres et mouvements (le point 5 de la demande)
- Le format retenu par produit est déjà en base : `inventory_settings.enabledCodeTypes` (`qrCode`, `dataMatrix`, `code128`).
- À compléter : un **code-barres par type de produit** pour les quantités entrées / sorties, imprimé et scanné à chaque mouvement, avec le nom de l'utilisateur enregistré sur le mouvement (`inventory_movements.actor_id` — déjà en place).
- Reste à décider : un code par produit (simple) ou un code par lot (traçabilité fine). Recommandation : code par produit par défaut, code de lot quand `lotsEnabled` est vrai.

## 4. Ordre conseillé

A → C → B → D → E. Le lot A apporte le plus de valeur au client final pour le moins de risque ; le lot C supprime la double saisie au magasin.

## 5. Questions ouvertes

- Seuil de `in_stock_min` (5 ? 10 ?) et règle d'affichage : afficher « disponible » dès 1 unité, ou seulement au-dessus du seuil ?
- La disponibilité doit-elle être visible sans compte client, ou seulement pour les comptes connectés ?
- Le scan de création doit-il accepter n'importe quel code (EAN, Code 128 fournisseur) ou seulement NSN / code stock ?
