# TED : preuve hors ligne pour la veille agricole civile

Ce module n’est relié à aucune page, base, tâche, messagerie ni requête réseau.
La liste d’organismes approuvés est vide par défaut. Ne pas renseigner cette
liste depuis un champ libre : seuls des identifiants de registre d’organismes
civils vérifiés, jamais des identifiants de personnes physiques, peuvent y entrer.
La première version n’accepte que les identifiants numériques et codes pays TED
à trois lettres. Une même référence doit correspondre à un seul pays vérifié.
Aucun flux ou document brut ne doit être journalisé, affiché ou conservé.

L’[API publique TED](https://docs.ted.europa.eu/api/latest/search.html) documente
la recherche sans authentification. Le [guide des requêtes expertes TED](https://ted.europa.eu/en/help/search-browse)
et le [dictionnaire des champs](https://docs.ted.europa.eu/ODS/latest/reuse/field-list.html)
documentent l'identifiant de l'acheteur, son pays, les codes CPV, le titre de
l'avis et la date limite. Le module combine les codes [16810000 et 16000000](https://docs.ted.europa.eu/eforms/latest/reference/code-lists/cpv.html)
avec les couples identifiant/pays et les critères agricoles positifs. Aucun mode
de recherche généraliste, pagination automatique, contact, ni export n’est prévu.

La projection ignore les noms, coordonnées, liens renvoyés et texte original.
Le titre n’est lu qu’en mémoire et comparé à des libellés agricoles exacts ; il
n’est jamais émis. Un lien officiel est reconstruit pour un numéro de publication
validé selon la [documentation TED](https://ted.europa.eu/en/simap/developers-corner-for-reusers).
Un code général seul ne suffit pas ; une donnée manquante, non reconnue, ambiguë,
arrivée à échéance ou un avis dupliqué est exclu. Les résultats restent
« à vérifier », car un titre et un code ne prouvent pas le périmètre complet
ou l’admissibilité de l’entreprise. La mise en service nécessite une liste civile
vérifiée, une validation de conformité, ainsi que la confirmation manuelle du
périmètre exclusivement agricole d’un avis avant tout usage.

Le format accepté est volontairement étroit (racine JSON notices, chaînes ou
petites listes simples ; titre exact français/anglais ou dictionnaire localisé).
Le mode ACTIVE, la syntaxe combinée et la représentation réelle des valeurs
devront être confirmés sur un jeu civil autorisé avant tout raccordement.
Pas de données collectées, d’achat, d’autorisation marketing ni d’envoi.
[Conditions de réutilisation TED](https://ted.europa.eu/en/legal-notice).

Fixture : node --experimental-strip-types --test scripts/test-civilian-agriculture-ted.mjs

## Veille en semaine

Le démarrage depuis l’application est désactivé par défaut. En production, laisser
`AGRICULTURE_TED_READ_ONLY=0` tant que la configuration et la conformité ne sont pas
validées. La valeur `1` autorise seulement le transport sortant, sans lancer une
recherche avant activation explicite par un super-administrateur dans Intégrations.
Le panneau, l'historique et les alertes sont réservés aux administrateurs. L'arrêt
révoque les résultats du jour en cours, mais n'annule pas une requête déjà partie.

Pilote limité à [INRAE (France)](https://www.inrae.fr/mentions-legales)
et [Teagasc (Irlande)](https://teagasc.ie/about/our-organisation), ce dernier relié
à son numéro de registre par [l'avis TED 235952-2026](https://ted.europa.eu/en/notice/235952-2026/html).
Il ne couvre pas tous les acheteurs, pays, langues ni les avis hors TED.
Les rapprochements positifs restent « à vérifier » ; ni un CPV ni l'intitulé
ne prouvent que tous les lots ou l'entreprise sont admissibles.

Une seule recherche par jour du lundi au vendredi à 05 h 00, heure d’Istanbul
(`Europe/Istanbul`), si l’application est en ligne. Aucun passage samedi ou
dimanche ; aucun calendrier de jours fériés n’est appliqué. Le bail persistant
et atomique entre instances conserve sa clé de date UTC : un passage déjà
réclamé ce jour-là n’est jamais rejoué après un redémarrage ou un changement
d’horaire. Un démarrage après 05 h 00 permet seulement le passage du jour
éligible, jusqu’à minuit à Istanbul. Jamais de rattrapage des jours passés
ni de nouvelle tentative automatique le même jour. L’interface affiche les
heures des passages et du prochain contrôle dans le fuseau d’Istanbul.
Une réponse incomplète, malformée, en erreur ou dépassant 20 avis/128 Kio ne vaut
jamais « zéro résultat ». Historique de 14 passages ; si TED retourne des lignes
mais aucune n'est retenue, le compteur source reste distinct du compteur retenu.
Les échéances affichent le jour civil TED, pas une heure, et excluent le jour même.

Le stockage ne garde que les références et échéances admissibles, les dates de
première détection et les compteurs/codes d'état. Pas de données personnelles,
contenus bruts de réponses, listes de prospection, pièces jointes, simulation
d'achat, envoi Mailbox ou notification extérieure. La première détection persistante
permet au tableau de bord de dédupliquer ses alertes ; les jours vides ou en erreur
ne créent aucune alerte nouvelle, mais les alertes précédentes encore non lues
restent disponibles jusqu'à leur échéance. Un échec efface la liste des résultats
du passage courant au lieu de présenter d'anciens avis comme fraîchement vérifiés. Aucune validation de bout en bout n'a été réalisée avec un avis positif
réel ; les tests d'exécution utilisent une réponse TED simulée.
