# Prospection civile — cartographie des sources, rôles, états et traitements

Document de référence pour l'issue #84 (relier les dossiers au CRM partagé avec validation humaine).
Recette limitée à des dossiers civils fictifs ; aucun envoi réel.

## Sources de données

| Source | Table / fichier | Rôle |
| --- | --- | --- |
| Campagnes | `prospect_campaigns` | Nom, contexte, plafond quotidien, validation automatique (désactivée par défaut) |
| Contacts | `prospect_contacts` | E-mail, propriétaire, domaine, statut, qualification, brouillon, planification, suivi |
| Exclusions | `prospect_suppressions` | Adresses à ne plus jamais contacter (désinscription, import, client) |
| Apprentissage | `prospect_learning` | Signaux de style (sans adresse e-mail) |
| Veille | `prospect_veille_links`, `prospect_veille_visits` | Liens de veille et historique des visites |
| Comptes clients | `users` | Rapprochement par e-mail uniquement (aucune commande, aucun prix, aucun stock exposé) |
| Devis / commandes | `quote_requests` | Signal « affaire en cours » par e-mail, sans détail commercial |
| Stock | `products`, `inventory_balances` | Utilisé seulement pour choisir des références à rechercher, jamais exposé au service de prospection |

## Rôles

- **Administrateur** (`adminProcedure`) : toutes les procédures `prospection.*` et `prospectionVeille.*`.
- **Super-administrateur** : réglage de la veille TED (`defensePartsTed`).
- **Opérateur** : aucune route publique ; l'accès passe par l'espace admin protégé.

## États d'un contact

`candidate` → `pending` → `drafted` → `approved` → `sending` → `sent` (ou `failed`, `skipped`).
La validation (`approve`) est une décision humaine explicite ; `autoApprove` est désactivé par défaut.

## Traitements

1. **Import** (`importContacts`) : déduplication par e-mail, qualification, blocage des clients / affaires en cours / désinscrits, ajout des `do_not_contact` aux exclusions.
2. **Recherche** (`discover`, `discoverFromStock`) : pages publiques uniquement, contacts créés en `candidate`.
3. **Rédaction** (`generateDrafts`) : fournisseur IA configuré ou gabarit ; identifiants retirés avant appel.
4. **Validation** (`approve`) : humaine, refuse les qualifications bloquantes.
5. **Envoi** (`sendApproved`) : uniquement statut `approved`, plafond quotidien, re-contrôle des exclusions.
6. **Désinscription** (`unsubscribe`) : passe le contact en `do_not_contact` et l'ajoute aux exclusions.

## Ce qui reste uniquement sur un poste (navigateur)

- Suivi des sources de prospection défense (`semel.admin.defense-parts-research.v1:<compte>`).
- Décisions humaines sur références défense (`semel.admin.defense-parts-decisions.v1:<compte>`).
- Ces données ne sont ni partagées entre utilisateurs ni synchronisées ; elles ne modifient ni le catalogue ni les fiches produits.

## Rapprochement CRM

Le rapprochement avec un compte client se fait par correspondance d'e-mail (`users.email`) et reste une décision humaine : aucune écriture automatique dans les comptes, aucune exposition de commandes, prix ou inventaire au service de prospection.
