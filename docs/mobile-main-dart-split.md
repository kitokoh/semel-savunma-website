# Découpage de `mobile/lib/main.dart` en modules

État actuel : `main.dart` = **4 798 lignes**, 11 classes d'écran, 3 dialogues, ~20 widgets
privés et ~15 fonctions utilitaires, tous dans un seul fichier. Aucun gestionnaire
d'état, `setState` partout, `flutter analyze` absent de la CI.

Objectif : un fichier par écran, la logique métier hors des widgets, et un ordre
d'extraction qui garde l'application compilable à chaque étape.

---

## 1. Arborescence cible

```
lib/
  main.dart                     # ~60 lignes : runApp + MaterialApp + routage racine
  app/
    app.dart                    # SemelStockApp (état de session, locale, thème)
    session_controller.dart     # _restore / _login / _identify / _logout
    routes.dart                 # noms de routes + constructeurs de pages
  core/
    theme.dart                  # _navy, _blue, _canvas, _ink, _muted, ThemeData
    format.dart                 # _fmt, _date, _roleLabel, _productName, _formatLabel
    feedback.dart               # _toast, _errorCard, _Empty, _SectionTitle
    constants.dart              # _appVersion, _appBuildNumber, _uuid, clientBuild
  auth/
    login_screen.dart           # LoginScreen (l. 398-700)
    warehouse_access_notice.dart# WarehouseAccessNotice (l. 292-390)
    splash.dart                 # _Splash (l. 391-397)
  client/
    client_home.dart            # ClientHome (l. 3745-4258)
    client_notification_settings.dart  # (l. 4259-4369)
    quote_composer.dart         # _CustomerQuoteComposer (l. 4370-4469)
    order_composer.dart         # _CustomerOrderComposer (l. 4470-4773)
    order_detail_sheet.dart     # _openOrder (l. 3799-3930) extrait en widget
    order_flow.dart             # NOUVEAU : parcours commande en étapes
    auth_screens.dart           # NOUVEAU : inscription + boutons sociaux
  stock/
    stock_home.dart             # StockHome (l. 702-898)
    dashboard.dart              # Dashboard (l. 899-1246)
    balances_screen.dart        # BalancesScreen (l. 1299-1486)
    movement_screen.dart        # MovementScreen (l. 1487-1893)
    product_picker.dart         # _ProductPicker (l. 1894-2018)
    scanner_screen.dart         # ScannerScreen (l. 2019-2143)
    settings_screen.dart        # SettingsScreen (l. 2144-2471)
    location_manager.dart       # LocationManager (l. 2472-2570)
    access_manager.dart         # AccessManager (l. 2571-2705)
    label_print_dialog.dart     # LabelPrintDialog (l. 2706-2883)
    admin_commercial_screen.dart# AdminCommercialScreen (l. 3302-3744)
  widgets/
    metric.dart                 # _heroMetric, _metric (l. 1247-1298)
    tiles.dart                  # _movementTile, _balanceTile, _detailLine (l. 2884-3142)
    inventory_image.dart        # _InventoryThumbnail, _InventoryProductImage, _InventoryImageFallback (l. 3143-3212)
    product_page.dart           # ProductPage (utilisé par ClientHome et le composer)
```

## 2. Ce qui sort de `main.dart` en premier (gain immédiat, zéro risque)

| Bloc | Lignes | Destination | Pourquoi d'abord |
|---|---|---|---|
| Constantes de couleur + `ThemeData` | 28-32, 213-260 | `core/theme.dart` | Aucune dépendance, utilisé partout |
| `_fmt`, `_date`, `_roleLabel`, `_productName`, `_formatLabel` | 3273-3301, 4774-4798 | `core/format.dart` | Fonctions pures, testables sans widget |
| `_toast`, `_errorCard`, `_Empty`, `_SectionTitle` | 3213-3272 | `core/feedback.dart` | Widgets feuilles |
| `_heroMetric`, `_metric` | 1247-1298 | `widgets/metric.dart` | Widgets feuilles |
| `_movementTile`, `_balanceTile`, `_detailLine` | 2884-3142 | `widgets/tiles.dart` | Widgets feuilles |
| `_InventoryThumbnail` et co. | 3143-3212 | `widgets/inventory_image.dart` | Widgets feuilles |
| `_Splash`, `WarehouseAccessNotice` | 292-397 | `auth/` | Écrans sans état métier |

## 3. Ordre d'extraction (chaque étape compile et passe les tests)

1. **Étape 0 — filet de sécurité.** Ajouter `flutter analyze` et
   `dart format --set-exit-if-changed` à la CI avant de toucher au code. Les 39 tests
   existants (`test/screens_test.dart`, `queue_test.dart`, …) servent de garde-fou.
2. **Étape 1 — feuilles.** Extraire `core/theme.dart`, `core/format.dart`,
   `core/feedback.dart`, `widgets/*`. Aucun changement de comportement.
3. **Étape 2 — écrans Stock.** Un fichier par classe, en commençant par les plus
   petits (`ScannerScreen`, `LocationManager`, `AccessManager`, `LabelPrintDialog`),
   puis `MovementScreen` (le plus gros, 407 lignes) et `Dashboard`.
4. **Étape 3 — écrans Client.** `ClientHome`, `ClientNotificationSettings`,
   `_CustomerQuoteComposer`, `_CustomerOrderComposer`. Extraire `_openOrder` en
   `order_detail_sheet.dart` (widget `OrderDetailSheet`).
5. **Étape 4 — session.** Sortir `_restore`, `_login`, `_identify`, `_logout` de
   `_SemelStockAppState` dans `app/session_controller.dart` (un `ChangeNotifier` ou
   un `ValueNotifier<SessionState>`). `main.dart` ne garde que le `MaterialApp` et
   le choix de l'écran racine.
6. **Étape 5 — logique métier.** Déplacer les appels `api.call(...)` des écrans vers
   des services (`client/orders_repository.dart`, `stock/inventory_repository.dart`).
   Les écrans ne reçoivent que des données déjà chargées.

## 4. Règles à respecter pendant le découpage

- **Ne pas introduire de gestionnaire d'état externe** dans un premier temps : un
  `ChangeNotifier` par écran suffit et reste testable avec `flutter_test`.
- **Un écran = un fichier = une classe publique** ; les widgets privés restent
  privés dans leur fichier.
- **Les clés i18n ne changent pas** : `AppStrings.of(context)['...']` reste la seule
  source de texte.
- **Les tests existants importent `main.dart`** : garder dans `main.dart` des
  `export` des écrans déplacés le temps de la migration, puis les retirer.
- **Ne pas mélanger** le découpage avec les corrections fonctionnelles (OAuth,
  hors-ligne) : deux branches séparées.

## 5. Critères de fin

- `main.dart` < 150 lignes.
- Aucun fichier > 500 lignes.
- `flutter analyze` sans erreur, `flutter test` vert sur les deux flavors.
- Aucun `setState` dans un widget qui n'a pas d'état local (formulaire, onglet).
