# Vérifier le sitemap d’information SEMEL dans Search Console

Cette procédure concerne les **12 pages d’information et de politiques** du
site canonique `https://semelsavunma.com`. Elle ne soumet pas les fiches
catalogue ou leurs anciennes routes de sitemap.

## Vérifier le site public

- Ouvrir `https://semelsavunma.com/sitemap-informations.xml`. Il doit répondre
  `200` en XML et lister 12 URL, toutes sous `https://semelsavunma.com/`.
- Dans `https://semelsavunma.com/robots.txt`, la directive de sitemap attendue
  pour le correctif est
  `Sitemap: https://semelsavunma.com/sitemap-informations.xml`.
- Sur `semelsavunma.com.tr` et `www.semelsavunma.com.tr`, vérifier que cette
  URL et une page d’information de chaque langue redirigent en 301 vers la même
  URL sur `.com`. Sur une page cible, vérifier qu’une seule balise canonique
  désigne cette page.

## Vérifier Google, sans présumer l’indexation

1. Ouvrir la propriété de domaine `semelsavunma.com` dans Search Console. Si
   elle n’existe pas encore, la créer et vérifier sa propriété DNS avec le
   jeton Google déjà publié pour `.com`.
2. Sous **Sitemaps**, chercher `sitemap-informations.xml`. Si le sitemap a déjà
   été soumis, ne pas le resoumettre : noter son statut, la date de dernière
   lecture et le nombre de pages découvertes. Sinon, soumettre uniquement
   `https://semelsavunma.com/sitemap-informations.xml` après autorisation.
3. Dans **Inspection de l’URL**, vérifier une page d’information française et
   une turque figurant dans ce sitemap. Distinguer l’URL canonique déclarée,
   celle retenue par Google, et l’état d’indexation.
4. Consigner la date, la version web, le statut du sitemap et le résultat
   d’inspection. Ne pas consigner de jeton DNS ou d’identifiants.

Un XML accessible, un jeton DNS publié ou un statut **Réussite** ne prouve pas
que les pages ont été indexées. La soumission reste une indication pour Google :
[documentation Google Search Central](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
