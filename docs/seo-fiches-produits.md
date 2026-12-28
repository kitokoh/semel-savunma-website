# Référencement naturel des fiches produit

Chaque fiche publique est rendue côté serveur à partir des données du catalogue.
Elle expose un titre et une description adaptés à la langue, une URL canonique
stable, les liens `hreflang` des six langues, une image Open Graph, un fil
d’Ariane et un balisage Schema.org `Product`. Le balisage reprend uniquement les
informations présentes dans le catalogue : nom, code SKU, P/N, NSN, catégorie,
plateforme, marque et image. Aucun prix ni disponibilité n’est annoncé, car ces
informations B2B sont communiquées après la demande.

Pour obtenir une fiche réellement utile dans Google, les données du produit
doivent aussi être complètes et vérifiables :

- un nom clair dans chaque langue proposée ;
- une description technique originale, factuelle et lisible ;
- le NSN exact, la référence fabricant et le code interne lorsqu’ils existent ;
- une catégorie et les plateformes compatibles confirmées ;
- une vraie photo du produit, avec un texte alternatif descriptif.

Ne pas remplacer une information absente par une caractéristique devinée ou une
image illustrative présentée comme la pièce. Les fiches sans photo ou avec un
libellé provisoire doivent rester dans la liste de contrôle du catalogue jusqu’à
validation des données. Le sitemap multilingue publie les fiches actives et
utilise le domaine canonique `https://semelsavunma.com`.

## Audit SEO dans l’administration

Administration → Produits → **Audit SEO** lit toutes les fiches actives et
signale chaque champ manquant : nom par langue (TR, FR, EN, AR, RU, UK),
description technique (`specFr`), NSN, P/N, catégorie, plateforme, photo
réellement affichable et nom réduit à une référence. Aucune donnée n’est
inventée ni modifiée par l’audit.

- La liste est paginée ; le compteur indique les fiches actives contrôlées et
  les fiches à corriger.
- **Exporter le rapport SEO (XLSX)** produit un document interne avec le code,
  le NSN, le P/N, la désignation et les champs manquants de chaque fiche
  concernée. L’export est réservé au rôle administrateur et journalisé
  (`catalogue.seoExport`).
- Une photo `web-nsn-*` ou `bing-*` (masquée au public), un visuel de famille ou
  un visuel de marque ne compte pas comme photo utilisable.
- Les pages publiées gardent le titre borné à 60 caractères, la description
  factuelle, le canonical sur le code stock, les liens hreflang des six langues
  et le balisage `Product` sans prix ni disponibilité inventés.
