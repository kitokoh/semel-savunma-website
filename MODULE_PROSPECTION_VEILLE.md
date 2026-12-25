# Prospection — rubrique « Veille » et alertes TED défense

## Rubrique « Veille » (onglet dans `/admin/prospection`)

Onglet `Veille` du module de prospection. Il rassemble les liens utiles pour
prospecter à l'international, classés par catégorie :

- **Commerce international et statistiques** — ITC Trade Map, UN Comtrade, ITC Market Access Map, Eurostat Comext, WTO Stats.
- **Appels d'offres et marchés publics** — EKAP (Türkiye), TED (Europe), SAM.gov, UNGM, NSPA, BOAMP, CanadaBuys.
- **Salons et foires** — IDEF, SAHA EXPO, Eurosatory, DSEI, MSPO.
- **Veille défense et industrie** — SIPRI, Defense News, Janes, EDA.
- **Organismes publiant des appels d'offres** — SSB, OCCAR, DLA, NATO Procurement.
- **Autres outils utiles** — NCAGE/NSPA, OpenCorporates, Google Alerts.

Chaque lien s'ouvre directement dans un nouvel onglet. Chaque clic est
enregistré (`prospectionVeille.recordVisit`) : qui a cliqué (`user_label`),
quand (`visited_at`) et combien de fois (compteur par lien et par utilisateur).
Un formulaire permet d'ajouter un lien (https uniquement, catégorie, libellé,
description, URL validée côté serveur par `normalizeVeilleUrl`).

Base de données : migration `0101_prospection_veille.sql` —
`prospect_veille_links` (liens ajoutés) et `prospect_veille_visits`
(historique des visites). Les liens par défaut sont dans le code
(`VEILLE_DEFAULT_LINKS`, `server/prospection-veille.ts`).

Router : `prospectionVeille` dans `server/routers.ts`
(`list`, `addLink`, `recordVisit`, `history`), réservé aux administrateurs.

## Alertes TED « pièces détachées de défense »

Réintroduit sous forme adaptée à la défense ce que faisait le volet agricole :

- `client/src/pages/admin/AdminDefenseTedAlerts.tsx` : cloche d'alertes dans
  l'en-tête admin, branchée sur `defensePartsTed.alerts` (avis TED nouveaux à
  examiner), avec réglage du son (`defense-ted-alert-sound.ts`), lien vers
  `/admin/prospection-pieces-detachees`.
- `server/admin-defense-parts-ted.ts` / `services/defense-parts-ted-runner.ts`
  (déjà présents) : contrôle quotidien des avis TED pièces détachées, stockage
  borné, activation par le super-administrateur, aucune collecte de contacts ni
  envoi.

## Vérifications

`tsc --noEmit`, `node scripts/check-i18n.mjs`, `vitest run` (suite complète) et
`vite build` exécutés avant la fusion dans `main`.
