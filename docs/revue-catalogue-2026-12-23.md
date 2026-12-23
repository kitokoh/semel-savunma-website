# Catalogue · revue du 23 décembre 2026

## Noms de pièces

Le turc est la source. Les traductions mot à mot ne sont pas enregistrées. Pour l’ukrainien, seuls les termes techniques relus sont proposés, car des traductions russes ont été recopiées dans le lexique existant.

1. Sur une copie locale, lancer `node --import tsx scripts/localiser-catalogue.ts --review=../propositions.json`. Cette simulation lit uniquement les fiches actives. Utiliser un fichier inexistant hors du dépôt.
2. Copier dans un nouveau tableau JSON privé uniquement les objets approuvés. Vérifier le code, la langue, le texte source, la valeur existante et la proposition.
3. Simuler avec `node --import tsx scripts/localiser-catalogue.ts --approved=../selection.json`. Le bilan inclut aussi les noms vides couverts et les descriptions françaises manquantes.
4. Après sauvegarde et validation, ajouter `--apply` pour écrire. Une valeur existante exige la correspondance exacte des cinq champs. Toute ligne retouchée depuis la lecture est ignorée. Relancer la simulation pour contrôler les écarts.

## Visuels

Les huit fichiers categorie-*.jpg sont des pictogrammes de famille. Ils peuvent être reproduits avec Python et Pillow en lançant `python scripts/python/visuel_categorie.py dossier-temporaire`. Comparer les fichiers avant de les remplacer. Ne pas les attribuer en masse comme photos produit.

Les imports web-nsn-* de la collecte automatique ne sont pas affichés comme photos validées. Vérifier la pièce, la référence visible, la provenance et les droits avant de téléverser une photo confirmée dans la fiche via l’administration. Conserver les sauvegardes et les exports de base en dehors du dépôt public.
