# Surveillance technique PostHog (facultative)

Cette option envoie un pouls du processus web, pas les erreurs individuelles
(voir l’intégration Sentry distincte) ni des statistiques de l’activité du
site. Un pouls ne prouve pas que toutes les fonctions sont disponibles ;
une absence peut signaler une panne, une désactivation ou un échec réseau.

- Pas de SDK côté navigateur, pas de capture automatique, de rejeu, de cookies,
  d’identification, de traces de requêtes, de liens, de collectes de données
  du catalogue, de comptes, d’appareils, de fichiers ou de messages.
- Le seul événement est `semel_web_technical_heartbeat`. Son identifiant est
  la constante technique `semel-web-technical-heartbeat`, jamais un identifiant
  de personne. Ne réutilisez pas cet identifiant pour un autre traitement.
  On envoie le jeton d’ingestion et deux réglages uniquement :
  `$process_person_profile: false` et `$geoip_disable: true`.
- Le serveur ne transmet aucune adresse IP de navigateur, ni en
  propriété ni en en-tête transféré. Le fournisseur reçoit toutefois
  l’adresse IP réseau du serveur lors de la connexion HTTPS. Dans un
  projet réservé à ces pouls, activez **Discard client IP data**.
  L’ingestion se limite aux domaines PostHog Cloud EU (recommandé) ou US ;
  les redirections ne sont jamais suivies.
- La base réserve au plus une tentative par heure UTC pour tous les
  processus web : 744 tentatives au maximum sur 31 jours. Un redémarrage,
  un changement de clé, un timeout ou un échec ne rend pas le créneau
  disponible. Ne supprimez pas la ligne technique
  `monitoring.posthog.heartbeat-lease`. Aucun rattrapage ni nouvelle
  tentative, et la surveillance n’est pas nécessaire au fonctionnement
  du site. En cas de restauration du VDS, laissez l’autorisation serveur
  coupée jusqu’à ce que la configuration et le dernier créneau soient validés.
- L’interface rapporte l’acceptation HTTP, pas la présence dans PostHog.
  Vérifiez séparément que le pouls apparaît dans le projet. Les corps de
  réponse et les erreurs du fournisseur ne sont ni lus ni enregistrés.

## Activation volontaire (non réalisée)

1. Dans un projet PostHog distinct, vérifier le plan **Free**, sans activer
   de facturation, et désactiver la conservation de l’IP et les options
   de suivi. Respecter la politique interne avant tout transfert ; si
   l’adresse du serveur ne doit jamais atteindre un tiers, laisser coupé.
2. Avec le gestionnaire de déploiement, autoriser explicitement
   `SEMEL_POSTHOG_HEALTH_ALLOWED=true` dans **l’environnement du processus
   web de production**. Le fichier Compose transmet ce verrou, qui
   vaut `false` s’il n’est pas fourni. Tant que le processus n’est pas
   explicitement autorisé, l’envoi est impossible. Aucune clé de secours
   dans les variables d’environnement.
3. Dans **Administration → Intégrations → Supervision → PostHog**,
   le super-administrateur sélectionne la région du projet et enregistre
   le jeton d’ingestion `phc_`. Il est chiffré dans le stockage des
   intégrations et n’est pas renvoyé au navigateur. L’enregistrement
   laisse l’envoi désactivé. Confirmer séparément le plan sans facturation
   et le réglage IP, puis choisir **Activer l’envoi du pouls**.
4. Désactiver l’option avant tout changement de plan. Le plan, limites
   et réglages de confidentialité ne sont pas vérifiables avec un simple
   jeton d’ingestion. Le quota gratuit est agrégé au niveau de l’organisation ;
   sur Free, la documentation PostHog annonce la suppression du dépassement.
   Ce plafond interne ne couvre pas les autres applications et n’est
   pas une garantie de coût sur un plan payant. Retirer l’autorisation
   du serveur ou désactiver dans le panneau arrête les futurs envois ;
   une requête déjà partie peut se terminer.

Sources officielles : [capture HTTP et événements anonymes](https://posthog.com/docs/api/capture),
[GeoIP](https://posthog.com/docs/libraries/node), [stockage IP](https://posthog.com/docs/privacy/data-storage),
[tarifs](https://posthog.com/pricing) et [limites](https://posthog.com/docs/billing/limits-alerts).

Dans l’administration, ouvrir **Intégrations → Supervision**. Sentry et
PostHog ont des réglages, autorisations et tests distincts. La présence
de l’onglet n’active aucun transfert et ne met en place aucun suivi
client, navigateur ou Android.

Configurer, activer, désactiver ou retirer une clé renouvelle la révision
opaque de ce réglage. Une ancienne confirmation ne permet donc pas de
réactiver un projet après un autre changement. L’horodatage d’affichage
n’est pas utilisé pour comparer les modifications concurrentes.
