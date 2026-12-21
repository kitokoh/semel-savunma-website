# Rétention SEMEL : inventaire local, sans effacement

**Conserver tous les APK sur le VDS pour le moment.** Cela inclut la paire
publiée, toute paire de secours, les anciennes paires même récupérables,
les téléchargements incomplets et les fichiers non recensés. Ce plan
n’exporte, ne télécharge, ne déplace et ne supprime aucun APK.

L’inventaire local est en lecture seule. Il ne prend aucune décision
d’effacement, ne crée aucun rappel et ne s’ajoute ni à GitHub Actions ni au
déploiement. Pendant un transfert ou un déploiement, ne lancer aucune
opération de nettoyage. La sérialisation des déploiements GitHub
Actions ne fournit pas de verrou partagé avec un nettoyage local du VDS :
c’est pourquoi aucune option d’application n’est proposée ici.

## Montants et protection

- Le périmètre est uniquement **/opt/semel/releases/<commit>** et
  **/opt/semel/downloads/mobile/releases**, avec lecture des trois liens
  actifs nécessaires aux vérifications. Le plan ne consulte ni fichiers
  d’environnement, ni bases, volumes, sauvegardes, médias, courrier,
  journaux, images Docker ou autres projets.
- Le pointeur de la version web doit correspondre à la santé confirmée
  (base à l’état **ok**). La paire Stock/Client doit correspondre à sa
  propre empreinte et à la révision APK attestée : cette révision peut
  être plus ancienne que le site. La structure ZIP et l’intégrité
  d’archives ne prouvent pas à elles seules la continuité du certificat
  Android.
- Le dossier courant, au moins les **deux dernières versions précédentes
  dont la santé a été vérifiée** et toutes les références connues
  (montages actifs et arrêtés, candidats et retour arrière) sont
  conservés. En cas d’égalité d’horodatage, toutes les versions
  concernées sont protégées. Un montage sur le répertoire global
  protège toutes ses entrées, sans supposer ce que le conteneur utilise.
- Une ancienne version web n’est marquée **review_only** que si sa
  provenance et la restauration indépendante de son code sont attestées,
  les deux binaires associés sont connus et récupérables d’après des
  preuves distinctes, aucune référence ne la protège et aucun lien,
  montage ou chemin inapproprié n’est rencontré dans son arborescence.
  Une entrée inconnue reste conservée. Ne pas inférer la présence
  d’un APK, ni sa durée de disponibilité, d’une page GitHub Release.
  Un dossier source sans `docker-compose.production.yml` ou sans
  `scripts/rollout.sh` est traité comme incomplet.
- Les APK sont **toujours keep**, sans exception. Une paire de secours
  disponible peut être signalée après vérification d’une des trois
  alternatives récentes accompagnées d’une preuve. L’absence de preuve
  n’autorise aucune suppression.
- Le rapport donne des octets apparents et alloués, pas une garantie
  d’octets libérables. Une empreinte de l’arborescence contrôlée est
  comparée avant et après les lectures. Liens manquants ou discordants,
  fichiers de transition, état concurrent, preuve périmée, référence
  hors périmètre ou état incomplet font refuser le plan, sans liste de
  suppressions.

## Entrée et sortie pour une répétition locale

Sur Linux, utiliser une **copie de travail jetable**, avec un dossier
**releases** et **downloads/mobile/releases**, et des liens portant les
cibles exactes de production. Le lien **current** est une cible logique
absolue **/opt/semel/releases/<commit>** : le script ne la suit pas depuis
la répétition, il ouvre le dossier de la copie par son descripteur. Les
deux liens APK restent relatifs. Aucun chemin sensible ne doit être
donné sur l’entrée standard.

    python3 -B scripts/plan-semel-retention.py --root /chemin/copied-fixture < preuves-synthetiques.json

Le fichier d’entrée JSON est une attestation **locale, approuvée et
expurgée**, et non un dump Docker/SQL ou un état obtenu de confiance par
cet outil. Le collecteur doit inventorier tous les chemins montés par
les conteneurs SEMEL pertinents, y compris arrêtés, les configurations
de candidats et les références de retour arrière. Ne pas y recopier
les variables de conteneurs, noms privés externes ou journaux. Fournir
seulement les chemins normalisés du périmètre SEMEL. Les champs requis :

| Champ | Valeur |
| --- | --- |
| schema | 1 |
| captured_at | horodatage UTC avec Z, de moins de cinq minutes |
| deployment_idle | true seulement après contrôle complet, hors transfert |
| complete | containers, deploys, rollback, staged (liste complète) |
| health | active_release_sha, db_status (ok), retained_apk_sha |
| references | listes running, stopped, candidate, rollback, y compris les listes vides vérifiées |
| release_receipts | objet par SHA : healthy_at, apk_sha, source_sha256, restored_source_sha256, restored_commit |
| apk_receipts | objet par SHA : verified_at, stock_sha256, client_sha256, recovered_stock_sha256, recovered_client_sha256 |

Les deux digests du code restauré doivent correspondre et
**restored_commit** doit identifier la même source. Vérifier les deux
binaires indépendants avant de renseigner leurs digests de secours.
Utiliser **null** pour une preuve de restauration absente. Des
attestations inventées ou incomplètes ne justifient aucune action ;
la copie disponible et ses droits d’accès doivent être vérifiés
séparément. En l’absence de preuve récente et complète, l’exécution
est bloquée, pas de sélection sur la seule date de modification.

La sortie JSON comporte **mode: read_only**, **apply_supported: false**,
**status: review_only** ou **blocked**. Chaque entrée lisible contient
**kind, sha, allocated_bytes, apparent_bytes, decision, reasons**.
Le total de revue couvre uniquement les dossiers web non protégés dont
les preuves sont réunies, jamais les APK. Un autre inventaire peut
agréger les catégories par **kind**, sans additionner les mêmes octets
observés dans Docker et sur un système de fichiers. Une observation
reportée ne vaut jamais autorisation de supprimer.

Rejouer les tests de sécurité et le vérificateur déjà en production
sur fichiers fictifs :

    python3 -B -m unittest discover -s scripts -p 'test_plan_semel_retention.py'
    python3 -B -m unittest discover -s scripts -p 'test_check_retained_apks.py'
