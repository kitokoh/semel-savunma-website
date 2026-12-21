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
