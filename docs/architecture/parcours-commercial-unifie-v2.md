# SEMEL — Parcours commercial B2B unifié (cible v2)

Date de cadrage : 2026-12-25
État : conception revue, non déployée

## Décision produit

Le portail doit présenter un seul dossier commercial au client. Une demande de prix n’est pas encore un achat ni une expédition. L’admin peut créer le dossier à la demande du client (téléphone ou conversation), mais l’accord client doit être enregistré comme tel : une action admin ne doit jamais être présentée comme une acceptation faite par le client.

```mermaid
flowchart LR
  A[Demande client ou dossier saisi par admin] --> B[Devis versionné, lignes et quantités]
  B --> C{Décision sur cette version}
  C -->|Refus / nouvelle discussion| B
  C -->|Acceptation documentée| D[Proforma PDF versionnée]
  D --> E{Acceptation de la proforma}
  E -->|Refus ou correction| D
  E -->|Acceptée| F[Commande commerciale]
  F --> G{Disponibilité par ligne}
  G -->|Disponible| H[Préparation et livraison]
  G -->|À fabriquer| I[Production avec échéance]
  I --> H
  H --> J[Livraison et clôture]
```

## Parcours attendu

1. Le client choisit une ou plusieurs références, indique les quantités et envoie une demande courte. Il reçoit un accusé de réception dans sa langue.
2. Un admin ouvre le même dossier ou le crée au nom d’un client. Chaque ligne conserve référence/NSN si connu, nom figé, quantité, disponibilité à la date du devis et prix unitaire.
3. L’admin prépare une offre révisable. Chaque envoi crée une révision immuable; le total est calculé à partir des lignes et coûts additionnels explicités. Les brouillons ne révèlent aucun prix au client.
4. Le client peut accepter ou refuser la révision précise. L’admin peut enregistrer une acceptation pour le compte du client uniquement avec l’acteur et la preuve/raison documentés; l’interface ne prétend pas que le client a cliqué.
5. À l’acceptation commerciale, l’admin génère et envoie la proforma PDF. Le PDF et le portail affichent exactement les mêmes lignes, devises, quantités, total et conditions.
6. À l’acceptation de la proforma, le dossier devient une commande. Cela ne veut pas dire que les biens ont déjà été livrés ou qu’une facture fiscale a été émise.
7. Chaque ligne suit son exécution : stock → préparation/livraison; manque de stock → production avec responsable, quantité et date promise, puis logistique. Transporteur, suivi et intervenants externes sont associés au dossier.
8. Le client voit la même chronologie et les mêmes documents sur web et dans l’app Client. Les notifications e-mail et in-app renvoient au dossier et à sa dernière version.

## Informations de l’offre et des documents

- Identifiant de dossier stable, référence de document, numéro de révision, date, langue, devise et date de validité.
- Société SEMEL, coordonnées confirmées, client, coordonnées de facturation/livraison et identifiants fiscaux disponibles.
- Lignes : code/NSN, désignation figée, quantité, prix unitaire, remise éventuelle, sous-total; total calculé. Transport, taxes et autres frais ne sont ajoutés que si l’admin les renseigne.
- Conditions commerciales et livraison/Incoterms lorsqu’ils sont renseignés. Les champs inconnus restent explicitement à confirmer; le système n’invente aucune condition.
- Historique des révisions, envoi, livraison SMTP confirmée, acceptation/refus, acteur, heure et document PDF exact.
- Une proforma commerciale reste distincte d’une facture fiscale e-Fatura/GİB.

Langue des e-mails et documents : locale du compte/dossier si connue; anglais en repli. Les communications d’un dossier doivent être reliées avec un identifiant stable et des en-têtes de fil e-mail compatibles. Ne pas réenvoyer un message pour chaque changement interne : dédupliquer par événement et envoyer uniquement les notifications prévues par la politique de communication.

## État actuel observé dans le dépôt

- `quote_requests` reçoit le formulaire de devis et contient un seul `quotation_unit_price`; les articles du panier se trouvent dans une file JSON à part.
- `customer_orders` contient des lignes JSON avec prix unitaires et une suite offre → offre acceptée → proforma envoyée/signée → facture. Son API de création est réservée à l’admin.
- `orders` / `order_items` portent le parcours de commande du portail client et le suivi de stock/livraison.
- Ces modèles n’ont pas de lien canonique unique, ce qui produit plusieurs listes et points d’entrée client.
- `customer_order_documents` conserve plusieurs PDF et leurs dates, mais le modèle n’exprime pas clairement la révision commerciale, les décisions par acteur ou la correspondance avec les lignes de `orders`.

## Découpage de livraison

### P0 — Modèle et transition de données (#158, #159)

- Choisir un seul identifiant racine et un modèle de révisions immuables avant les écrans.
- Mapper les demandes, commandes client et documents historiques sans effacer ni réécrire l’historique.
- Préparer une migration additive : colonnes/liens nouveaux, copie vérifiée, comptages source/cible, compatibilité lecture durant transition et retour arrière documenté.
- Ne basculer aucun endpoint avant preuve que tous les anciens dossiers sont accessibles par le nouveau dossier.

### P1 — Atelier admin (#160)

- Créer un dossier pour un compte client existant, rechercher/associer un compte et distinguer contact sans compte.
- Modifier et réviser les lignes, prévisualiser le PDF, envoyer avec pièce jointe, montrer les erreurs SMTP sans marquer un envoi comme réussi.
- Actions admin de décision fortement distinguées des actions client et toujours historisées.

### P1 — Portail web et app Client (#161)

- Une entrée « Dossiers commerciaux » qui rassemble demandes, offres, proformas et commandes.
- Détails produit, zoom/médias, quantités, versions reçues, documents PDF, accepter/refuser, notifications et progrès.
- Synchronisation serveur : une action effectuée sur le web doit apparaître dans l’app et inversement.

### P1 — Exécution et communications (#162)

- Statuts par ligne, préparation, fabrication, échéances, transport, suivi et intervenants externes.
- Historique interne distinct des messages visibles client; contrôle d’accès par rôle.
- Fil e-mail/dossier avec déduplication, notifications localisées et audit des envois.

### Porte de livraison (#78, #94)

- Le schéma, les migrations et les APK sont validés sur la release visée; restauration de sauvegarde prouvée.
- L’espace VDS satisfait le seuil de capacité et les releases/APK conservés sont vérifiés.
- Parcours client et admin testés de bout en bout, toutes les locales publiées contrôlées.
- Aucun tag ni déploiement de production tant que ces preuves manquent et qu’un ordre explicite de release/déploiement n’est pas donné.

## Blocage d’outillage

`AGENT.md` exige la génération/application des migrations par l’outil de migration du projet et interdit de substituer des commandes shell qui peuvent laisser le journal Drizzle divergent. Cet outil n’est pas disponible dans cette session. La conception et les interfaces peuvent avancer; le chantier de schéma ne doit pas être implémenté par SQL ou `drizzle-kit` improvisé tant que l’outil n’est pas rétabli.
