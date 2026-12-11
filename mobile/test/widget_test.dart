import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/main.dart';

void main() {
  testWidgets('Semel app renders its startup shell', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const SemelStockApp());
    await tester.pump();
    expect(find.byType(SemelStockApp), findsOneWidget);
  });
}
