# Prospection : CV, découverte liée au stock, validation automatique et apprentissage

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

## 2. Ce qui manquait et a été ajouté

### 2.1 CV candidat (campagne de type `recruitment`)

- Migration `0102_prospection_cv_learning.sql` : `prospect_campaigns.mode`
  (`sales` | `recruitment`), `auto_approve`, `cv_name`, `cv_text`, `cv_profile`,
  `cv_uploaded_at`.
- `server/services/prospection-cv.ts` : extraction locale du texte d'un CV
  `.pdf` (flux FlateDecode, opérateurs `Tj`/`TJ`), `.docx` (lecteur ZIP minimal
  + `word/document.xml`), `.txt`/`.md`. Aucune dépendance externe.
- `buildCvProfile` déduit nom, titre, e-mail, téléphone, localisation,
  compétences, langues, années d'expérience, sections.
- `cvPromptContext` produit un résumé borné **sans e-mail ni téléphone** pour le
  prompt ; le CV complet n'est jamais envoyé à un fournisseur.
- Procédure `prospection.uploadCv` (admin, base64, 4 Mo max, 20 000 caractères
  max). Refusée si la campagne n'est pas en mode `recruitment`.
- Le prompt de rédaction a un mode `recruitment` dédié (candidature, pas de
  faits inventés) et un gabarit de repli multilingue.

### 2.2 Découverte liée au stock

- Procédure `prospection.discoverFromStock` : sélectionne des produits actifs
  du catalogue selon le stock (`scope: "stock"` → quantité > 0 ;
  `"out_of_stock"` → quantité = 0), puis recherche en ligne par référence
  (NSN, sinon P/N, sinon code) et extrait les adresses des pages publiques.
- Les contacts arrivent en statut `candidate` avec `interest` renseigné
  (nom du produit + référence) et `sourceUrl`. Ils doivent être acceptés avant
  rédaction, comme la découverte existante.
- Aucune donnée interne (prix, quantités exactes) n'est envoyée au fournisseur
  IA ni publiée : seule la référence produit sert à la recherche.

### 2.3 Validation automatique

- `prospect_campaigns.auto_approve` (désactivé par défaut), modifiable via
  `updateCampaign` et depuis l'écran d'administration.
- Quand il est actif, `generateDrafts` et `draftDueFollowUps` passent le
  brouillon directement en `approved` (`auto_approved = true`,
  `approved_by` = créateur de la campagne) ; le worker l'envoie ensuite à la
  date planifiée. Les garde-fous de qualification restent appliqués.
- Chaque validation automatique est journalisée comme signal d'apprentissage.

### 2.4 Apprentissage des préférences de rédaction

- Table `prospect_learning` (migration 0102) : `kind` (`edit`, `approve`,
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

### 2.5 Traçabilité du fournisseur IA

- `prospect_contacts.draft_provider` enregistre le fournisseur qui a rédigé le
  brouillon (`openrouter`, `groq`, `cloudflare`, `ibm`, `ollama`, `template`),
  affiché dans la liste de revue.

## 3. Repli entre fournisseurs IA

`generateProspectionDraft` essaie dans l'ordre les fournisseurs activés dans
« Intégrations → API IA » (OpenRouter, Groq, Cloudflare Workers AI, IBM
Granite), puis le modèle local Ollama, puis le gabarit déterministe. Un
fournisseur non activé ou en erreur est ignoré sans bloquer la rédaction. Le
fournisseur retenu est stocké sur le contact.

## 4. Tests

- `server/prospection-cv-learning.test.ts` (7 tests) : extraction DOCX/PDF,
  profil, refus de format, absence d'identifiants dans le contexte de prompt,
  gabarit de candidature, résumé d'apprentissage.
- Tests existants conservés : `server/prospection.test.ts`,
  `server/prospection-qualification.test.ts`,
  `client/src/pages/admin/AdminProspectionModule.test.tsx`.
- `npx tsc --noEmit` passe.

## 5. Ce qui reste à valider en préproduction

- Appliquer la migration `0102` sur une base isolée (le script
  `scripts/migrate-catalogue-safely.mjs` vérifie l'ordre du journal).
- Tester l'extraction PDF sur de vrais CV (les PDF scannés sans couche texte
  ne sont pas OCRisés : prévoir un message d'erreur ou une saisie manuelle).
- Vérifier l'envoi réel (pont de messagerie local ou Resend) et le worker
  `PROSPECTION_WORKER=1` avec une boîte simulée.
- Vérifier que les fournisseurs IA activés acceptent le volume de requêtes et
  les conditions de rétention avant d'activer la validation automatique.
- La validation automatique ne doit être activée qu'après revue des garde-fous
  (qualification, plafond quotidien, désinscription).
