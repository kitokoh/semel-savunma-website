# Administration : demandes entrantes

Dans **Administration → Communication → Demandes entrantes**, la page
présente deux raccourcis vers les outils déjà habilités :

- **Messages reçus** ouvre la boîte de réception. Le filtre de la messagerie
  porte sur les résultats affichés, notamment l’expéditeur et l’objet.
- **Contacts enregistrés** ouvre l’onglet Contacts. La recherche actuelle
  porte sur l’adresse e-mail. Une fiche ne reflète pas le traitement d’un
  message entrant.

## Suivi interne indépendant

Un administrateur peut créer manuellement un dossier de type **Accès au compte**,
**Aide avec le site** ou **Question administrative**. Les seules informations
enregistrées sont le type, un identifiant opaque, l’état et les dates. Le sens
des changements est **Nouveau → En cours → Terminé**. Les compteurs et le filtre
reflètent les dossiers de cette liste, pas la boîte de réception.

L’API est réservée aux administrateurs. Elle n’accepte aucune note ni adresse,
aucun identifiant de message, de personne ou de commande. Le suivi ne lit pas
la boîte, n’a pas de fonctions d’importation, d’exportation, d’envoi, ni de
raccordement à d’autres services. Les raccourcis n’ajoutent aucun droit aux
écrans existants.

Le tableau utilise une entrée d’application dédiée dans la table existante de
configuration ; aucune migration. Les écritures comparent la révision lue avec
la révision enregistrée pour éviter d’écraser une mise à jour concurrente.
La liste conserve au plus 100 dossiers. Quand elle est pleine, ajouter un
dossier remplace le dossier terminé le plus ancien. Si les 100 dossiers sont
encore actifs, l’ajout est bloqué ; les dossiers actifs ne sont jamais retirés.
