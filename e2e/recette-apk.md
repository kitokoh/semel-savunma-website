# Téléchargements Android — recette #98

Depuis la racine, compiler le site puis lancer la suite sur un port local libre.

```sh
npm run build:web
cd e2e
npm install --ignore-scripts --no-audit --no-fund
npx playwright install chromium
npm test -- apk-98.spec.ts
```

Le test utilise les routes du site compilé. Les données du compte et les réponses
aux sondes de téléchargement sont simulées. Les requêtes externes sont bloquées.
Il contrôle l’accès visiteur, les erreurs 401, 403 et 404, les réponses vides ou HTML,
le lien du client et les deux liens réservés à l’administration. Il vérifie les
libellés, la direction du texte et l’absence de débordement à 360 et 1440 pixels
dans les six langues. Les captures en français restent dans le dossier local
`test-results`, exclu de Git.

Les tests ne téléchargent aucun exécutable. Une installation Android réelle,
le contrôle de sa signature et une mise à niveau avec données hors ligne
relèvent de la recette sur téléphone.
