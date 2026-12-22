# Administration → Communication

Le centre regroupe des **modèles fixes** en six langues, des procédures
d’utilisation, un **planning de rappels manuels**, des essais et un historique.
Le périmètre est la communication administrative de routine : accès, état
d’un service, test interne fictif. Aucun destinataire, texte libre, pièce
jointe, devis, commande, campagne ou contenu de prospection n’est accepté.
Les envois opérationnels existants ne sont ni configurés ni réécrits ici.

Les administrateurs peuvent consulter. Seul le super-administrateur peut
consigner une simulation, planifier ou clôturer un rappel et lancer les
contrôles serveur. Les dates utilisent le fuseau de l’appareil à l’écran,
puis sont enregistrées en UTC. Le planning **ne programme aucun envoi** ;
« traité manuellement » consigne un suivi de l’opérateur et ne signifie pas
qu’un message a été envoyé, accepté ou reçu. L’onglet conserve les 50
entrées les plus récentes à l’écran.

## Distinguer les vérifications

- **Aperçu** : texte d’un exemple fixe localisé. **Simulation** : consigne
  une opération sans ouvrir de connexion SMTP ni pousser une notification.
- **Serveur accessible** : la passerelle Unix contrôle l’accès aux dossiers
  VDS sans ouvrir de message. Le Postfix local est testé par accueil SMTP
  et EHLO, sans commande MAIL, RCPT ou DATA. Pour IMAPS, un test de
  capacité TLS vérifié utilise seulement le domaine mail de SEMEL et
  CAPABILITY, sans authentification ni consultation de boîte. La disponibilité
  des compteurs d’alertes web ne vérifie pas la livraison sur un navigateur.
  Les contrôles serveur sont limités (un en cours par processus et un nouveau
  lancement toutes les 30 secondes).
- **Notification fictive dans le navigateur** : un clic explicite affiche
  l’exemple et demande de jouer le signal sonore local. Cela n’envoie ni
  notification mobile, ni message à quelqu’un d’autre. Le son réel dépend
  des réglages du navigateur et de l’appareil.
- **Réception réelle** : non testée par ce centre. Elle nécessite un essai
  séparé expressément autorisé et ne doit jamais être déduite de ces résultats.

Le VDS conserve les rappels dans les lignes `comm-plan:` d’`integration_settings`
et les événements dans `audit_log`, accessible selon le rôle. Ils ne contiennent aucun destinataire, texte du message,
secret, identifiant d’authentification tiers ou pièce jointe. Les modifications
de rappels et leur audit sont atomiques. Aucune migration de base n’est requise.

## Tests sur des exemples

```sh
pnpm exec vitest run server/admin-communication.test.ts server/admin-communication-probes.test.ts client/src/pages/admin/AdminCommunication.test.tsx
PYTHONPATH=scripts python3 -B -m unittest discover -s scripts -p 'test_communication_probe.py'
```

## Contrôle automatique facultatif, sans lecture ou envoi

Le sous-panneau **Planning** indique l’état du moteur. Un
super-administrateur peut l’activer, puis inscrire explicitement un
**contrôle unique** à une échéance UTC. Le moteur est **désactivé par
défaut**. L’activer ne modifie pas les rappels manuels, ni ne lance de test
si aucun contrôle n’est sélectionné, dû et encore valide. Le VDS doit être
en mode production avec sa passerelle Mailbox configurée.

La désactivation suspend les départs (un contrôle déjà démarré peut se
terminer). Les contrôles en attente sont conservés et peuvent être annulés.
Un contrôle échu depuis plus de 24 h ne démarre pas. Un droit PostgreSQL
atomique et durable, commun aux instances, impose une prise en charge au
plus toutes les 15 minutes et enregistre la prise avant tout contrôle.
Un contrôle interrompu après cette prise n’est pas rejoué automatiquement.
Aucun mode n’envoie, ne lit ou ne livre de courrier ou de notification
externe. Les résultats se limitent au statut des connexions dans l’historique.

## Recette web : serveur → onglet

Dans **Administration → Communication → Tests**, choisir **Lancer le
test dans cet onglet**. Garder cet onglet actif. La recette distingue :

1. **Test accepté par le serveur** : le serveur a réservé un test purement
   fictif, valable 45 secondes.
2. **Notification de test reçue dans cet onglet** : une autre requête
   authentifiée a effectivement reçu le signal du serveur. Le clic a
   autorisé une tentative sonore ; seul l’utilisateur peut confirmer
   qu’il a entendu le son sur son équipement.
3. **Confirmation reçue par le serveur** : l’onglet a renvoyé un
   acquittement accepté. Un résultat incomplet ne vaut pas confirmation.

Le test appartient au compte administrateur connecté et à l’identifiant
éphémère de cet onglet. Il n’accepte ni destinataire ni texte, ne
déclenche aucun mécanisme Mailbox, ne contacte aucun fournisseur et ne
touche ni les alertes mobiles ni les réglages. Aucun stockage durable,
aucune diffusion à d’autres onglets ni envoi quand le navigateur est
fermé. Une tentative maximum par compte pendant 45 secondes ; un
redémarrage ou changement de processus pendant la recette l’interrompt.
Ce contrôle ne prouve ni un flux WebSocket, ni SMTP, ni Firebase.
