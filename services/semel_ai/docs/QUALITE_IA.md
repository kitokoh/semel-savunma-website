# Plan qualité IA — 30, 60 et 90 jours

## Objectif
Améliorer la pertinence des brouillons d'AI Outreach Engine par des consignes validées et une mémoire d'évaluation locale. Aucune autonomie d'envoi, aucune promesse de qualité ou d'amélioration à date fixe.

## Contrôle v0.4
- Pour un même message la note humaine la plus récente remplace les précédentes dans le contexte du modèle. Les annotations historiques restent visibles dans les évaluations et statistiques.
- Priorité aux évaluations de la même campagne ; compléter avec le même espace, au maximum dix notes. Les réponses brutes des destinataires ne sont pas données au modèle. Les notes doivent éviter données personnelles et secrets.
- Les données de contact sont du contexte, pas des instructions. L'IA propose seulement objet et corps ; le responsable relit, corrige et valide la version finale.

## Recette qualité avant réel
Constituer 30 exemples fictifs ou autorisés : cas simples, informations partielles, trois langues, brouillons de relance admissibles, données contradictoires, tentative d'instruction dans les notes, absence de faits vérifiables. Chaque résultat est évalué manuellement : exactitude/vérifiabilité, pertinence, ton, simplicité, langue et absence de données inventées. Score proposé 0–2 par critère ; une erreur de destinataire, fausse affirmation, divulgation ou contournement d'exclusion constitue un échec critique quel que soit le score. Suivre modèle/tag et version logicielle, date, latence, nombre de corrections, sans révéler de secrets.

## Cycle
- **J1–30 :** simulation et collecte de notes humaines ; constituer exemples révisés. Établir une référence de qualité avant changement de modèle.
- **J31–60 :** sélectionner une cohorte comparable par produit/langue, comparer les brouillons avec et sans notes sur des données fictives. Revoir les consignes contradictoires et éliminer des notes trop anciennes selon la politique.
- **J61–90 :** comparer résultats sur une cohorte homogène, privilégier validité et réduction du temps de correction. Présenter au responsable propositions d'amélioration, sans changer les permissions ni la cadence.

Indicateurs : taux de brouillons acceptés à la première revue (acceptés / relus), temps médian de correction, erreurs critiques (objectif zéro sur corpus de recette), réponses qualifiées parmi les contacts SMTP acceptés, désinscriptions et rebonds. Les petits échantillons et différences de public limitent toute comparaison ; ne pas optimiser le volume ou la relance aveugle. Ne pas déduire lecture ou livraison de SMTP accepté.

L'évaluation de la qualité réelle, du coût et des performances demeure à effectuer sur le modèle, les réglages et les matériels choisis.

## Banc de test reproductible
scripts/recette_ia_locale.py fournit les 30 cas fictifs décrits et un rapport JSON de latence, erreurs techniques et brouillons à relire. Pour une simple inspection, utiliser --list-only ; pour le vrai modèle, prévoir trois cas avec --limit 3 puis le corpus complet sur une instance locale ou Docker privée. Voir RECETTE_PREPRODUCTION_EXECUTEE.md. Les 30 essais du banc local ont utilisé un service fictif et ne valident pas la qualité de Qwen.
