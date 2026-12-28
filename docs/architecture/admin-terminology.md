# Terminologie / Qualité dans l’administration

Le bouton **Contenu du site → Terminologie de l’interface** ouvre
`/admin/terminoloji`, réservé à l’administration. Il explique le rôle
du lexique et affiche un contrôle des textes d’interface fournis avec
l’application pour les six langues. L’en-tête indique les droits :
tous les administrateurs consultent, seul le super-administrateur
modifie les cinq libellés autorisés.

Le turc est la référence des clés. Un texte vide ou absent est compté
comme manquant ; les clés supplémentaires d’une autre langue ne
gonflent pas le total. Il s’agit d’un diagnostic des dictionnaires
compilés, pas d’une mesure de couverture des fiches produits, ni des
textes personnalisés en base.

Chaque carte de langue ouvre un aperçu comparable : recherche par clé,
texte turc ou texte de la langue choisie, filtre Présents/Manquants,
compteur et pagination. Cet aperçu affiche uniquement une liste
explicite de libellés d’interface neutres. Les valeurs du catalogue
et les contenus personnalisés en sont exclus. La couverture globale
et la liste des clés manquantes conservent leurs règles d’origine.

L’explorateur de couverture reste en lecture seule : pas d’appel au catalogue
ni de traduction automatique. Les chiffres restent ceux du dictionnaire
fourni avec l’application et ne changent pas lorsqu’un libellé du menu est
personnalisé.

## Personnalisation limitée au menu d’administration

La carte **Libellés personnalisables** permet de choisir la langue et
l’un des cinq libellés d’interface autorisés (rubrique Contenu du site,
Pages, Contenu, Blog et Médiathèque). Le champ éditable, l’original,
le libellé affiché et l’aperçu sont distincts. L’aperçu n’est visible
que dans la carte et n’écrit rien. **Enregistrer** change ce libellé
dans le menu de bureau et mobile, ainsi que le titre de la barre
supérieure lorsqu’il correspond à la page active. Aucun contenu
public, juridique, d’authentification, de permission, de catalogue
ou d’exploitation n’est modifié.

Un administrateur peut consulter les valeurs ; seul le
super-administrateur peut enregistrer ou rétablir un libellé. Le
texte est limité à 64 caractères, sur une ligne, sans HTML ni
caractères de contrôle. Le marqueur **Personnalisé** indique une
valeur persistée. **Rétablir l’original** demande une confirmation
et enlève uniquement la valeur personnalisée de la clé et de la
langue sélectionnées.

Le stockage est dans les six espaces de noms `admin.ui-labels:<langue>`
de la table VDS existante `integration_settings`. Il n’y a ni migration
ni service externe. Une révision opaque par langue empêche qu’un ancien
aperçu écrase un changement concurrent. Sauvegarde ou rétablissement et
audit se font dans la même instruction SQL ; le journal contient
l’auteur, l’action et la paire langue/clé, mais pas les textes. Sans
valeurs lues ou déjà en cache, le menu conserve les libellés d’origine.
Les droits et routes restent les mêmes.

Contrôle :
`pnpm exec vitest run client/src/pages/admin/admin-terminology-coverage.test.ts client/src/pages/admin/AdminTerminology.test.tsx client/src/pages/admin/admin-shell-controls.test.tsx server/admin-interface-labels-router.test.ts`
