# Recette AC #180 — Signature Mailbox avec image et identité de boîte

Lot P1 « Signature avec image et identité de boîte », branche
`qa/30-ac-signature-mail`, base `1ae16474`. **Recette locale, sans réseau,
sans secret, sans compte réel.** Aucun envoi, aucune remise, aucun déploiement.

## 1. Périmètre réel de cette livraison

| Élément | État | Preuve / limite |
|---|---|---|
| Signature en texte brut par boîte (`info`, `contact`) | Implémentée | `client/src/pages/admin/MailboxSignature.tsx`, `shared/mailboxSignatures.ts`, `server/mailbox.ts` (`signatureGet` / `signatureSave`), tests ci-dessous |
| Image ou logo dans la signature | **Non activée** | La signature est un texte de 1 200 caractères maximum, rendu en texte (`whitespace-pre-wrap`), sans balise. `docs/architecture/mailbox-signatures.md` : les signatures HTML avec logo/images ne sont pas activées tant que la passerelle SMTP VDS ne fait pas un assainissement HTML strict et un envoi `multipart/HTML` vérifié dans les clients cibles. |
| Réponse (Re:) | Implémentée | `AdminMailbox.tsx` : bouton « Répondre » du lecteur, `compose(true)`, en-têtes `In-Reply-To` / `References` |
| Transfert | Implémenté (bouton « Transférer » du lecteur, boîte locale) | `AdminMailbox.tsx` : `compose("forward")` reprend le corps reçu, préfixe l'objet `Fwd: `, laisse le destinataire vide et garde la signature de la boîte qui transfère |
| Signature HTML dangereuse | Refusée comme balise, conservée comme texte | `normalizeMailboxSignature` refuse les caractères de contrôle ; le rendu React échappe les chevrons (`&lt;img …`), le corps envoyé reste `text/plain` (le pont Python n'émet pas de partie HTML) |
| Texte de secours | Implémenté | « Signature non incluse », « Aucune signature », « Signature du compte », « Signature du navigateur », message d'erreur sur texte invalide |

La branche ne modifie ni le pont Python (`scripts/mail_bridge.py`) ni le
serveur mail (`server/mailbox.ts`). Aucun correctif du composant n'a été
nécessaire : les tests écrits pour cette recette passent sur le composant
existant. Le seul ajout de code est le test de recette.

## 2. Ce que les tests démontrent

Identités fictives uniquement : `info@exemple.test` et `contact@exemple.test`,
deux administrateurs fictifs (`00000000-0000-4000-8000-000000000001` et
`…0002`), stockage `localStorage` en mémoire, tRPC et réseau remplacés par des
doubles de test. Aucune connexion réseau, aucune base, aucun transport SMTP.

### `client/src/pages/admin/MailboxSignature.recette.test.tsx` — 7 cas

| Cas | Ce qui est vérifié |
|---|---|
| Deux boîtes, deux administrateurs | Quatre signatures distinctes (`info`/`contact` × 2 admins) dans des clés distinctes `semel:mail-signature:v1:<admin>:<boîte>` ; chaque lecture ne touche que sa clé et sa préférence d'appareil ; aucune écriture |
| Cloisonnement | La copie navigateur d'`info` n'est jamais proposée pour `contact`, ni pour un autre admin ; une préférence d'appareil reste confinée à son scope |
| Éditeur | L'éditeur affiche l'adresse de la boîte demandée et son texte ; dans les six langues (`fr`, `en`, `tr`, `ar`, `ru`, `uk`), aucune trace de l'autre boîte |
| Brouillon | La signature capturée à la création reste celle du brouillon même si la préférence globale change ensuite ; l'aperçu ne contient jamais la signature de l'autre boîte ; sans signature incluse, « Signature non incluse » s'affiche et le texte envoyé est le corps seul |
| Réponse et transfert | La signature est celle de la boîte expéditrice, jamais celle du correspondant ; le séparateur exact est `\n\n-- \n` ; le corps transféré reste intact et la signature s'ajoute à la fin |
| HTML dangereux | `img`, `script`, `svg`, `a href=javascript:`, `iframe`, `style`, `b onmouseover` : jamais rendus comme balises (échappés en `&lt;`), le texte envoyé reste du texte brut ; NUL, C1 et dépassement de 1 200 caractères refusés |
| Texte de secours | Aucune signature ne remplace un brouillon vide ; pas de repli sur une copie périmée pendant une synchronisation ; le choix explicite de l'appareil prime ; message vide ou signature vide ne produisent pas de séparateur orphelin ; un texte invalide affiche l'alerte et désactive les deux enregistrements |

### `client/src/pages/admin/AdminMailbox.signature.test.tsx` — 5 cas

Le composant `AdminMailbox` est réel ; seuls le réseau tRPC, l'authentification
et les sous-panneaux sont des doubles. Le rendu passe par un harnais minimal
(pas de DOM de test installé : `jsdom` n'est pas une dépendance du dépôt).

| Cas | Ce qui est vérifié |
|---|---|
| Changement de boîte | La requête `signatureGet` suit la boîte (`{owner, account:"info"}` puis `{owner, account:"contact"}`) ; l'adresse affichée et le texte chargé sont ceux de la boîte choisie ; la liste est demandée pour la boîte sélectionnée seulement ; les deux copies navigateur restent intactes |
| Brouillon | L'aperçu du texte envoyé porte la signature de la boîte, jamais celle de l'autre boîte |
| Réponse depuis Contact | Ouvrir un message reçu sur Contact puis « Répondre » produit un brouillon avec la signature Contact (« Signature incluse »), sans trace d'Info ; décocher « Inclure la signature » retire la signature du texte envoyé sans toucher la préférence globale |
| Brouillon neuf | « Nouveau message », destinataire, objet, corps puis « Envoyer » : l'envoi reçoit `account:"info"`, le destinataire, l'objet et le corps exact `Bonjour…\n\n-- \n<signature Info>` |
| Transfert depuis Contact | « Transférer » ouvre un brouillon dont l'objet est `Fwd: Catalogue pieces`, le destinataire vide, le corps reçu repris, et la signature de Contact (jamais celle d'Info) |

### Suites existantes, non modifiées

- `client/src/pages/admin/MailboxSignature.test.tsx` — 4 cas : copie navigateur
  héritée jamais envoyée automatiquement, préférence d'appareil explicite,
  éditeur privé et six langues, aperçu du brouillon sans injection.
- `server/mailbox-signature.test.ts` — 4 cas : lecture/sauvegarde privées,
  chiffrement, révision obsolète en conflit, validation avant tout effet.
  Transport et base remplacés par des doubles de test.

## 3. Rejouer sur un poste de développement

Depuis la racine du dépôt, avec les dépendances partagées en lecture seule
(aucune réinstallation, aucun Docker) :

```sh
node node_modules/vitest/vitest.mjs run \
  client/src/pages/admin/MailboxSignature.test.tsx \
  client/src/pages/admin/MailboxSignature.recette.test.tsx \
  client/src/pages/admin/AdminMailbox.signature.test.tsx \
  server/mailbox-signature.test.ts

node node_modules/typescript/bin/tsc --noEmit
```

Résultat de cette recette, le 30 décembre 2026 : **4 fichiers de test, 20 cas
réussis**, 0 échec ; `tsc --noEmit` : 0 erreur. Un seul processus de test
lancé à la fois.

## 4. Points non démontrés

1. **Image ou logo dans la signature** : non activés. Aucun parcours
   « signature avec image » n'est testé parce que le produit ne le propose pas.
2. **Transfert** : le bouton du lecteur est couvert par les tests, mais il n'est
   proposé que sur la boîte locale (pas sur la boîte Resend, qui n'a pas de
   lecture locale). Le message transféré est repris tel quel dans le corps : ni
   les pièces jointes ni l'en-tête d'origine ne sont recopiés.
3. **Rendu réel dans un navigateur** : aucun DOM de test ni navigateur n'est
   utilisé. Le harnais remonte les composants réactifs réels, mais ne vérifie
   ni le focus, ni le clavier, ni la lecture d'écran, ni les styles.
4. **Envoi réel** : le pont Python et le serveur mail n'ont pas été modifiés ni
   exercés. La réception effective d'un message signé, la partie `text/plain`
   sur le fil SMTP et l'absence de `multipart/HTML` ne sont pas vérifiées ici.
5. **Chiffrement côté serveur** : démontré par les doubles de test de
   `server/mailbox-signature.test.ts`, pas sur PostgreSQL réel.
6. **Six langues** : les libellés sont vérifiés comme présents dans les six
   langues, sans relecture linguistique.
7. **Copie navigateur héritée** : la migration d'une ancienne clé vers la clé
   par boîte est testée en lecture et en résolution, pas par un parcours
   d'interface complet.

## 5. Fichiers de cette livraison

- `client/src/pages/admin/MailboxSignature.recette.test.tsx` (nouveau)
- `client/src/pages/admin/AdminMailbox.signature.test.tsx` (nouveau)
- `docs/recette-AC-180.md` (ce document)

Aucun autre fichier n'est modifié. Aucun courriel, push, fusion ni déploiement.
