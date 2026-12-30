# Recette BP · Colis remis au transporteur · #200 · P1

Dossier `D:\Codex-Semel\30-bp-colis-transport` · branche locale
`qa/30-bp-colis-transport` · base `ca8f254a`. Revu et intégré dans la branche
commune `review/recette-vxyz-20261230` après correction de la virgule décimale.

Vérification des écarts laissés par le lot AS (#200) : unités, décimales avec
virgule, colis incomplet, poids brut inférieur au net, valeurs non finies et
retour après erreur. **Aucun service, aucun schéma et aucun PDF ne sont
modifiés** : seuls un fichier de test et cette fiche sont ajoutés. Données
fictives uniquement (`@example.invalid`, transporteur « Transporteur fictif »).
Aucun envoi réel, aucun secret, aucune base, aucun push.

## 1. Fichiers du lot

| Fichier | Rôle |
| --- | --- |
| `client/src/pages/admin/CarrierPacking.bp.test.tsx` | 12 contrôles : panneau fermé, six langues, unités, virgule décimale, colis incomplet, brut < net, valeurs non finies, retour après erreur |
| `docs/recette-BP-200.md` | cette fiche |

Fichiers lus (non modifiés) : `client/src/pages/admin/CarrierPacking.tsx`,
`client/src/pages/admin/AdminCommercialFlow.tsx`,
`server/commercial-flow-router.ts`, `server/services/commercial-flow.ts`,
`server/services/packing-list.ts`, `server/services/invoice-pdf.ts`,
`server/routers.test.ts`, `server/services/trade-documents.test.ts`.

## 2. Ce qui est vérifié

### 2.1 Panneau et six langues

`CarrierPacking` garde son panneau fermé au premier rendu (`useState(false)`).
Le titre est rendu dans les six langues du dictionnaire du composant ; le
formulaire n'est pas rendu avant l'ouverture. Les états `sent`, `sending`,
`failed`, `invalid` et `locked` restent gérés par le même panneau.

### 2.2 Unités et colis incomplet

`createShipmentWithLines` reçoit une quantité entière par ligne. Une quantité
nulle, négative, fractionnaire (`1.5`), `NaN` ou `Infinity` est refusée par le
contrat d'entrée du routeur (`BAD_REQUEST`) avant tout appel de service ; un
colis sans ligne l'est aussi. Le service (`parcelContents`) revérifie les
quantités et le cumul par ligne.

### 2.3 Décimales avec virgule

La validation partagée accepte un point ou une virgule décimale simple. Une
saisie `1,500` est normalisée en `1.500` avant l'appel métier. Les séparateurs
de milliers ambigus (`1 000,5`, `1,5.0`), les valeurs négatives et non finies
sont refusés. Le même contrat est utilisé pour les poids du flux commercial
et des commandes client.

### 2.4 Poids brut inférieur au net

Le contrôle `Number(netWeightKg) > Number(grossWeightKg)` est fait dans
`createShipmentWithLines` et renvoie `{ ok: false, error: "Date ou poids invalide." }`,
que le formulaire affiche via le retour `createShipment` (`setFeedback`).

### 2.5 Valeurs non finies

`Infinity`, `NaN`, `-1` et la chaîne vide sont refusés par le contrat
d'entrée (`BAD_REQUEST`) ; aucune requête n'est envoyée. Les valeurs `NaN`
d'un champ de quantité sont également rejetées (contrat `z.number().int()`).

### 2.6 Retour après erreur

Le panneau transporteur garde son état et son adresse après une erreur
(`send.isError` affiche `role="alert"` avec `copy.failed`, le bouton reste
« Réessayer »). Côté routeur, un envoi sans consentement est refusé avant tout
appel de service, et le retour `outcome: "failed"` du service remonte tel quel
au composant.

## 3. Commandes et résultats

```text
node ./node_modules/vitest/vitest.mjs run client/src/pages/admin/CarrierPacking.bp.test.tsx
→ 1 fichier, 12 tests réussis

node ./node_modules/vitest/vitest.mjs run client/src/pages/admin/AdminCommercialFlow.test.tsx
→ 1 fichier, 4 tests réussis

node ./node_modules/vitest/vitest.mjs run server/routers.test.ts
→ 1 fichier, 77 tests réussis
```

Le test existant `server/services/trade-documents.test.ts` exige une base
PostgreSQL jetable (`SEMEL_TRADE_TEST=1`, base `semel_docs_test`) : il n'a pas
été exécuté ici, conformément au périmètre « aucune base ».

## 4. Limites et blocages

1. Les champs peuvent rester en texte libre : la normalisation a lieu côté
   serveur avant la validation métier, pour que l'API applique la même règle
   à tous ses clients.
2. **Pas de rendu DOM.** `jsdom` n'est pas une dépendance du dépôt (voir
   `vitest.config.ts`) : le composant est rendu par `renderToStaticMarkup`, ce
   qui ne permet pas de cliquer le panneau pour observer les états `sending`,
   `failed`, `invalid`, `locked` après interaction. Ces états sont couverts par
   le contrat du routeur et par les tests existants de
   `server/services/trade-documents.test.ts` (base jetable).
3. **`packages` non contrôlé côté formulaire.** Le champ est un
   `<input type="number" min={1} step={1}>` mais la valeur est transmise via
   `Number(shipment.packages)` ; une valeur `NaN` ou fractionnaire est refusée
   par le contrat du routeur (`z.number().int().min(1).max(9999)`), sans
   message local.
4. **Aucun test PostgreSQL.** Les scénarios de base (colis concurrents,
   reliquat, verrouillage de l'adresse transporteur) restent couverts par
   `server/services/trade-documents.test.ts` et
   `server/services/partial-shipping-162.test.ts`, sautés par défaut faute de
   base jetable dans cette session.
5. **Sparse checkout.** `client/public/images` n'était pas matérialisé dans
   ce worktree ; `git sparse-checkout add client/public/images` a été exécuté
   pour que `server/services/invoice-pdf.ts` (lecture du logo au chargement)
   puisse être importé par les tests. Aucun fichier suivi n'est modifié.
