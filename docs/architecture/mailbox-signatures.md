# Signatures privées Mailbox (Info et Contact)

Dans **Administration → Mailbox**, choisissez **Info** ou **Contact**, puis
**Signatures**, en haut de la page ou dans un brouillon. La signature est
en texte brut (1 200 caractères au maximum). Les administrateurs ont chacun
leur propre version par boîte ; un compte ordinaire ne peut pas y accéder.

- **Conserver sur cet appareil** ne transmet rien au serveur. Une ancienne
  signature de ce navigateur n’est jamais envoyée automatiquement ; on peut
  charger sa copie dans l’éditeur et décider où l’enregistrer.
- **Synchroniser avec mon compte** chiffre et enregistre volontairement
  la signature sur le serveur SEMEL. Elle est alors accessible depuis les
  appareils où le même compte administrateur est connecté. Les copies du
  navigateur restent conservées. Une nouvelle version sur un autre
  appareil bloque l’enregistrement jusqu’à vérification. Pour supprimer
  une signature synchronisée, enregistrez un texte vide ; la version vide
  empêche une réimportation automatique d’un ancien texte.
- Un nouveau brouillon reprend la signature applicable à sa création.
  Le choix **Inclure la signature pour ce message** est propre au brouillon.
  Enregistrer un autre texte dans l’éditeur ne modifie pas les brouillons
  existants ; utilisez **Utiliser la dernière signature enregistrée** si
  vous le souhaitez. Si le chargement échoue et qu’aucune signature locale
  n’a été explicitement sélectionnée, le brouillon reste sans signature.
- **Aperçu du texte qui sera envoyé** affiche le corps et le séparateur
  exacts, sans faire un envoi. La limite du corps complet, avec signature,
  reste de 50 000 caractères.

Les signatures synchronisées utilisent le stockage de préférences chiffrées
existant, avec une clé interne spécifique à l’administrateur et à sa boîte.
Aucune migration de schéma. Les réponses sont privées et non mises en cache
HTTP ; une identité indiquée dans la requête ne peut pas remplacer
l’identité authentifiée. Aucun texte de signature n’est ajouté aux appels de
brouillon IA et ni l’enveloppe d’envoi ni le transport SMTP ne sont modifiés.

Les signatures HTML avec logo/images ne sont pas activées tant que la
passerelle SMTP VDS ne prend pas en charge un assainissement HTML strict et
l’envoi multipart/HTML vérifié dans les clients mail cibles (#180).
