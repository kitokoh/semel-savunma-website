import 'package:flutter_test/flutter_test.dart';
import 'package:semel_stock/product_label.dart';

void main() {
  const product = {
    'code': 'SEM-ABC123',
    'stockCode': 'STK-42',
    'barcode': 'SEM-BAR-1',
    'nsn': '2520-01-061-5766',
    'nameFr': 'Plaque de support',
    'nameTr': 'Destek plakası',
  };

  test('product URL uses the stock code and the requested locale', () {
    expect(
      productPublicUrl(product, locale: 'fr'),
      'https://semelsavunma.com.tr/fr/urun/STK-42',
    );
    expect(
      productPublicUrl({'code': 'SEM-ABC123'}, locale: 'en'),
      'https://semelsavunma.com.tr/en/urun/SEM-ABC123',
    );
    expect(
      productPublicUrl(product, locale: 'de'),
      'https://semelsavunma.com.tr/tr/urun/STK-42',
    );
  });

  test('barcode value prefers the stock barcode then the code', () {
    expect(productBarcodeValue(product), 'SEM-BAR-1');
    expect(productBarcodeValue({'code': 'SEM-ABC123'}), 'SEM-ABC123');
  });

  test('label title follows the locale with a fallback', () {
    expect(productLabelTitle(product, 'fr'), 'Plaque de support');
    expect(productLabelTitle(product, 'tr'), 'Destek plakası');
    expect(productLabelTitle({'code': 'X'}, 'fr'), 'X');
  });

  test('barcode PDF and plate PDF are generated and non-empty', () async {
    final barcodePdf = await buildBarcodePdf(product);
    expect(barcodePdf.length, greaterThan(1000));
    expect(String.fromCharCodes(barcodePdf.take(4)), '%PDF');

    final platePdf = await buildProductPlatePdf(product, locale: 'fr');
    expect(platePdf.length, greaterThan(1000));
    expect(String.fromCharCodes(platePdf.take(4)), '%PDF');
  });
}
