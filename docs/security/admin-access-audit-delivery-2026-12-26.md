# Lot admin — 26 décembre 2026 (recette de développement)

Base de travail : `a4b9a19e276b2467f1aa6bb89ca6ec4110216adf`.

## Droits (#128)

La correction de rôle est déjà intégrée par la PR #143. Le contrôle de production
[recovery #4](https://github.com/kitokoh/semel-savunma-website/actions/runs/51925599336)
(révision `e19ceb1`) est terminé avec succès : le job `verify` exige que
l'identifiant configuré corresponde à un compte administrateur et ne transfère
pas de données métier. Trois tests de régression ciblés réussissent également
sur la base de ce lot. Le lien avec le titulaire approuvé et les quatre
parcours d'écran réels restent à vérifier hors de ce rapport. Aucun rôle changé.

## Contacts manuels

Administration → Contacts : créer une adresse à qualifier, sans envoi ni
inscription à une campagne. Un doublon casse-insensible conserve son état,
sa catégorie et son historique, y compris s'il est archivé. Les tests de
stockage (30) et les tests ciblés routeur/interface (17) ont été rejoués sur
le lot. Aucun compte ni contact réel utilisé.

## Communications, IA et supervision

Les mécanismes de test des communications, les réglages IA et Sentry/PostHog
existent déjà dans la base. 76 tests ciblés passent sur la base exacte :
configuration des clés, brouillons locaux, routes et transports simulés,
enveloppes d'erreur autorisées et signal de fonctionnement technique.
Aucun appel fournisseur ni activation n'a été effectué. Les résultats ne
prouvent ni la livraison d'un mail ni la réception effective d'un signal
externe en production ; ces validations sont des étapes séparées et doivent
être effectuées avec un compte de test et l'accord approprié.

## Limites de livraison

Voir `login-audit.md` pour le périmètre #181 et ses limites. En particulier,
aucune mesure d'audience liée à une personne, aucun événement de catalogue,
commande, recherche ou contenu libre n'est collecté. Pas de publication,
de fusion, de déploiement ou de migration sur la base de production par
ce livrable. Le lot nécessite le contrôle de migration officiel dans un
environnement jetable et la validation des écrans avant mise en service.

## Résultats du lot assemblé

- 24 tests Vitest ciblés : contacts (17) et journal/expiration (7).
- 3 tests de régression des autorisations dans le routeur.
- 30 tests Python du pont de messagerie.
- TypeScript : `tsc --noEmit` réussi, sans diagnostic.
- 76 tests supplémentaires sur la base exacte (IA/supervision) réussis.

La rétention est appelée au démarrage puis chaque heure en production ;
les tests simulent ces appels. La migration PostgreSQL n'a pas été exécutée
contre un serveur jetable (serveur et Docker indisponibles dans cet environnement).
L'OAuth reste hors périmètre de cette version : le SDK ne fournit pas de hook
de réussite externe approuvé. La collecte IP reste désactivée par défaut jusqu'à
validation de la frontière proxy et de la réception des en-têtes fiables.
