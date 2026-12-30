# Recette #193 — Formulaire Contact

Le 29 décembre 2026, la branche de revue issue de la fusion #267 a validé les
38 scénarios de navigation dans Chromium. Les tests utilisent le site compilé
sur une adresse locale isolée. Le formulaire est réel et les réponses réseau
sont simulées. Aucun compte, secret ou service d’envoi externe n’est nécessaire.

## Ce que les tests démontrent

| Contrôle | Preuve | Limite |
|---|---|---|
| Six langues, deux largeurs | 360 et 1440 px en turc, français, anglais, arabe, russe et ukrainien. Les huit champs et leurs étiquettes sont visibles sans débordement horizontal. | Les textes sont contrôlés, sans relecture linguistique exhaustive. |
| Clavier et choix de l’accusé | Focus, tabulation, case modifiable, double clic qui donne une seule requête. | Aucun lecteur d’écran physique. |
| Panne et reprise | L’échec HTTP simulé conserve la saisie. Une nouvelle tentative montre la référence attendue. | Le stockage serveur et la remise du courriel sont testés séparément. |
| Référence et validation | Préremplissage avec `?ref=`, champ invalide ciblé et aucun envoi. | Ces deux scénarios complémentaires sont en français. |
| File et accusé | 21 cas Vitest couvrent les six langues, les 17 libellés, la direction du texte, la préparation du Message-ID, les tentatives et la limite de sept échecs, la remontée admin et les contrôles de format des pièces jointes. | Les appels SQL sont simulés. Un Message-ID stable ne garantit pas la remise unique. |
| Contrôles associés | 131 cas réussis sur les quatre suites citées ci-dessous, dont 20 sur les droits. | Les appels de transport sont remplacés par des doubles de test. |

## Rejouer sur un poste de développement

Depuis la racine du dépôt, avec les dépendances du projet installées, exécuter les
commandes suivantes. Le navigateur est une dépendance de test isolée du site.

```sh
node node_modules/vitest/vitest.mjs run server/services/contact-queue.test.ts server/droits-roles.test.ts server/routers.test.ts client/src/lib/catalogue-labels.test.ts --maxWorkers=2
npm run build:web
cd e2e
npm install --ignore-scripts --no-audit --no-fund
npx playwright install chromium
npm test
```

Le port par défaut est 5193. La variable SEMEL_E2E_PORT permet de choisir
un autre port libre. Le serveur de prévisualisation reste sur la boucle locale.
Le navigateur intercepte les soumissions et bloque les services externes.

## Reprise après incident vérifiée le 30 décembre

Avec Docker actif, exécuter `node scripts/test-migration-upgrade.mjs` depuis
la racine. Cette recette crée une base PostgreSQL 17 jetable. Le scénario
`scripts/test-quote-queue.mjs` vérifie la persistance, les soumissions
concurrentes, la reprise après annulation de transaction et la désactivation
de l’accusé de réception. Il lance aussi `scripts/test-contact-receipt-smtp.mjs`,
qui utilise curl et une boîte SMTP factice sur la boucle locale.

Le serveur a refusé le premier courriel avec le code 451. Deux reprises
simultanées ont abouti à un seul accusé accepté. Le test vérifie le destinataire
fictif, le texte français, la référence de la demande et l’absence de reprise
du message privé. La notification de l’administrateur est contrôlée séparément
dans `server/services/contact-queue.test.ts` avec un transport simulé.
Ces essais ne mesurent pas la délivrabilité des boîtes de production.
