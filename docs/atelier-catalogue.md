# Atelier du catalogue SEMEL

Les deux boutons se trouvent dans **Administration → Produits**, à côté de la création classique. Seuls les administrateurs y ont accès.

## Photo + NSN

1. Saisir un NSN de 13 chiffres, avec ou sans tirets. Si la photo montre deux pièces superposées, indiquer d’abord celle du haut puis celle du bas.
2. Choisir la fiche exacte lorsque plusieurs fiches portent le même NSN. Une fiche désactivée ne peut pas recevoir la photo. Pour une nouvelle pièce, vérifier la catégorie, les noms et les traductions.
3. Photographier la pièce ou importer un JPEG, PNG ou WebP de 8 Mio maximum. Une caméra indisponible dans le navigateur peut être remplacée par l'import depuis la galerie.
4. Choisir l’original, le nettoyage local ou la préparation OpenAI. Seule la préparation OpenAI transmet la photo et les NSN au fournisseur. Elle peut proposer des libellés et un marquage. La génération d’images peut modifier des détails et des chiffres.
5. Comparer au cliché initial. Vérifier les dimensions apparentes, les perçages, les numéros, les inscriptions et le droit de diffusion avant de confirmer. Conserver le cliché source. En cas de doute, choisir l’original.
6. Publier après validation. Une fiche existante conserve sa couverture, ses tarifs et ses informations. Une fiche sans photo reçoit une image principale. Deux fiches sont traitées ensemble. Les nouveaux produits sont classés initialement dans « Diğer Ürünler » et peuvent être précisés dans l’éditeur classique.

## Étiquettes

- Rechercher un produit par NSN, code, numéro de pièce ou nom. Pour un produit sans NSN valide, le code catalogue sert d’identifiant.
- **Générer** utilise le modèle SEMEL 70 × 30 mm par défaut. Les formats compact 45 × 20 mm et technique 90 × 40 mm sont également disponibles. Le format technique affiche aussi la désignation turque.
- **Enregistrer** conserve la référence, le nom et le modèle. L’historique montre les 100 derniers enregistrements. Télécharger le SVG pour figer également le logo actuel.
- Imprimer à 100 % sans ajustement automatique ou enregistrer en PDF depuis la fenêtre d’impression. Mesurer une première impression avant de lancer une série.
- La consigne libre permet de préremplir le NSN et de demander un format à l’IA. Exemples de demande possibles dans le champ prévu sur la page
  - Petite étiquette pour 2520-01-067-8933
  - 2520-01-061-5766 için teknik etiket
- Le modèle remplit la mise en page avec les valeurs du catalogue. Le nom de marque et le NCAGE TN127 restent fixes. L’IA ne modifie ni les numéros ni les données de stock.

## Configuration et mise en service

Le super administrateur configure ou efface la clé dans **Configurer OpenAI**. Ne saisir la clé que par une connexion de confiance. Les modèles locaux et le nettoyage local restent disponibles sans clé. Les requêtes IA peuvent entraîner des frais. Ne transmettre que les images autorisées pour traitement externe.

La migration 0069 ajoute la table catalogue_labels. Une fusion sur main n’installe aucune version sur la VDS. Avant diffusion, contrôler les images tierces référencées par 0068 et leur autorisation de publication, vérifier la sauvegarde, les journaux de migration et la capacité du serveur. Après diffusion, contrôler la caméra sur un téléphone, le SVG, l’impression, le nettoyage local, le statut de connexion OpenAI et la galerie d’une fiche de test.
