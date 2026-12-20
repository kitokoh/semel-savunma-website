# Alertes de messagerie dans l’administration

La cloche de la barre supérieure SEMEL indique les courriels reçus par les
boîtes VDS **Info** et **Contact** depuis le dernier acquittement dans ce
navigateur. Le premier affichage prend un point de départ silencieux. Une
arrivée déclenche une alerte visuelle dans l’onglet actif. Plusieurs
messages reçus entre deux relevés font une seule alerte et un seul son, avec
le nombre d’arrivées. Le son est désactivé par défaut, activable depuis la
cloche et indépendant des sons de navigation du site. Il faut parfois le
réactiver par un clic après un rechargement, selon le navigateur.

Le procédé actuel fonctionne dans l’interface web ouverte. Il ne promet
pas de son si l’onglet est masqué, si l’appareil est muet ou si le navigateur
bloque l’audio. Il n’ajoute ni notification système ni intégration externe.

Le service Mailbox ajoute les changements lors de son parcours borné des
Maildirs, déjà utilisé pour le répertoire des contacts. Il conserve des
compteurs et des identifiants de dédoublonnage dans le volume SQLite
existant. L’endpoint administrateur renvoie une génération et deux
compteurs, jamais les sujets, adresses, corps ou fichiers. Il ne reparcourt
pas les dossiers lors d’un appel. L’interface relève le compteur toutes
les 30 secondes dans l’onglet actif ; le service commence ordinairement
un nouveau parcours toutes les minutes. Le délai est donc approximatif et
peut être plus long si le serveur ou les dossiers sont chargés.

Validation sans vrais courriels :

```sh
PYTHONPATH=scripts python3 -m unittest discover -s scripts -p 'test_mailbox_notices.py'
pnpm exec vitest run server/mailbox-notices.test.ts client/src/pages/admin/mailbox-alerts-state.test.ts
```

La cloche **Notifications Mailbox** reste visible pour les administrateurs
même pendant la vérification, sans pont configuré ou en cas de
déconnexion. Le relevé doit avoir abouti pour afficher le compteur
d’alertes non lues. Une vérification en échec ou suspendue masque ce
compteur jusqu’au rétablissement. Les quatre états sont annoncés aux
lecteurs d’écran ; **Activité récente** reste une commande distincte.
Le panneau s’aligne sous la barre sur écran étroit et s’adapte à la
lecture de droite à gauche. Une vérification peut être relancée sans
ouvrir la boîte de réception.

Marquer les alertes comme lues ne change pas l’état des courriels. Le
bouton **Tester le son dans cet onglet** joue une tonalité locale après
un clic, même si le serveur de messagerie est indisponible. Il n’active
pas le son des alertes et n’envoie ni courriel ni notification serveur.
Le son des alertes reste coupé tant que l’administrateur ne l’active pas
explicitement dans ce navigateur.
