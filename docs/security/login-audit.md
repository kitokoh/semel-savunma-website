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

La migration 0121 est enregistrée dans le journal de migrations officiel ; ne
pas créer la table directement en production. La lecture exclut les données
de plus de 30 jours. Une insertion réussie purge les événements expirés. Une
fonction dédiée `expire_login_security_events()` est appelée au démarrage et
toutes les heures par le worker serveur de production, même sans connexion
récente. Un échec est journalisé sans données et retenté au prochain tick.
La rétention physique ne peut pas être garantie pendant une panne prolongée ;
la purge reprend au redémarrage. Vérifier ce worker sur le VDS avant activation. Le déclencheur refuse les mises à jour et les suppressions non
expirées ; il ne protège pas d'un administrateur PostgreSQL privilégié.

Restent à vérifier : migration sur PostgreSQL jetable avec l'outil officiel,
test d'expiration/faux en-têtes sur le chemin HTTP authentique, affichage réel
dans l'admin, worker de purge sur PostgreSQL hors trafic. OAuth est dans le SDK core
intouchable et n'est pas raccordé. Le futur raccordement doit utiliser une
interface approuvée après succès de session, jamais une redirection manipulable
par le client. L'identité du titulaire Super Admin en production est hors
de cette recette. Ne pas fermer #181 ni déployer ce lot partiel.

## Vérification des droits (#128)

La PR #143 (660abd9) a été fusionnée le 24 décembre. Le contrôle
[recovery #4](https://github.com/kitokoh/semel-savunma-website/actions/runs/51925599336)
sur e19ceb1 rapporte restore et verify réussis. Le contrôle source exige le
rôle admin pour l'identifiant immuable configuré. Cela n'établit pas l'identité
du titulaire approuvé ni les parcours réels des quatre profils. Aucun rôle n'a
été modifié. Révocation uniquement par la procédure administrative/configuration
sûre déjà autorisée, puis vérification au prochain appel API. Aucun identifiant
brut ni secret dans les résultats.
