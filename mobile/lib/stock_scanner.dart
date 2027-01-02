// Écran de scan caméra du stock (#79).
//
// Extrait de `main.dart` pour être testable seul : l'écran reçoit sa source
// caméra (`StockCameraView`) et un constructeur d'erreur, ce qui permet de
// rejouer un refus de permission ou une caméra absente avec des doubles,
// sans jamais ouvrir la caméra d'un téléphone en test.
//
// Comportement attendu :
// - permission refusée → message dédié, aucune exception, la recherche
//   manuelle du stock reste disponible ;
// - caméra absente ou erreur générique → message distinct, même repli ;
// - un code détecté n'est remonté qu'une fois (`onFound`).
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import 'app_strings.dart';

/// Source caméra affichée dans le cadre de scan.
///
/// Par défaut `MobileScanner` (caméra réelle). En test, un double renvoie
/// l'erreur `permissionDenied` ou `unsupported` sans toucher au matériel.
class StockCameraView extends StatelessWidget {
  const StockCameraView({
    super.key,
    required this.controller,
    required this.onDetect,
    this.errorBuilder,
  });

  final MobileScannerController controller;
  final void Function(BarcodeCapture capture) onDetect;
  final Widget Function(BuildContext, MobileScannerException)? errorBuilder;

  @override
  Widget build(BuildContext context) => MobileScanner(
    controller: controller,
    onDetect: onDetect,
    errorBuilder: errorBuilder,
  );
}

class StockScannerScreen extends StatefulWidget {
  const StockScannerScreen({
    super.key,
    required this.onFound,
    required this.controller,
    this.camera,
    this.errorBuilder,
    this.simulateError,
  });

  /// Appelé une seule fois par code détecté.
  final ValueChanged<String> onFound;

  /// Test uniquement : injecte l'erreur caméra sans matériel. Le rendu passe
  /// par le même chemin que la caméra réelle (`errorBuilder`).
  final MobileScannerException? simulateError;

  /// Contrôleur du scanner (créé par l'écran, ou fourni par un test).
  final MobileScannerController controller;

  /// Source caméra remplaçable ; `null` → `StockCameraView` (caméra réelle).
  final Widget Function(
    BuildContext context,
    MobileScannerController controller,
    void Function(BarcodeCapture capture) onDetect,
  )?
  camera;

  /// Rendu d'erreur remplaçable (test) ; `null` → rendu par défaut ci-dessous.
  final Widget Function(BuildContext context, MobileScannerException error)?
  errorBuilder;

  @override
  State<StockScannerScreen> createState() => _StockScannerScreenState();
}

class _StockScannerScreenState extends State<StockScannerScreen> {
  bool handled = false;

  /// Message lisible pour une erreur de caméra.
  ///
  /// `permissionDenied` (refus explicite) et `unsupported` (pas de caméra ou
  /// matériel indisponible) ont chacun leur texte ; le reste tombe sur un
  /// message générique. Aucun cas ne lève.
  String _message(BuildContext context, MobileScannerException error) {
    final s = AppStrings.of(context);
    return switch (error.errorCode) {
      MobileScannerErrorCode.permissionDenied => s['scannerPermissionDenied'],
      MobileScannerErrorCode.unsupported => s['scannerUnavailable'],
      _ => s['scannerError'],
    };
  }

  Widget _defaultError(BuildContext context, MobileScannerException error) {
    final s = AppStrings.of(context);
    return Container(
      color: const Color(0xFF14264B),
      alignment: Alignment.center,
      padding: const EdgeInsets.all(20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.no_photography_outlined,
            color: Colors.white,
            size: 44,
          ),
          const SizedBox(height: 12),
          Text(
            _message(context, error),
            textAlign: TextAlign.center,
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Colors.white,
              fontWeight: FontWeight.w700,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            s['scannerPermissionHint'],
            textAlign: TextAlign.center,
            maxLines: 4,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(color: Colors.white70, height: 1.4),
          ),
        ],
      ),
    );
  }

  Widget _errorView(BuildContext context, MobileScannerException error) {
    final custom = widget.errorBuilder;
    return custom != null ? custom(context, error) : _defaultError(context, error);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final error = widget.simulateError;
    final camera =
        widget.camera ??
        (BuildContext context,
            MobileScannerController controller,
            void Function(BarcodeCapture capture) onDetect) => StockCameraView(
          controller: controller,
          onDetect: onDetect,
          errorBuilder: _errorView,
        );
    final content = error != null
        ? _errorView(context, error)
        : camera(context, widget.controller, (capture) {
            if (handled) return;
            final value = capture.barcodes.firstOrNull?.rawValue;
            if (value != null && value.isNotEmpty) {
              handled = true;
              widget.onFound(value);
            }
          });

    return Column(
      children: [
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(24),
            child: Container(
              margin: const EdgeInsets.fromLTRB(16, 2, 16, 10),
              color: const Color(0xFF14264B),
              child: Stack(
                alignment: Alignment.center,
                children: [
                  content,
                  IgnorePointer(
                    child: Container(
                      width: 250,
                      height: 170,
                      decoration: BoxDecoration(
                        border: Border.all(color: Colors.white, width: 2),
                        borderRadius: BorderRadius.circular(20),
                      ),
                    ),
                  ),
                  const Positioned(
                    left: 18,
                    right: 18,
                    bottom: 22,
                    child: Text(
                      'QR  •  DataMatrix  •  Code 128',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Colors.white,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 1,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(22, 12, 22, 30),
          child: Text(
            s['scannerHint'],
            textAlign: TextAlign.center,
            maxLines: 5,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(color: Color(0xFF758197), height: 1.4),
          ),
        ),
      ],
    );
  }
}
