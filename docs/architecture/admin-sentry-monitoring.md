# Sentry : signaux serveur facultatifs

Cette intégration est désactivée par défaut. Elle ne comporte ni SDK Sentry
côté navigateur/Android, ni Session Replay, logs, traces, profilage,
source maps, récupération de tickets, accès à Seer ou données de session.
Un signal ne suffit pas à diagnostiquer une erreur : rapprocher son code et la
version des informations internes que l’équipe est déjà autorisée à consulter.
Ce n’est pas un relais des fichiers journaux.

## Activation contrôlée

1. Seulement après accord, utiliser un projet Sentry **privé et dédié**, avec
   les accès les plus restreints, l’option « Prevent Storing of IP Addresses »
   et le filtrage des données actifs. Vérifier les paramètres de facturation
   du compte et laisser la facturation à l’usage désactivée. Le panel n’a pas
   le droit de lire ou modifier ces paramètres chez Sentry.
2. Sous **Administration → Intégrations → Supervision → Sentry**, seul le
   super-administrateur peut enregistrer le DSN de ce projet. Ne jamais coller
   un jeton d’administration. Le DSN n’est jamais retourné au navigateur et
   son remplacement le remet à l’arrêt.
3. Le verrou VDS de production reste **SENTRY_MONITORING_EGRESS=off**
   jusqu’à autorisation explicite. Il doit être passé à l’environnement du
   conteneur (valeur **on**, seulement après autorisation). Un numéro de version
   de production au format vAAAA.M.J-numéro est aussi obligatoire. Avec ces
   deux conditions et un DSN valide, le super-administrateur doit encore
   confirmer puis choisir **Activer l’envoi**.
4. L’**aperçu local** ne contacte jamais Sentry. **Envoyer un signal fictif à
   Sentry** est une action différente, confirmée, uniquement si l’envoi est
   actif ; elle compte dans le même budget que les incidents. Une réponse 2xx
   signifie acceptation HTTP, pas que l’événement est visible dans le projet.
5. Pour arrêter : utiliser **Désactiver l’envoi** ou remettre la variable VDS
   à off. Un appel déjà prêt ou en cours peut finir. **Retirer le DSN**
   désarme également l’envoi et efface la configuration chiffrée.

## Données et garanties

- Les frontières d’erreur passent seulement une catégorie codée dans
  enqueueSentrySignal (pas d’objet Error, requête, route, en-tête ou contexte).
  L’événement comprend un code, un composant générique, la version et
  l’environnement, un identifiant aléatoire et un horodatage à la minute.
  Aucun nom de personne, contenu, IP visiteur, URL, cookie, stack, message
  brut, catalogue ou donnée client n’est joint.
- Le réseau de Sentry voit nécessairement les métadonnées de la connexion
  HTTPS du serveur VDS ; ce n’est pas l’IP du visiteur. Les paramètres de
  confidentialité restent à vérifier dans le projet privé.
- Destination limitée aux hôtes d’ingestion Sentry SaaS de la famille
  o<id>.ingest[.de|.us].sentry.io, HTTPS standard, chemin
  /api/<numéro de projet>/envelope/, aucun suivi de redirection ni relance.
- Budget partagé en PostgreSQL : maximum **30 tentatives par jour UTC**, cinq
  minutes au moins entre tentatives, une seule par processus en cours, timeout
  réseau de 2,5 secondes et respect des indications de limitation pertinentes
  de Sentry (pause plafonnée à 24 h). Aucun envoi s’il est impossible de
  réclamer le budget ; pas de file de données sur disque. Les limites couvrent
  aussi les tests et les tentatives échouées.
- Le plan Developer [affiche actuellement 5 000 erreurs incluses](https://sentry.io/pricing/).
  Le plafond interne n’est pas une garantie de coût pour un compte partagé
  et ne change ni abonnement ni facturation.

Références : [enveloppes d’ingestion](https://develop.sentry.dev/sdk/foundations/envelopes/),
[réponses de limitation](https://develop.sentry.dev/sdk/foundations/transport/rate-limiting/),
[confidentialité côté projet](https://docs.sentry.io/security-legal-pii/scrubbing/).

Tests hors réseau : `pnpm exec vitest run server/sentry-monitoring*.test.ts client/src/pages/admin/SentryMonitoringPanel.test.tsx`.
