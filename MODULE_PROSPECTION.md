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

Accès administrateur. Les migrations 0080 et 0081 ajoutent les campagnes, les contacts, les exclusions et la planification. Ne pas lancer de seeder en production.

Importer un CSV ou XLSX, contrôler les doublons, vérifier le droit de contacter chaque adresse et relire chaque brouillon avant approbation. Les recherches publiques ne prouvent aucun consentement. Les fournisseurs IA open source configurés dans « Intégrations → API IA » (OpenRouter, Groq, Cloudflare Workers AI, IBM Granite) sont utilisés en priorité, puis le modèle local Ollama, puis le gabarit interne. Un fournisseur n'est appelé que s'il est activé par l'administrateur dans l'écran d'intégration. Vérifier les données communiquées avant activation.

Chaque campagne porte une limite d'envoi quotidienne (`prospect_campaigns.daily_limit`, migration 0100, 50 par défaut, réglable de 1 à 5000). Le plafond est compté par jour calendaire à Istanbul (UTC+3) et s'applique à l'envoi manuel comme au worker ; les contacts au-delà du plafond restent validés et repartent le lendemain.

PROSPECTION_WORKER=0 par défaut. Pour les envois programmés, activer explicitement le traitement et choisir une date après validation. L’envoi manuel reste une action distincte. Les adresses sont recontrôlées au moment de l’envoi. Une seule tentative simultanée par adresse est permise. Pour un contact bloqué en cours d’envoi ou un résultat incertain, vérifier les journaux du fournisseur avant toute nouvelle tentative. Ne jamais réinitialiser en masse les statuts.

Tester avec une boîte simulée et une base isolée. SEMEL_PROSPECT_FIXTURE=1 active le test de concurrence PostgreSQL dans server/prospection-safety.test.ts.


## Import CSV, découverte liée au stock, validation automatique et apprentissage (branche `feat/prospection-cv-decouverte-apprentissage`)

Détail complet dans `docs/prospection-decouverte-apprentissage.md`.

- **Import CSV** : onglet « Importer un fichier » (`.csv` ou `.xlsx`, 2 Mo, 5 000 lignes max). Colonnes reconnues : e-mail (obligatoire), propriétaire, domaine d'intérêt, qualification (facultative). Les e-mails invalides sont ignorés, les doublons (fichier et base) écartés, les contacts `client`, `in_progress` et `do_not_contact` bloqués et visibles dans la revue. Les brouillons sont rédigés puis attendent la validation humaine avant envoi.
- **Découverte liée au stock** : `prospection.discoverFromStock` prend des produits actifs (en stock ou en rupture) et cherche en ligne par référence (NSN / P/N / code). Les contacts arrivent en `candidate` avec le produit en `interest`.
- **Validation automatique** : `prospect_campaigns.auto_approve` (désactivé par défaut). Activé, les brouillons passent directement en `approved` (`auto_approved = true`) et partent à la date planifiée ; les garde-fous de qualification et le plafond quotidien restent appliqués.
- **Apprentissage** : table `prospect_learning` (migration 0107) alimentée par les modifications, approbations, rejets, réponses et validations automatiques. `server/services/prospection-learning.ts` en déduit des consignes de style injectées dans le prompt (`styleGuidance`). Aucune adresse e-mail n'est stockée dans les signaux.
- **Traçabilité** : `prospect_contacts.draft_provider` indique le fournisseur IA retenu (OpenRouter, Groq, Cloudflare Workers AI, IBM Granite, Ollama ou gabarit).
