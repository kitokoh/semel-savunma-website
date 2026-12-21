# Déploiement web : contrôle d’espace et futur reçu d’images

## Ce que ce correctif prépare pour le prochain déploiement

Le workflow de déploiement contrôle le disque Docker immédiatement après
la configuration SSH approuvée, avant d’archiver les sources et de compiler
les images sur le runner. Le même contrôle se répète juste avant leur
chargement sur le VDS : le premier échantillon ne suffit pas. Le seuil
existant reste **5 120 Mio** pour le système de fichiers du répertoire Docker.
L’hôte SSH doit être identifié par les clés déjà installées ; la commande
en lecture seule vérifie que le daemon local annonce le répertoire attendu
`/var/lib/docker`. Si la racine Docker diffère ou ne peut pas être prouvée,
le job échoue sans essayer un autre disque. Si un répertoire différent
devient nécessaire, l’approuver explicitement et vérifier son montage avant
de changer ce contrat.

Le journal public affiche une seule étiquette fixe par appel :

- `SEMEL_PREFLIGHT_READY` : le seuil est atteint au moment du contrôle.
- `SEMEL_PREFLIGHT_WRONG_ARCH` : l’hôte n’annonce pas x86_64.
- `SEMEL_PREFLIGHT_BELOW_FLOOR` : l’espace libre est sous le seuil.
- `SEMEL_PREFLIGHT_UNAVAILABLE` : contrôle impossible ou résultat inattendu
  (connexion ou clé d’hôte, daemon inaccessible, montage ou mesure non
  vérifiés). Aucun message brut, adresse, identifiant d’accès ou chiffre
  d’usage n’est affiché par ces deux étapes.

Un échantillon ne garantit pas la place nécessaire pour extraire des images,
effectuer une migration ou conserver un dump. Ce changement ne mesure ni ne
modifie les volumes, n’efface rien et ne change ni le build Android ni le
contrôle, la publication ou la rétention des APK. Les étiquettes sont testées
avec des simulations locales, et non avec l’accès de production. Les deux
anciens workflows déjà audités conservent le même comportement Android
uniquement avec le nouveau workflow **et** le script exactement relus.
Une modification non relue de cette combinaison bloque une publication
web seule : elle ne déclenche pas de recompilation Android.

## Contrat futur, non raccordé à ce correctif

1. Lier les deux images app et migrate à la révision complète de la source.
   Utiliser les balises immuables `semel-app:rev-<sha>` et
   `semel-migrate:rev-<sha>`, trois labels de provenance fixes (projet, rôle,
   révision), et comparer les deux ID complets côté runner et côté VDS.
   Une balise déjà présente mais liée à un autre ID bloque le flux. Le futur
   environnement Compose doit utiliser explicitement la paire approuvée
   pour tous les usages (activation, migration, reprise), sans retomber sur
   `latest` ni refaire une construction en production.
2. Après le déploiement, la dernière étape validée doit prouver le lien
   `current`, l’ID exact du conteneur web réellement actif, la migration, la
   santé de la base, la réponse publique sur le domaine HTTPS attendu et la
   révision exacte, ainsi que le succès des vérifications d’artefacts
   existantes. Un reçu normalisé peut alors alimenter un registre privé des
   **images web seulement** : empreinte d’instance Docker attendue, révision
   et deux ID intégraux. Aucun historique d’artefacts, contenu, identifiant
   d’accès, empreinte de serveur ou ID d’image dans les journaux publics.
   Une sortie JSON fournie manuellement ne prouve pas ces événements.
3. Rendre durable et atomique l’ajout du reçu sous un verrou VDS partagé par
   tous les écrivains autorisés. Le groupe GitHub Actions de production
   coordonne les jobs de ce dépôt mais pas les opérations SSH manuelles ou
   les autres projets. Les images orphelines, les tags mutables, les builds
   ou déploiements ratés et les révisions qui précèdent le registre ne sont
   pas crédités rétroactivement. Une répétition d’un reçu identique peut
   être idempotente ; une révision liée à d’autres ID est un conflit.
4. L’image active, les deux dernières paires de repli vérifiées, les
   références parkées et tous les conteneurs existants, y compris arrêtés
   ou liés à un autre projet, sont protégés. Pendant une période d’observation
   aucune suppression n’est faite, même sur une vieille paire app/migrate.
   Les couches partagées, le cache de build et les autres consommations de
   disque restent des sujets distincts. La mise en service d’un nettoyage
   exigera une autre revue, un inventaire vérifié et l’accord explicite
   sur un plan borné. Aucun nettoyage automatique n’est câblé ici.
