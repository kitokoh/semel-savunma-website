# Recette EA · Offre automatique et proforma · #81

Le premier courriel accuse réception. Pour une demande avec des pièces, la file PostgreSQL programme ensuite une réponse dans le même fil après le délai réglé par l’équipe commerciale (5 à 10 minutes par défaut).

## Règles vérifiées

- La réponse exige un tarif applicable pour chaque référence active et chaque quantité, à la date commerciale en Turquie. Sous le minimum, seul un tarif échantillon explicite permet la réponse.
- En cas de prix manquant, la demande reste en attente et la file réexamine les tarifs après une minute. Aucun montant partiel ni PDF ne sort. Une intervention manuelle déjà enregistrée interrompt le traitement automatique.
- La première réponse chiffrée est préparée dans la langue de la demande. Elle comporte la référence de proforma, la révision 1, les lignes, les quantités et les prix, avec un total par devise sans conversion implicite. Transport et taxes restent à confirmer.
- Le PDF reprend les coordonnées commerciales configurées. Il ne porte aucune signature personnelle ni aucun cachet d’un opérateur absent. Il ne tient pas lieu de facture fiscale.
- La migration additive `0141_quote_proforma_archive.sql` crée une archive par demande. La file y enregistre le destinataire, le sujet, le contenu et le PDF avant le premier essai d’envoi. Après un refus du transport, la reprise relit le même document et garde le même identifiant de message. Une incohérence de destinataire ou de numéro bloque l’envoi. Le transport SMTP ne garantit pas une livraison unique après perte de son accusé.
- L’archive appartient à la demande et suit sa suppression. Les documents des commandes déjà acceptées restent dans leur propre circuit. L’archive initiale ne crée aucune commande.

## Reproduire depuis la racine du projet

```powershell
node node_modules/vitest/vitest.mjs run quote-mail.test quote-ea.test contact-queue.test --maxWorkers=2
node scripts/test-migration-upgrade.mjs
```

Les 40 tests ciblés ont réussi. Le second contrôle utilise PostgreSQL 17 isolé et un transport fictif. Il couvre les deux historiques de 58 à 144 migrations, le second passage, la concurrence, les tarifs datés, les devises, le délai et les six langues. Dans `scripts/test-quote-queue.mjs`, le contrôle EA exige un vrai PDF associé à la bonne demande et réutilisé à l’identique après modification du tarif. Le test échoue si l’archive manque.

## Limites

Cette recette ne valide ni une remise à une adresse réelle ni un téléchargement de cette archive depuis le portail. Tester séparément les droits des deux clients, les validations manuelles et la révision acceptée avant la clôture de l’ensemble du ticket #81.
