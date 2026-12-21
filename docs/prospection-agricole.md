# Prospection agricole civile

Dans l’administration, ouvrir **Prospection agricole**. Trois annuaires
sectoriels publics peuvent être consultés : TARMAKBİR, Konya Agriculture Fair
et EIMA International. Un annuaire n’est ni une liste de prospects
qualifiés, ni un partenaire, ni une autorisation de démarcher. Relire la
fiche à la source et confirmer son périmètre civil avant toute suite.

Il est possible de filtrer les trois annuaires par état et de les marquer
comme consultés, à revoir ou classés. Le suivi concerne l’annuaire, pas ses
entreprises. Il s’enregistre dans le navigateur courant, séparément pour
chaque compte administrateur, et ne se synchronise pas. Ne pas traiter
ce tableau comme un registre d’équipe ou une sauvegarde.

Les URL sont inscrites dans un registre fermé et le suivi n’accepte que
des états prédéfinis. Il n’existe ni champ de coordonnées, ni import CSV,
ni envoi, ni requête vers les annuaires avant un clic. Aucune donnée n’est
lue depuis le catalogue, les devis, les commandes, les stocks, les contacts
ou la messagerie. Les places de marché ou appels d’offres généralistes ne
sont pas importés dans ce module.

Une section séparée propose les pages de recherche officielles non
préfiltrées d’EKAP et TED. Dans EKAP, utiliser les termes
`tarım makinesi yedek parça` ou `traktör yedek parça` ; dans TED, les codes
CPV 16810000 ou 16000000. Ces critères ne prouvent pas l’usage civil :
contrôler la description du marché avant toute qualification. Aucun de
ces portails ou résultats n’a d’état de suivi dans le module.

## Quarantaine locale et simulation de revue

Le tableau accepte uniquement un CSV UTF-8 (24 Kio, 25 lignes maximum)
dont l’en-tête est :

```csv
organization,email,evidence_url
```

L’adresse et la preuve restent **déclarées, non vérifiées**. Le CSV n’est
ni envoyé, ni enregistré, ni lié au module de brouillons ; même une URL
apparemment valide n’est pas inspectée ou approuvée automatiquement.
Les aperçus disparaissent après rechargement ou changement de compte.
Les liens saisis dans le fichier ne deviennent pas cliquables.

La simulation, distincte de cette quarantaine, ne peut produire des
brouillons que pour deux exemples explicitement fictifs en
`example.invalid`. Elle permet un texte commun ou une variante par
société, avec signature, et une validation de chaque destinataire et de
son objet et corps exacts. Toute modification révoque la validation de
simulation, même si le texte précédent est ensuite rétabli. Ces
validations disparaissent elles aussi au rechargement et ne peuvent
déclencher ni autoriser un envoi.

Une phase opérationnelle distincte devra imposer une validation de
l’organisation et une preuve du périmètre agricole civil côté serveur
avant tout brouillon réel. Elle devra figer la liste exacte de
destinataires, l’objet, le corps et la signature (et associer toute
approbation à cette version précise, à l’identité de l’approbateur et à
une échéance). Aucun connecteur, envoi, traitement en lot, ni mise au
carnet d’adresses n’est présent ici.
