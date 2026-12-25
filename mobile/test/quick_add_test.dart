import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/quick_add.dart';
import 'package:semel_stock/stock_api.dart';

/// API factice : enregistre les appels et simule la proposition IA.
class _FakeStockApi extends StockApi {
  final calls = <String, Object?>[];
  Map<String, dynamic> suggestion = {
    'nameTr': 'Destek plakası',
    'nameFr': 'Plaque de support',
    'nameEn': 'Support plate',
    'nameAr': 'لوحة دعم',
    'nameRu': 'Опорная плита',
    'nameUk': 'Опорна плита',
    'category': 'structure',
    'nsn': '2520-01-061-5766',
    'partNumber': 'P/N-42',
    'descriptionFr': 'Plaque métallique de support.',
  };
  Map<String, dynamic> created = {
    'id': 'p-1',
    'code': 'SEM-ABC123',
    'barcode': 'SEM-BAR123',
    'nameFr': 'Plaque de support',
    'category': 'structure',
  };
  List<Map<String, dynamic>> locations = [
    {'id': 'loc-1', 'code': 'A1', 'name': 'Magasin principal'},
  ];
  bool locationsEnabled = true;
  bool failReceipt = false;

  @override
  Future<dynamic> call(
    String path, {
    Object? input,
    bool mutation = false,
  }) async {
    calls.add(path);
    switch (path) {
      case 'inventory.suggestProduct':
        return suggestion;
      case 'inventory.createProductFromPhoto':
        return created;
      case 'inventory.locations':
        return locations;
      case 'inventory.settings':
        return {'locationsEnabled': locationsEnabled};
      default:
        return {};
    }
  }

  @override
  Future<int> recordMovement(Map<String, dynamic> operation) async {
    calls.add('inventory.record');
    recorded = operation;
    if (failReceipt) throw Exception('réseau indisponible');
    return 0;
  }

  Map<String, dynamic>? recorded;
}

Widget _app(StockApi api) => MaterialApp(
  locale: const Locale('fr'),
  supportedLocales: AppStrings.supportedLocales,
  localizationsDelegates: const [
    AppStringsDelegate(),
    ...GlobalMaterialLocalizations.delegates,
  ],
  home: QuickAddPage(api: api),
);

void main() {
  testWidgets('QuickAddPage shows the photo, name and submit controls', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(_app(_FakeStockApi()));
    await tester.pumpAndSettle();

    expect(find.text('Ajout rapide'), findsOneWidget);
    expect(find.text('Prendre une photo'), findsOneWidget);
    expect(find.text('Caméra'), findsOneWidget);
    expect(find.text('Galerie'), findsOneWidget);
    expect(find.text('Nom du produit'), findsOneWidget);
    expect(find.text('Ajouter avec l’IA'), findsOneWidget);
  });

  testWidgets('Submitting without a photo is refused', (
    WidgetTester tester,
  ) async {
    final api = _FakeStockApi();
    await tester.pumpWidget(_app(api));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField), 'Plaque');
    await tester.tap(find.text('Ajouter avec l’IA'));
    await tester.pumpAndSettle();

    expect(find.text('Ajoutez une photo du produit.'), findsOneWidget);
    expect(api.calls, isNot(contains('inventory.suggestProduct')));
    expect(api.calls, isNot(contains('inventory.createProductFromPhoto')));
  });

  testWidgets('Locations and settings are loaded for the initial receipt', (
    WidgetTester tester,
  ) async {
    final api = _FakeStockApi();
    await tester.pumpWidget(_app(api));
    await tester.pumpAndSettle();

    expect(api.calls, contains('inventory.locations'));
    expect(api.calls, contains('inventory.settings'));
  });

  testWidgets('The initial quantity strings exist in all locales', (
    WidgetTester tester,
  ) async {
    for (final locale in AppStrings.supportedLocales) {
      final s = AppStrings(locale.languageCode);
      for (final key in [
        'quickAddQtyTitle',
        'quickAddQtyHint',
        'quickAddQtyLabel',
        'quickAddQtySave',
        'quickAddQtySkip',
        'quickAddQtySaved',
        'quickAddQtyFailed',
        'quickAddQtyFailedTitle',
        'quickAddQtyFailedOk',
      ]) {
        expect(s[key], isNot(key), reason: '$key missing in ${locale.languageCode}');
      }
    }
  });
}
