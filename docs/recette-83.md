# Recette 83 — Identité des courriels (lot K)

Deux boîtes fictives `info@example.test` et `contact@example.test` sur un pont
simulé (`SEMEL_MAIL_BRIDGE` pointé sur un socket inexistant, `node:http`
simulé). Aucun vrai courriel, aucun réglage DNS, aucun compte réel, aucun
identifiant.

Les cas de `server/mail-identites.test.ts` couvrent les appels de l'application.
Le lot K complète ces vérifications dans `scripts/test_mail_bridge.py`.

## Ce que le test vérifie

| Cas | Compte sélectionné | Attendu |
|---|---|---|
| Rédaction | `info` | le pont reçoit `action: "send"` avec `account: "info"` |
| Réponse à un message reçu | `contact` | `account: "contact"`, destinataire = adresse de la boîte qui a reçu, `messageId` = fil d'origine |
| Transfert | `info` | `account: "info"`, destinataire tiers, `messageId` conservé |
| Liste | `info` vs `contact` | chaque liste ne contient que les messages de sa boîte, jamais ceux de l'autre |
| Pièce jointe | `info` | la pièce part avec `account: "info"`, jamais avec l'autre |

## Vérification du transport local

Le code des boîtes se trouve dans `scripts/mail_bridge.py`. Pour les comptes
`info` et `contact`, le pont reprend le compte sélectionné pour l’adresse
visible et pour l’expéditeur de l’enveloppe SMTP. Sans champ `Reply-To`
explicite, une réponse revient à l’adresse du champ `From`. Le pont enregistre
ses soumissions dans la table locale `sent`. Cela ne démontre pas une copie
dans le dossier IMAP du téléphone.

Le test Python `test_sender_display_name_preserves_each_smtp_envelope`
contrôle les deux identités sur un relais simulé. Le test des pièces jointes
vérifie le fil et l’archivage. Les envois de devis utilisent un autre circuit,
`server/services/vds-mail.ts`, avec une identité commerciale dédiée.

## Reproduction depuis la racine

Le cas des deux boîtes relit les en-têtes et l'enveloppe capturés par le
relais fictif. Il adresse la réponse au `Reply-To` lu dans le message,
conserve le fil, transfère depuis la deuxième boîte, puis vérifie le
classement des messages envoyés par compte. La sélection du destinataire
dans l'interface est un contrôle distinct.

```sh
node node_modules/vitest/vitest.mjs run server/mail-identites.test.ts
python -m unittest discover -s scripts -p test_mail_bridge.py
```

## Résultats de la revue du 29 décembre

Trois tests du routeur et 38 tests Python ont réussi avec des identités
fictives. Le pont lit le `Reply-To` du message entrant pour préparer la
réponse. Pour les envois manuels, il renseigne l’enveloppe et le champ
`From` avec le compte choisi. Le transfert conserve le lien au message
d’origine lorsque ses références sont transmises. Archiver une fiche de
contact ne retire pas les courriels du compte.

## Limites

Le test ne couvre pas l’application Gmail ni la remise par un fournisseur réel.
Pour établir la cause d’une inversion, comparer la boîte active, l’adresse
d’envoi choisie, le compte SMTP associé et les en-têtes du message remis sur
une boîte de test autorisée. Ne publier ni mot de passe ni journal nominatif.
