# Prospection : import CSV, découverte liée au stock, validation automatique et apprentissage

Ce document décrit l'état du module de prospection après la branche
`feat/prospection-cv-decouverte-apprentissage` et ce qui reste à valider en
préproduction.

## 1. Ce qui existait déjà (vérifié dans le code)

| Besoin | État avant | Où |
|---|---|---|
| Importer des contacts (CSV/XLSX), dédupliquer, qualifier | Fait | `server/prospection.ts` (`importContacts`), `client/src/pages/admin/prospection-import.ts` |
| Rédiger un e-mail personnalisé par contact avec l'IA | Fait | `server/services/prospection-draft.ts` (`generateProspectionDraft`) |
| Attendre l'approbation humaine avant envoi | Fait | statuts `drafted` → `approved` → `sent`, `approve`, `sendApproved` |
| Planifier la date d'envoi | Fait | `scheduledAt`, `approve({ scheduledAt })`, `schedule`, worker `server/prospection-worker.ts` |
| Découverte de contacts en ligne | Fait (recherche web générique) | `discover` (SearXNG ou DuckDuckGo HTML, extraction d'adresses) |
| Relances, désinscription, liste de suppression, plafond quotidien | Fait | `prospection-qualification.ts`, `prospect_suppressions`, `daily_limit` |
| Repli entre fournisseurs IA | Fait | boucle `cloudDraftProviders` → Ollama → gabarit dans `generateProspectionDraft` |
| Fournisseurs IA depuis « Intégrations → API IA » | Fait | `cloud-mail-draft-settings.ts` (OpenRouter, Groq, Cloudflare Workers AI, IBM Granite) |

## 2. Import d'un fichier CSV de contacts

Le point d'entrée est l'onglet « Importer un fichier » de l'écran
`/admin/prospection`. Le fichier attendu est un `.csv` (ou `.xlsx`), 2 Mo
maximum, 5 000 lignes maximum, 64 colonnes maximum, avec une ligne d'en-têtes
unique (des en-têtes en double sont refusés).

### 2.1 Colonnes reconnues

`guessColumns` (`client/src/pages/admin/prospection-import.ts`) propose
automatiquement une correspondance à partir des en-têtes ; l'opérateur peut la
corriger dans l'écran avant l'import.

| Colonne | En-têtes reconnus (motif) | Contenu |
|---|---|---|
| E-mail (obligatoire) | `mail`, `courriel`, `e-mail` | adresse du destinataire |
| Propriétaire (facultatif) | `propri`, `owner`, `nom`, `name`, `contact`, `société`, `company`, `entreprise`, `destinataire` | nom de la personne ou de l'entreprise |
| Domaine d'intérêt (facultatif) | `domaine`, `domain`, `intérêt`, `interest`, `secteur`, `sector`, `activité`, `besoin`, `need` | sert à personnaliser le message |
| Qualification (facultatif) | `qualif`, `statut`, `status`, `client`, `customer`, `type`, `catégorie`, `category` | voir §2.3 |

### 2.2 Validation et déduplication

- **E-mail invalide** : une ligne dont l'adresse ne passe pas le contrôle
  (`EMAIL_RE`, longueur ≤ 254) est comptée dans « lignes ignorées (e-mail
  invalide) » et n'est pas envoyée au serveur.
- **Doublons dans le fichier** : `mapRows` ne garde qu'une ligne par adresse
  (minuscules). Si deux lignes de même adresse portent des qualifications
  différentes, la qualification retenue devient `do_not_contact` (prudence).
- **Doublons déjà en base** : `importContacts` compare aux contacts déjà
  présents dans la campagne et ignore les adresses connues ; le nombre de
  doublons est renvoyé.
- **Doublons de qualification côté serveur** : la même règle de prudence est
  réappliquée dans `importContacts` (qualification inconnue ou contradictoire →
  `do_not_contact`).

### 2.3 Qualification

Valeurs reconnues par `parseQualification` (`server/services/prospection-qualification.ts`) :
`client`, `in_progress`, `prospect`, `do_not_contact` (avec leurs synonymes
français, anglais, turcs, arabes, russes et ukrainiens).

À l'import, `qualifyContact` croise la qualification déclarée avec les signaux
internes : compte client (`users`), devis/commande en cours (`quote_requests`),
liste de suppression (`prospect_suppressions`), historique de prospection
(déjà contacté récemment, a répondu, désinscrit). Les contacts `client`,
`in_progress` et `do_not_contact` sont marqués bloqués : ils ne reçoivent aucun
message et ne sont pas rédigés. Les adresses `do_not_contact` sont ajoutées à
la liste de suppression.

### 2.4 Contacts rejetés visibles

- Avant import : l'aperçu affiche le nombre de contacts valides, de lignes
  ignorées (e-mail invalide) et de doublons.
- Après import : le message de résultat affiche contacts importés, doublons,
  lignes ignorées et contacts bloqués.
- Dans la liste de revue : chaque contact porte sa qualification (badge rouge
  pour `client`, `in_progress`, `do_not_contact`) et le motif
  (`qualificationNote`), et le bouton « Valider » est désactivé pour les
  contacts bloqués.
- Un contact rejeté manuellement passe au statut `skipped` (« Rejeté ») et
  reste visible dans l'onglet « Envoi et suivi ».

### 2.5 Suite du parcours

1. Import CSV → contacts en statut `pending` (qualifiés).
2. « Rédiger les brouillons avec l'IA » → un brouillon personnalisé par
   contact (`drafted`), ou `approved` si la validation automatique est activée.
3. Revue humaine : modifier, valider (avec date d'envoi facultative) ou
   rejeter. Rien n'est envoyé sans validation, sauf validation automatique
   explicitement activée sur la campagne.
4. « Envoyer les e-mails validés » (ou le worker planifié) envoie les contacts
   `approved` dont la date planifiée est échue, dans la limite du plafond
   quotidien.

## 3. Ce qui manquait et a été ajouté

### 3.1 Découverte liée au stock

- Procédure `prospection.discoverFromStock` : sélectionne des produits actifs
  du catalogue selon le stock (`scope: "stock"` → quantité > 0 ;
  `"out_of_stock"` → quantité = 0), puis recherche en ligne par référence
  (NSN, sinon P/N, sinon code) et extrait les adresses des pages publiques.
- Les contacts arrivent en statut `candidate` avec `interest` renseigné
  (nom du produit + référence) et `sourceUrl`. Ils doivent être acceptés avant
  rédaction, comme la découverte existante.
- Aucune donnée interne (prix, quantités exactes) n'est envoyée au fournisseur
  IA ni publiée : seule la référence produit sert à la recherche.

### 3.2 Validation automatique

- `prospect_campaigns.auto_approve` (désactivé par défaut), modifiable via
  `updateCampaign` et depuis l'écran d'administration.
- Quand il est actif, `generateDrafts` et `draftDueFollowUps` passent le
  brouillon directement en `approved` (`auto_approved = true`,
  `approved_by` = créateur de la campagne) ; le worker l'envoie ensuite à la
  date planifiée. Les garde-fous de qualification restent appliqués.
- Chaque validation automatique est journalisée comme signal d'apprentissage.

### 3.3 Apprentissage des préférences de rédaction

- Table `prospect_learning` (migration 0107) : `kind` (`edit`, `approve`,
  `reject`, `reply`, `auto_approve`), `locale`, `signal` JSONB. Aucune adresse
  e-mail n'y est stockée.
- `server/services/prospection-learning.ts` :
  - `recordLearning` journalise (best-effort) chaque modification de brouillon
    (longueurs avant/après, objets, extrait borné), approbation, rejet (avec
    motif), réponse reçue et validation automatique ;
  - `summarizeLearning` transforme les 200 derniers signaux en consignes de
    style bornées (longueur cible, concision, motifs de rejet, angle qui
    obtient des réponses, préfixe d'objet retenu) ;
  - `loadLearningGuidance` injecte ces consignes dans le prompt
    (`styleGuidance`) pour les brouillons et les relances.
- Procédure `prospection.learning` et panneau « Apprentissage » dans l'écran
  d'administration (nombre de signaux, longueur moyenne, consignes).

### 3.4 Traçabilité du fournisseur IA

- `prospect_contacts.draft_provider` enregistre le fournisseur qui a rédigé le
  brouillon (`openrouter`, `groq`, `cloudflare`, `ibm`, `ollama`, `template`),
  affiché dans la liste de revue.

## 4. Repli entre fournisseurs IA

`generateProspectionDraft` essaie dans l'ordre les fournisseurs activés dans
« Intégrations → API IA » (OpenRouter, Groq, Cloudflare Workers AI, IBM
Granite), puis le modèle local Ollama, puis le gabarit déterministe. Un
fournisseur non activé ou en erreur est ignoré sans bloquer la rédaction. Le
fournisseur retenu est stocké sur le contact.

## 5. Tests

- `server/prospection-learning.test.ts` (2 tests) : résumé des signaux en
  consignes de style, absence de consigne sans signal.
- Tests existants conservés : `server/prospection.test.ts`,
  `server/prospection-qualification.test.ts`,
  `client/src/pages/admin/AdminProspectionModule.test.tsx`.
- `npx tsc --noEmit` passe.

## 6. Ce qui reste à valider en préproduction

- Appliquer la migration `0107` sur une base isolée (le script
  `scripts/migrate-catalogue-safely.mjs` vérifie l'ordre du journal).
- Vérifier l'envoi réel (pont de messagerie local ou Resend) et le worker
  `PROSPECTION_WORKER=1` avec une boîte simulée.
- Vérifier que les fournisseurs IA activés acceptent le volume de requêtes et
  les conditions de rétention avant d'activer la validation automatique.
- La validation automatique ne doit être activée qu'après revue des garde-fous
  (qualification, plafond quotidien, désinscription).
