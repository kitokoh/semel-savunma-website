import 'dart:typed_data';

import 'package:barcode/barcode.dart' as barcode;
import 'package:flutter/services.dart' show rootBundle;
import 'package:pdf/pdf.dart' show PdfColor, PdfPageFormat;
import 'package:pdf/widgets.dart' as pdf;

/// Adresse publique de la fiche produit, telle que publiée par le site.
/// Le code canonique est le code stock quand il existe, sinon le code.
const siteBaseUrl = 'https://semelsavunma.com.tr';
const siteLocales = {'tr', 'fr', 'en', 'ar', 'ru', 'uk'};

String productCanonicalCode(Map<String, dynamic> product) {
  final stock = product['stockCode']?.toString().trim() ?? '';
  if (stock.isNotEmpty) return stock;
  return product['code']?.toString().trim() ?? '';
}

String productPublicUrl(Map<String, dynamic> product, {String locale = 'tr'}) {
  final lang = siteLocales.contains(locale) ? locale : 'tr';
  final code = productCanonicalCode(product);
  return '$siteBaseUrl/$lang/urun/${Uri.encodeComponent(code)}';
}

/// Valeur encodée dans le code-barres du produit : le code-barres de stock
/// s'il est renseigné, sinon le code de la fiche.
String productBarcodeValue(Map<String, dynamic> product) {
  final value = product['barcode']?.toString().trim() ?? '';
  if (value.isNotEmpty) return value;
  return product['code']?.toString().trim() ?? '';
}

String productLabelTitle(Map<String, dynamic> product, String locale) {
  final suffix = locale.isEmpty
      ? 'Fr'
      : locale[0].toUpperCase() + locale.substring(1);
  for (final key in ['name$suffix', 'nameEn', 'nameFr', 'nameTr']) {
    final value = product[key]?.toString().trim() ?? '';
    if (value.isNotEmpty) return value;
  }
  return product['code']?.toString() ?? '';
}

Future<pdf.MemoryImage?> _logo() async {
  try {
    final data = await rootBundle.load('assets/brand/mark.png');
    return pdf.MemoryImage(
      Uint8List.view(data.buffer, data.offsetInBytes, data.lengthInBytes),
    );
  } catch (_) {
    return null;
  }
}

/// Code-barres seul, à coller sur le produit (80 x 50 mm).
Future<Uint8List> buildBarcodePdf(Map<String, dynamic> product) async {
  final value = productBarcodeValue(product);
  final document = pdf.Document();
  document.addPage(
    pdf.Page(
      pageFormat: const PdfPageFormat(
        80 * PdfPageFormat.mm,
        50 * PdfPageFormat.mm,
        marginAll: 4 * PdfPageFormat.mm,
      ),
      build: (_) => pdf.Column(
        crossAxisAlignment: pdf.CrossAxisAlignment.start,
        children: [
          pdf.Text(
            'SEMEL SAVUNMA',
            style: pdf.TextStyle(fontSize: 9, fontWeight: pdf.FontWeight.bold),
          ),
          pdf.SizedBox(height: 2),
          pdf.Text(
            'REF: ${product['code'] ?? ''}',
            maxLines: 1,
            style: const pdf.TextStyle(fontSize: 8),
          ),
          pdf.SizedBox(height: 4),
          pdf.Center(
            child: pdf.BarcodeWidget(
              barcode: barcode.Barcode.code128(),
              data: value,
              width: 62 * PdfPageFormat.mm,
              height: 22 * PdfPageFormat.mm,
              drawText: false,
            ),
          ),
          pdf.SizedBox(height: 3),
          pdf.Text(
            value,
            style: pdf.TextStyle(fontSize: 9, fontWeight: pdf.FontWeight.bold),
          ),
        ],
      ),
    ),
  );
  return document.save();
}

/// Plaque 70 x 30 mm : identité, NSN, code, code-barres et zone QR vers la
/// fiche produit en ligne. Même géométrie que la plaque du studio catalogue.
Future<Uint8List> buildProductPlatePdf(
  Map<String, dynamic> product, {
  String locale = 'tr',
}) async {
  final logo = await _logo();
  final nsn = product['nsn']?.toString().trim() ?? '';
  final code = product['code']?.toString().trim() ?? '';
  final identity = nsn.isNotEmpty ? 'NSN $nsn' : code;
  final title = productLabelTitle(product, locale);
  final url = productPublicUrl(product, locale: locale);
  final barcodeValue = productBarcodeValue(product);
  final document = pdf.Document();
  document.addPage(
    pdf.Page(
      pageFormat: const PdfPageFormat(
        70 * PdfPageFormat.mm,
        30 * PdfPageFormat.mm,
        marginAll: 2 * PdfPageFormat.mm,
      ),
      build: (_) => pdf.Container(
        decoration: pdf.BoxDecoration(
          border: pdf.Border.all(
            color: const PdfColor.fromInt(0xFF142447),
            width: 0.6,
          ),
          borderRadius: pdf.BorderRadius.circular(2),
        ),
        padding: const pdf.EdgeInsets.all(2.5),
        child: pdf.Row(
          crossAxisAlignment: pdf.CrossAxisAlignment.start,
          children: [
            pdf.Expanded(
              child: pdf.Column(
                crossAxisAlignment: pdf.CrossAxisAlignment.start,
                children: [
                  pdf.Row(
                    children: [
                      if (logo != null)
                        pdf.Image(logo, width: 9 * PdfPageFormat.mm, height: 6 * PdfPageFormat.mm),
                      pdf.SizedBox(width: 2),
                      pdf.Text(
                        'SEMEL SAVUNMA',
                        style: pdf.TextStyle(
                          fontSize: 7,
                          fontWeight: pdf.FontWeight.bold,
                          color: const PdfColor.fromInt(0xFF142447),
                        ),
                      ),
                    ],
                  ),
                  pdf.SizedBox(height: 1.5),
                  pdf.Text(
                    identity,
                    maxLines: 1,
                    style: pdf.TextStyle(
                      fontSize: 9,
                      fontWeight: pdf.FontWeight.bold,
                      color: const PdfColor.fromInt(0xFF142447),
                    ),
                  ),
                  pdf.Text(
                    title,
                    maxLines: 1,
                    style: const pdf.TextStyle(fontSize: 6),
                  ),
                  pdf.SizedBox(height: 1.5),
                  pdf.BarcodeWidget(
                    barcode: barcode.Barcode.code128(),
                    data: barcodeValue,
                    width: 38 * PdfPageFormat.mm,
                    height: 7 * PdfPageFormat.mm,
                    drawText: false,
                  ),
                  pdf.Text(
                    barcodeValue,
                    style: const pdf.TextStyle(fontSize: 5.5),
                  ),
                  pdf.Text(
                    'NCAGE TN127',
                    style: const pdf.TextStyle(fontSize: 5.5),
                  ),
                ],
              ),
            ),
            pdf.SizedBox(width: 2),
            pdf.Column(
              mainAxisAlignment: pdf.MainAxisAlignment.center,
              children: [
                pdf.BarcodeWidget(
                  barcode: barcode.Barcode.qrCode(),
                  data: url,
                  width: 17 * PdfPageFormat.mm,
                  height: 17 * PdfPageFormat.mm,
                  drawText: false,
                ),
                pdf.SizedBox(height: 1),
                pdf.Text(
                  'Fiche produit',
                  style: const pdf.TextStyle(fontSize: 5),
                ),
              ],
            ),
          ],
        ),
      ),
    ),
  );
  return document.save();
}
