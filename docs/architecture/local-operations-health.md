# Tableau de santé locale

Dans **Administration → Intégrations → Supervision**, le nouveau panneau de
santé apparaît avant les deux panneaux fournisseurs existants. Il interroge
`operationsHealth.status`, une requête tRPC réservée au rôle admin. La
réponse est privée, non conservée en cache HTTP. La consultation est
indépendante des paramètres Sentry et PostHog : aucun appel ni envoi aux
fournisseurs n'est nécessaire.

- **Serveur** : la réponse à cette requête atteste seulement que le processus
  a répondu à l'instant indiqué ; pas que tous les services sont disponibles.
- **Base de données** : réutilise le contrôle existant de disponibilité du
  schéma et du nombre de migrations, sans restituer de détail libre du pilote.
  La dernière mesure est datée ; les requêtes simultanées partagent la même
  sonde, et une mesure achevée peut être réutilisée pendant 15 secondes.
  Une sonde qui dépasse cinq secondes est signalée comme non vérifiée ; elle
  ne provoque pas de nouvelles sondes pendant qu'elle reste en attente.
- **Contrôles DB** : nombre de sondes non prêtes rapporté au nombre de
  sondes terminées déclenchées par ce panneau, dans le processus courant,
  par minute de fonctionnement (minute courante et 59 précédentes). Une
  sonde partagée ou une lecture encore en cache n'est pas comptée une
  seconde fois ; une sonde non terminée reste exclue. Mémoire constante,
  pas de journal, aucun identifiant, chemin, contenu, heure individuelle
  ni exception conservés. Le compteur repart de zéro au redémarrage.
  Ce n'est ni un historique d'incidents de l'API, ni une mesure exhaustive
  de disponibilité.

Le panneau est actualisé chaque minute en premier plan et manuellement.
Une erreur de lecture masque les valeurs précédentes et affiche un état non
confirmé. Les tests portent sur les droits de l'API HTTP, les états et limites
de la sonde, les fenêtres du compteur ainsi que l'intégration SSR dans
l'onglet existant et les six langues. Une recette sur un déploiement réel
reste nécessaire. Tester les états non prêts uniquement dans un environnement
d'essai isolé.
