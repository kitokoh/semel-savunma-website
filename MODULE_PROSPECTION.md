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
