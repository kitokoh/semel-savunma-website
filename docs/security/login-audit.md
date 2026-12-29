# Journal de sécurité des connexions (lot partiel #181)

Ce journal concerne les connexions réussies au moyen d'un mot de passe, pas la
mesure d'audience. Il conserve l'identifiant interne, l'heure UTC côté base,
la méthode attribuée côté serveur et une famille de navigateur à vocabulaire
fermé. Aucune adresse IP n'est enregistrée par défaut (aucune frontière de confiance
proxy n'a été démontrée). La résolution facultative exige un pair socket exact
configuré par SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER et une seule adresse IP
forwarded-for syntaxiquement valide. Ne pas activer tant que le proxy dédié
et sa suppression des en-têtes clients ne sont pas prouvés ; aucun user-agent brut, jeton, mot de passe, recherche,
contenu libre ou événement catalogue/commande. Aucune transmission externe.

Le titulaire Super Admin, vérifié sur chaque appel par le mécanisme existant,
peut consulter le journal d'un seul compte à la fois, par période, 50 lignes
maximum. Les autres profils sont refusés. L'écran est situé dans les comptes,
via le bouton Connexions. Les dates sont présentées dans la langue choisie.

La migration 0125 est enregistrée dans le journal de migrations officiel ; ne
pas créer la table directement en production. La lecture exclut les données
de plus de 30 jours. Une insertion réussie purge les événements expirés. Une
fonction dédiée `expire_login_security_events()` est appelée au démarrage et
toutes les heures par le worker serveur de production, même sans connexion
récente. Un échec est journalisé sans données et retenté au prochain tick.
La rétention physique ne peut pas être garantie pendant une panne prolongée ;
la purge reprend au redémarrage. Vérifier ce worker sur le VDS avant activation. Le déclencheur refuse les mises à jour et les suppressions non
expirées ; il ne protège pas d'un administrateur PostgreSQL privilégié.

## État de la recette et raccordement OAuth à approuver

La migration 0125 figure dans le journal officiel et la CI #559 a validé
le chemin de migration PostgreSQL 17. Le test HTTP local
`server/login-security-http.test.ts` couvre les refus avant toute lecture,
la révocation sur l'appel suivant, la sélection des colonnes autorisées,
l'isolation par compte, la fenêtre de 30 jours, la pagination, le cache
privé et l'échec du journal sans divulgation. Les sessions et la base sont
des fixtures, pas des comptes réels ni une recette VDS.

Restent à vérifier sur un environnement PostgreSQL et navigateur autorisés :
les quatre profils réels, l'identité du titulaire Super Admin, les
en-têtes au niveau du proxy de production, l'écran et le worker de purge.
Le journal d'activité général est distinct de ce journal de sécurité et
n'est pas modifié ici.

**OAuth n'est toujours pas journalisé.** La création du cookie de session
se fait dans `server/_core/oauth-routes.ts`, d'une part après
`setSessionCookie(c, user.id)` pour le callback web, d'autre part
après `setSessionCookie(c, stored.codeVerifier)` lors de l'échange mobile.
Le callback mobile initial n'émet qu'un code temporaire, pas une session.
Le guide AGENT.md interdit de modifier `server/_core/` ; il n'existe
actuellement aucun hook post-succès utilisable depuis une extension
métier. Ne pas enregistrer de succès à partir d'un paramètre d'URL,
d'une redirection, d'un appel du client, ou d'un simple code OAuth émis.

Demander au mainteneur SDK une interface interne post-émission de session,
appelée aux deux points exacts ci-dessus, après réussite de l'émission.
La consommation de l'état/code doit être atomique et vérifiée côté serveur
pour qu'un échange concurrent ou rejoué ne crée pas plusieurs sessions.
Le hook doit recevoir uniquement l'identifiant interne et le contexte
nécessaire à la famille fixe du navigateur, attribuer la méthode `oauth`
côté serveur, garder `trusted_ip` nul et ne jamais recevoir le profil,
l'adresse e-mail, le fournisseur en texte libre, le cookie, le jeton,
le code OAuth ni le User-Agent brut dans le journal. L'échec du journal
ne doit pas modifier le succès de session ; il émet uniquement un
avertissement fixe. Aucun endpoint de déclaration de succès côté client.

Critères de recette du SDK : succès web après émission du cookie ; succès
mobile seulement à l'échange effectif ; aucun événement en cas de refus,
état expiré, échec de fournisseur, échec d'émission ou rejeu ; test de
concurrence avec un seul échange réussi ; insertion simulée en échec sans
divulgation ni échec de session ; validation Google réelle séparée et
autorisée. Ne pas déclarer #181 terminé sur la seule base de cette recette.

## Vérification des droits (#128)

La PR #143 (660abd9) a été fusionnée le 24 décembre. Le contrôle
[recovery #4](https://github.com/kitokoh/semel-savunma-website/actions/runs/51925599336)
sur e19ceb1 rapporte restore et verify réussis. Le contrôle source exige le
rôle admin pour l'identifiant immuable configuré. Cela n'établit pas l'identité
du titulaire approuvé ni les parcours réels des quatre profils. Aucun rôle n'a
été modifié. Révocation uniquement par la procédure administrative/configuration
sûre déjà autorisée, puis vérification au prochain appel API. Aucun identifiant
brut ni secret dans les résultats.
