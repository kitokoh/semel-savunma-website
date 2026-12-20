# Mailbox de SEMEL

## Lecture et envoi

Les comptes contact et info restent sur la passerelle de messagerie du VDS.
Les dossiers Reçus et Envoyés sont paginés. Le filtre porte uniquement sur
la page affichée. Le message est rendu en texte, sans exécuter le HTML fourni
par l'expéditeur. Resend est consultable séparément si configuré ; la
rédaction individuelle depuis Mailbox utilise le VDS.

Une signature texte peut être mémorisée pour chacun des deux comptes dans
le navigateur de chaque administrateur. Ce réglage n'est ni un fichier
confidentiel ni un réglage partagé : effacer le stockage du navigateur
l'efface. Le compositeur affiche la signature avant l'envoi. Le bouton
Envoyer est la seule action qui remet le message à Postfix. Le statut «
En file d'attente » ne signifie pas livré au destinataire.

## Aide à la rédaction

Ne jamais transmettre le courrier à une API cloud. L'ancien chemin de
rédaction OpenRouter de Mailbox n'est plus exposé. Le brouillon part
uniquement de consignes saisies par l'administrateur ; ni le destinataire,
ni le courrier d'origine, ni les pièces jointes ne sont transmis au modèle.
L'IA peut se tromper : relire le brouillon avant de l'insérer puis de l'envoyer.
Utiliser cette aide pour la correspondance administrative ordinaire, jamais
pour automatiser la vente ou l'approvisionnement de matériel militaire.

Dans Administration → Intégrations, vérifier la disponibilité du modèle
local. Chrome peut utiliser Gemini Nano sur l'appareil s'il est pris en
charge ; le téléchargement initial du modèle peut nécessiter une connexion.
La rédaction manuelle reste disponible sur les autres navigateurs. Le
modèle serveur, s'il est équipé, est optionnel, désactivé par défaut et
ne doit jamais être rendu public. N'activer aucun plan facturé.

## Vérification avant mise en ligne

- Sur une instance de test, ouvrir les deux boîtes avec un compte
  administrateur. Vérifier lecture et réponse, changement de dossier,
  filtre local, et mise en page étroite.
- Utiliser uniquement des notes fictives pour tester le brouillon. Vérifier
  que son insertion ne déclenche aucun envoi et que la rédaction manuelle
  reste disponible en cas d'échec du modèle.
- Enregistrer deux signatures différentes et vérifier le contenu d'un
  message de test pour chaque compte. Ne pas utiliser de client réel.

### Modèle serveur facultatif

Sur un hôte dont la capacité a été vérifiée, fournir au conteneur de
l'application `SEMEL_LOCAL_MAIL_DRAFTS_ENABLED=true` et, si nécessaire,
`SEMEL_LOCAL_MAIL_DRAFT_MODEL=qwen3:4b`. Le modèle doit être déjà présent
sur une instance Ollama sans accès cloud (`OLLAMA_NO_CLOUD=1`). Relier
l'application et Ollama sur un réseau Docker interne avec l'alias
`ollama-mail-draft`, sans publier le port 11434. Le serveur n'accepte
aucune URL de modèle fournie par un administrateur et refuse de se
connecter à une adresse non privée. La carte Intégrations indique la
configuration, pas la disponibilité du modèle. Après configuration,
vérifier un brouillon fictif. En cas de panne, désactiver le réglage ;
aucune bascule vers une API cloud ne se produit.
