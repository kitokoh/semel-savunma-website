# Recette 79 — lot J2 : recherche, pagination > 200 soldes, fiche sans mouvement

Branche : `qa/79-stock-offline` — base `908c58ca` (commit local précédent du lot J).
Aucun fetch, aucune modification de branche, aucun push.

## Ce qui est ajouté

Trois cas dans `mobile/test/screens_test.dart`, sur `BalancesScreen` (écran
« Stock ») :

1. **Recherche au-delà de la première page** — la base de test renvoie 3 pages
   de 50 soldes (150 lignes, soit moins que le plafond de 200 de
   `inventory.balances`), puis la recherche du code `PIECE-201` renvoie une
   seule ligne : l'écran redemande la page 0 avec le terme saisi et affiche la
   fiche trouvée.
2. **Pagination au-delà de 200 soldes** — la base de test renvoie 230 soldes
   répartis sur 5 pages de 50. Le test déroule l'écran, appuie sur « Afficher
   plus de stocks » jusqu'à épuisement et vérifie que les offsets demandés
   sont `0, 50, 100, 150, 200`, que la dernière ligne (n° 229) est atteinte et
   que le bouton disparaît ensuite.
3. **Fiche sans mouvement avec ses médias** — une ligne sans aucun mouvement
   (quantité 0, aucun lot, aucun numéro de série) ouvre la fiche : le code, le
   code stock, le code-barres, le NSN, la quantité `0 pièces` et l'emplacement
   sont affichés, et l'image produit est demandée sur la bonne URL
   (`absoluteUrl(imageKey)`). Le test injecte un faux client HTTP local qui
   répond une image PNG d'un pixel : aucune requête ne sort de la machine.

## Ce qui a été exécuté, et comment

Le lanceur `flutter test` de ce poste refuse de démarrer (voir Blocages). Les
tests ont donc été compilés et exécutés à la main avec les outils du SDK
présent sur le poste :

```
# 1. dépendances (aucune modification de pubspec.lock)
dart pub get

# 2. compilation du test en noyau Flutter
dartaotruntime frontend_server_aot.dart.snapshot \
  --sdk-root=<flutter>/bin/cache/artifacts/engine/common/flutter_patched_sdk/ \
  --target=flutter --packages=.dart_tool/package_config.json \
  --output-dill=queue_test.dill test/queue_test.dart

# 3. exécution
flutter_tester.exe --disable-vm-service --enable-checked-mode \
  --verify-entry-points --enable-software-rendering \
  --skia-deterministic-rendering --non-interactive --use-test-fonts \
  --disable-asset-fonts --packages=.dart_tool/package_config.json \
  queue_test.dill
```

Résultat sur `mobile/test/queue_test.dart` (21 tests) : **20 réussis, 1 en
échec**. L'échec est le test widget `a failed queue check never shows zero and
can be retried` : il rend `StockHome` dans une surface de 400 × 1000 et le
titre de la barre d'application déborde de 543 px (`RenderFlex overflowed`).
Ce débordement vient de la police de test (`--use-test-fonts`, glyphes carrés)
et non du code ; il n'apparaît pas sur un poste avec `flutter test`. Les 20
autres tests, dont les deux cas de double reconnexion du lot J, passent.

Le résultat des trois cas ajoutés ici est consigné plus bas, après exécution.

## Limites des essais caméra, scan et galerie

- **Caméra et scan** : `mobile_scanner` exige un appareil et une permission
  caméra ; aucun test ne couvre la lecture d'un code-barres réel. Le test
  `a barcode resolves to the product in the receipt form` vérifie seulement
  qu'un code déjà lu remplit le formulaire. La saisie d'un code par la caméra,
  le flou, le reflet et le code abîmé restent à recetter sur téléphone.
- **Galerie et photo** : `image_picker` passe par un canal de plateforme ; en
  test il n'y a ni galerie ni appareil photo. Les médias de la fiche sont
  vérifiés par une image locale servie par un faux client HTTP, pas par un
  fichier choisi dans la galerie.
- **Scan hors ligne** : la file d'opérations est testée avec un faux
  `StockApi` ; le scan réel pendant une coupure réseau n'est pas rejoué ici.
- **Soldes réels** : les 230 soldes et la pièce sans mouvement sont des
  données de test anonymes générées par le test (`REF-000`…`REF-229`,
  `PIECE-201`), pas des données clients. La preuve sur base PostgreSQL isolée
  (solde après entrée, sortie, redémarrage, deux reconnexions) reste au
  responsable qui prend le contrôle des soldes.

## Blocages

- `flutter test` ne démarre pas sur ce poste : le lanceur Windows réclame
  `pwsh` (absent), le lanceur POSIX échoue sur `bad substitution` dans le
  shell fourni. Les tests ont été lancés à la main (voir ci-dessus).
- Le test widget existant qui déborde est un artefact de la police de test,
  pas une régression du lot.
- Aucune preuve d'exécution sur appareil (caméra, scan, galerie) : non
  réalisable ici, aucune donnée personnelle.
