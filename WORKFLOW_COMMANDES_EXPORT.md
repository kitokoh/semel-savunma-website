# Commandes, devis, documents et export

## Parcours actuel

```mermaid
sequenceDiagram
  participant Client
  participant Web as Vitrine / portail
  participant API as API SEMEL
  participant Admin
  participant Mail as E-mail
  participant DB as PostgreSQL
  Client->>Web: Demande devis ou commande
  Web->>API: Références, quantités, livraison
  API->>DB: Enregistrer et historiser
  API->>Mail: Notification si relais configuré
  Admin->>API: Examiner, fixer prix/validité, répondre
  API->>DB: Enregistrer offre et statut
  API->>Mail: Envoyer le devis / document informatif
  Mail-->>Client: Offre à revoir
```

Les prix sont internes jusqu’à ce qu’un administrateur habilité publie un devis. Les prix catalogue ne sont pas affichés publiquement. La page admin permet des prix datés et l’envoi groupé de plusieurs propositions.

## Documents et décisions

- Le PDF actuellement joint est une synthèse de commande/devis, pas une facture fiscale.
- Les migrations de structure et les données de commande sont deux flux distincts : préserver les lignes historiques, références, médias, statuts et messages.
- Le paiement par virement et l’envoi de justificatif sont présents. Aucun prestataire de paiement carte n’est confirmé dans le code.
- Le connecteur e-Fatura/GİB n’est pas implémenté. Décision fondateur requise : prestataire agréé ou export comptable périodique.

## Recette à conduire

1. Un client crée une demande avec plusieurs produits et quantités.
2. L’administrateur voit la demande et la fiche complète de chaque référence.
3. Le prix/validité/note sont définis ; l’offre exacte est envoyée une fois et historisée.
4. Le client reçoit et consulte le document, puis poursuit le parcours accepté par l’entreprise.
5. Le statut, l’envoi e-mail/WhatsApp selon consentement, les photos de livraison et l’historique sont vérifiés.
6. Export comptable testé sur jeu de données anonymisé ; aucune émission de facture fiscale tant que le choix GİB n’est pas décidé.

## Garde-fous

Idempotence des mutations d’envoi et de transition d’état ; contrôle de rôle côté API ; consentement pour WhatsApp ; prix cachés aux profils clients avant publication ; journalisation des envois et changement de tarif ; jamais de données personnelles dans un dépôt ou artefact public.
