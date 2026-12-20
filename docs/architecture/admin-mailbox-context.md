# Assistance locale sur les messages Mailbox

L’assistant de lecture disponible sous un message des boîtes VDS `info` ou
`contact` utilise exclusivement l’API intégrée au navigateur. Il ne se
replie jamais sur un fournisseur cloud ou un modèle distant. Il peut demander
le téléchargement initial du modèle par Chrome. Vérifier la compatibilité
du navigateur et de l’appareil. La messagerie reste utilisable sans IA.

L’opérateur choisit de reprendre un extrait du message, le revoit avant
traitement et peut coller les extraits pertinents d’autres messages pour
résumer une discussion. L’outil ne recherche pas d’autres messages,
n’ingère ni pièces jointes ni contacts et ne lit rien en arrière-plan.
Aucun extrait ni résultat n’est persisté par cet assistant. Il est annulé
lorsqu’on change de message.

- **Réponse** : une proposition peut être insérée dans un brouillon lié au
  message. La signature, le destinataire et le bouton Envoyer restent gérés
  par le compositeur ; la génération ne lance aucun envoi.
- **Résumé** : porte sur les extraits choisis et n’a pas de bouton d’envoi.
- **Qualification** : propose au plus une catégorie administrative neutre.
  Ne confirme pas l’identité, ne modifie pas le carnet et n’enrôle personne.

Cet assistant est réservé aux échanges administratifs ordinaires ; pas à
l’acquisition, à la vente, à l’expédition, à l’entretien ou à l’utilisation
d’armes, de munitions ou de composants propres à un système d’armes.
Relire les propositions et vérifier les informations par un autre moyen
avant toute action.

Contrôle navigateur sur données fictives : ouvrir un message dans Mailbox,
examiner un extrait et lancer chaque mode. Une réponse ne doit quitter le
panneau que via « Insérer dans un brouillon », sans déclencher l’envoi.
Vérifier que le changement de message interrompt l’opération et que la
lecture/envoi manuel restent disponibles quand le modèle n’est pas pris
en charge.
