import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/app_strings.dart';
import 'package:semel_stock/main.dart';

void main() {
  test('Saved language takes precedence over the device language', () {
    expect(AppStrings.resolveLocale('uk', [const Locale('tr')]), 'uk');
  });

  test('First supported device language is used without a saved choice', () {
    expect(AppStrings.resolveLocale(null, [
      const Locale('de'),
      const Locale('tr', 'TR'),
    ]), 'tr');
  });

  test('Unsupported saved and device languages use the existing fallback', () {
    expect(AppStrings.resolveLocale('de', [const Locale('de')]), 'fr');
  });

  testWidgets('Semel app renders its startup shell', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const SemelStockApp());
    await tester.pump();
    expect(find.byType(SemelStockApp), findsOneWidget);
  });
}
