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
