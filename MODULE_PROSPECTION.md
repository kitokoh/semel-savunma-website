# Module Prospection & développement commercial

## Ce qui existe

Le monorepo contient `services/semel_ai/`, un service Python distinct et documenté (API/worker, imports de contacts, recherche, brouillons, approbation, suivi, désinscription, MFA et tests). Son mode de transmission par défaut est la simulation. Il n’est pas équivalent aux e-mails transactionnels du site.

La documentation du service interdit de le traiter comme un système déjà raccordé au portail : l’intégration avec l’administration, la base des comptes, Postfix/IMAP, les secrets et les permissions doit être validée en préproduction. Les anciens moteurs d’outreach archivés ne doivent pas être copiés à la racine.

## Cible fonctionnelle

1. Import de listes autorisées avec provenance, déduplication, validation et état « à vérifier ».
2. Qualification manuelle/assistée : entreprise, pays, langue, secteur, besoin, source et dernière interaction.
3. Recherche assistée limitée aux informations publiques et sourcées ; un humain valide les faits et chaque destinataire.
4. Brouillon d’e-mail multilingue, revue par un administrateur habilité, envoi explicitement déclenché et journalisé.
5. Gestion du consentement, désinscription, suppression/export des données, limites d’envoi et liste de blocage.
6. Relier un prospect à un client SEMEL uniquement par une action autorisée ; ne pas importer commandes, prix internes ou données de stock vers l’outil IA.

## Étapes et blocages

- Cartographier les rôles et points d’entrée actuels ; vérifier qu’aucune route d’administration n’est exposée publiquement.
- Lancer les tests Python dédiés et contrôle JS du service avant toute intégration.
- Définir une préproduction isolée, le mode simulation, le stockage et la rétention avant la moindre activation d’envoi réel.
- Tester réception IMAP et relais SMTP compatibles avec l’infrastructure SEMEL ; ne pas modifier les règles Postfix/DNS depuis le module.
- Connecter ensuite une page admin et une API interne avec permissions fines, audit et quotas.

## Critère d’acceptation

Une campagne n’est « opérationnelle » qu’après import contrôlé, revue du texte, consentement vérifié, livraison réelle en préproduction, trace consultable et désinscription effective. Jusque-là, le moteur reste un pilote à intégration partielle.

## Module de prospection (implémentation)

Le module est accessible dans **Administration → Prospection → Module de prospection** (`/admin/prospection`), à côté des pages de prospection existantes.

- **Import** : fichier Excel/CSV lu dans le navigateur (`xlsx`), correspondance des colonnes e-mail / propriétaire / domaine d'intérêt, aperçu, déduplication et validation côté serveur.
- **Recherche en ligne** : requête + domaine d'intérêt, pages publiques parcourues via `outboundFetch`, adresses e-mail extraites et ajoutées comme `candidate` ; l'opérateur les accepte avant toute rédaction.
- **Rédaction IA** : `server/services/prospection-draft.ts` réutilise les fournisseurs open source configurés dans « Intégrations → API IA » (OpenRouter, Groq, Cloudflare Workers AI, IBM Granite) puis le modèle local Ollama, avec un gabarit de repli. Les identifiants sont retirés avant l'appel ; le HTML final est échappé et porte signature + mention de désinscription.
- **Validation** : statuts `candidate → pending → drafted → approved → sent` (plus `failed`, `skipped`). L'opérateur modifie, valide ou rejette chaque brouillon.
- **Envoi** : `sendApproved` ne sélectionne que les contacts au statut `approved`, via le pont de messagerie local ou Resend. Aucun envoi sans validation explicite.
- **Données** : tables `prospect_campaigns` et `prospect_contacts` (migration `0064_prospection_module.sql`).

### Planification, qualification et relances (migration `0065`)

- **Planification** : après validation, l'opérateur peut fixer une date/heure d'envoi (`approve` avec `scheduledAt`, ou `schedule` sur un contact déjà validé). Le worker planifié (`server/prospection-worker.ts`, toutes les 5 min, activé en production ou avec `PROSPECTION_WORKER=1`) envoie les contacts validés dont la date est échue via `sendDueApproved`, et prépare les relances dues via `draftDueFollowUps` — les relances arrivent en brouillons et attendent toujours la validation de l'opérateur.
- **Qualification** : `server/services/prospection-qualification.ts` croise la colonne qualification de la liste importée (client, en cours, prospect, ne pas contacter) avec les comptes clients, devis/commandes ouverts, la liste de suppression `prospect_suppressions` et l'historique de prospection toutes campagnes. Un client, un contact en cours de conversion, un désinscrit ou une adresse contactée depuis moins de 14 jours est bloqué (`blocked`), avec un motif affiché à l'opérateur.
- **Suivi des réponses** : `markReply` (intéressé / pas intéressé / converti en client) arrête les relances ; « converti » ajoute l'adresse à la liste de suppression. `unsubscribe` fait de même.
- **Relances** : séquence à 3 étapes (J+4, J+10, J+21) avec un message différent à chaque étape (angle nouveau, plus court), généré par le même service de rédaction IA. La séquence s'arrête après la 3e relance ou dès qu'une réponse est enregistrée.
- **Interface** : colonne qualification à l'import, champ date/heure de planification, badge de qualification, reprogrammation, boutons de réponse/désinscription dans l'onglet « Envoi et suivi », textes dans les 6 langues.
