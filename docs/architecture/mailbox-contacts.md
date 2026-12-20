# Carnet d’adresses Mailbox (VDS)

Dans **Administration → Mailbox → Contacts**, le personnel autorisé peut
rechercher les adresses, qualifier manuellement un contact, l’archiver
et télécharger le résultat du filtre en CSV. L’état « qualifié » résulte
d’une action humaine ; il n’atteste ni l’identité, ni le consentement
à recevoir des communications. Chaque ligne distingue toujours un
expéditeur observé (non vérifié) d’un destinataire d’un envoi.

## Collecte

- **Envoyés** : l’adresse est observée après l’acceptation d’un message
  individuel de `info` ou `contact` par Postfix. Une remise à un
  serveur distant n’est pas garantie. Une erreur du carnet ne change
  pas le résultat de l’envoi. La saisie d’un brouillon ne crée rien.
- **Reçus** : le processus Mailbox sur le VDS parcourt les fichiers
  `new` et `cur` de ces deux boîtes, même si aucun administrateur
  n’a ouvert le site. Il redémarre un parcours au bout d’une minute,
  par petits lots, et conserve en SQLite son point de reprise par boîte.
  Le délai peut augmenter si le dossier est volumineux ou inaccessible.
  Au premier démarrage après déploiement, les fichiers antérieurs à
  l’activation ne sont pas repris. Un message déjà retiré de la boîte
  de réception avant le parcours peut ne pas être vu.
- Le parcours lit uniquement les en-têtes, et tient compte d’un unique
  `From` valide. Ni le corps, ni la pièce jointe, ni le nom affiché,
  ni `Reply-To`, `CC` et `BCC` ne sont enregistrés dans le carnet.
  Les boîtes internes SEMEL, les expéditeurs de rebond et de type
  no-reply, et les listes/réponses automatiques identifiables par leurs
  en-têtes sont exclus. Ce filtre n’est pas une authentification.
- Il n’y a pas de récupération des contacts Resend, de transfert vers
  une IA ou d’inscription à une liste marketing.

Les deux tables SQLite sont créées au lancement dans la base du volume
privé existant `mail_sent`. L’actualisation réutilise une adresse
normalisée sans écraser l’état ou la catégorie choisis par l’équipe.
Un contact archivé n’est pas réactivé par l’arrivée d’un message.
Déployer ensemble le code de l’application et le pont Mailbox
(`scripts/mail_bridge.py`). Aucun schéma PostgreSQL ou secret supplémentaire
n’est nécessaire. Les copies hors site de la messagerie ne sont pas
activées par cette fonctionnalité.

## Export et validation

Le CSV UTF-8 inclut l’adresse, l’état, la catégorie et les deux indicateurs
de provenance, sans historique de messages. Les cellules interprétables
comme des formules sont neutralisées. Au-delà de 5 000 résultats, filtrer
avant de télécharger. Conserver l’export dans les emplacements approuvés
pour les données administratives.

En préproduction, utiliser uniquement des messages fictifs : vérifier
l’apparition différée d’un nouvel expéditeur, le dédoublonnage après une
réponse acceptée, la qualification et l’export filtré. Les tests
`python3 -m unittest discover -s scripts -p test_mail_bridge.py`
exercent la passerelle avec Maildir et SMTP simulés.

## Disponibilité et nouvelle tentative

Le carnet est accessible directement depuis `/admin/mailbox?tab=contacts`
avec la session d'administration habituelle. Il n'attend pas la configuration de Resend. Le navigateur vérifie
d'abord le pont privé et le schéma SQLite, puis charge les résultats ;
un carnet joignable mais vide est un succès. Le contrôle `HEAD
/contacts-health` ne lit ni les adresses, ni les messages. Le contrôle
`HEAD /health` du déploiement vérifie aussi le schéma du carnet, en
plus de l'état de la messagerie. Il ne répare pas automatiquement
un stockage existant et ne garantit pas la synchronisation de tous
les messages.

En cas de panne affichée, cliquer **Réessayer**. Les filtres de statut
et de catégorie ainsi que la recherche s'appliquent aussi au CSV.
Laisser les adresses des clients hors des diagnostics et tickets.
