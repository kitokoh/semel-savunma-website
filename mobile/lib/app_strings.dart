import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

class AppStrings {
  const AppStrings(this.locale);

  final String locale;

  static AppStrings of(BuildContext context) =>
      Localizations.of<AppStrings>(context, AppStrings) ?? const AppStrings('fr');

  String operator [](String key) =>
      _values[locale]?[key] ?? _values['fr']?[key] ?? key;

  static const supportedLocales = [Locale('fr'), Locale('en'), Locale('tr')];

  static const _values = <String, Map<String, String>>{
    'fr': {
      'language': 'Langue', 'french': 'Français', 'english': 'English', 'turkish': 'Türkçe', 'movementSaved': 'Mouvement enregistré.', 'settingsSaved': 'Réglages enregistrés.',
      'brandEyebrow': 'MAGASIN & TRAÇABILITÉ', 'loginTitle': 'Votre magasin,\nau bout des doigts.',
      'loginDescription': 'Connectez-vous avec votre compte Semel. L’accès au stock est géré par votre administrateur.',
      'email': 'E-mail', 'password': 'Mot de passe', 'signIn': 'Se connecter',
      'loginFooter': 'SUIVI DE STOCK  •  SEMEL SAVUNMA', 'inventoryTag': 'GESTION INTELLIGENTE DU MAGASIN',
      'inventoryTitle': 'Toutes vos pièces.\nUn stock maîtrisé.', 'inventoryDescription': 'Comptez, localisez et tracez chaque pièce depuis un seul espace.',
      'navHome': 'Accueil', 'navScan': 'Scanner', 'navStock': 'Stock', 'navSettings': 'Réglages',
      'movement': 'Mouvement', 'stockTitle': 'Stock actuel', 'searchPlaceholder': 'Référence, pièce, lot ou emplacement',
      'noStock': 'Aucun stock trouvé', 'dashboardEyebrow': 'SUIVI EN TEMPS RÉEL', 'dashboardTitle': 'Chaque pièce\nà sa place.',
      'unitsInStock': 'UNITÉS EN STOCK', 'references': 'RÉFÉRENCES', 'serialNumbers': 'Numéros de série',
      'trackedLots': 'Lots suivis', 'locations': 'Emplacements', 'pending': 'En attente',
      'syncOperations': 'Synchroniser les opérations', 'lastMovements': 'Derniers mouvements', 'allStock': 'Tout le stock',
      'noMovements': 'Aucun mouvement enregistré', 'syncDone': 'Toutes les opérations ont été synchronisées.',
      'syncPending': 'opération(s) restent en attente.', 'queuedCount': 'Réseau indisponible : opération gardée sur cet appareil ({count} en attente).', 'operationTitle': 'Nouveau mouvement', 'operation': 'Opération',
      'product': 'Référence', 'chooseProduct': 'Choisir une pièce du catalogue', 'quantity': 'Quantité', 'pieces': 'Pièces',
      'traceOptional': 'Traçabilité facultative', 'trackLot': 'Suivre un lot', 'thisOperationOnly': 'Activer pour cette opération uniquement',
      'lotNumber': 'Numéro de lot', 'identifyEach': 'Identifier chaque pièce', 'serialPerPiece': 'Numéro de série individuel pour chaque unité',
      'serialsPerLine': 'Numéros de série (un par ligne)', 'serialHelp': 'Un numéro par pièce; vous pouvez les générer automatiquement.',
      'generateSerials': 'Générer des numéros', 'placeOptional': 'Emplacement facultatif', 'enterLocation': 'Renseigner un emplacement',
      'sourceLocation': 'Emplacement source', 'destinationLocation': 'Emplacement de destination', 'location': 'Emplacement',
      'notSpecified': 'Non renseigné', 'manageLocations': 'Gérer les emplacements', 'documentComment': 'Document et commentaire facultatifs',
      'referenceDoc': 'Bon, facture ou ordre de production', 'internalNote': 'Note interne', 'saveMovement': 'Enregistrer le mouvement',
      'chooseProductTitle': 'Choisir une pièce', 'searchProducts': 'Code, NSN ou nom', 'close': 'Fermer',
      'scannerTitle': 'Scanner une pièce', 'scannerHint': 'Placez le code dans le cadre pour afficher la pièce ou vérifier son emplacement. Vous pouvez aussi saisir son code dans la recherche du stock.',
      'settingsTitle': 'Réglages', 'account': 'Compte magasin', 'readOnly': 'Lecture seule', 'operator': 'Opérateur', 'manager': 'Responsable',
      'traceSettings': 'Traçabilité facultative', 'traceExplanation': 'Ces informations sont facultatives et peuvent être activées à chaque mouvement. Aucun champ n’est obligatoire.',
      'lotSettings': 'Numéros de lot', 'lotDetail': 'Afficher le champ lot dans les opérations', 'serialSettings': 'Numéros de série',
      'serialDetail': 'Identifier une pièce individuellement', 'locationSettings': 'Emplacements', 'locationDetail': 'Suivre les zones et étagères du magasin',
      'barcodeFormats': 'Formats de codes-barres', 'qr': 'QR Code', 'dataMatrix': 'DataMatrix', 'code128': 'Code 128',
      'saveSettings': 'Enregistrer les réglages', 'administration': 'Administration du magasin', 'manageAccess': 'Gérer les accès opérateurs',
      'settingsManaged': 'Les réglages et accès sont gérés par le responsable magasin.', 'footerBrand': 'SEMEL SAVUNMA  ·  STOCK',
      'newLocation': 'Nouvel emplacement', 'locationCode': 'Code · ex. A-01', 'locationName': 'Nom · ex. Étagère A',
      'cancel': 'Annuler', 'add': 'Ajouter', 'accessTitle': 'Accès au magasin', 'grantAccess': 'Donner accès au magasin', 'locationTitle': 'Nouvel emplacement', 'locationsTitle': 'Emplacements', 'roleViewer': 'Lecture seule',
      'existingAccount': 'E-mail du compte existant', 'authorize': 'Autoriser', 'removeAccess': 'Retirer l’accès',
      'labelTitle': 'Étiquette de la pièce', 'labelFormat': 'Format d’étiquette', 'printNote': 'L’impression ouvre les options disponibles sur votre téléphone ou imprimante.',
      'print': 'Imprimer', 'pcs': 'pcs', 'untracked': 'Traçabilité non renseignée', 'errorProduct': 'Choisissez une référence.',
      'errorQuantity': 'La quantité doit être un nombre positif.', 'errorSerialCount': 'Saisissez un numéro de série par pièce ou ajustez la quantité.',
      'offlineQueued': 'Réseau indisponible : opération gardée sur cet appareil', 'roleOperator': 'Opérateur', 'roleManager': 'Responsable',
      'actionOpening': 'Stock initial', 'actionReceipt': 'Réception', 'actionProduction': 'Sortie de production', 'actionReturn': 'Retour en stock',
      'actionTransfer': 'Transfert', 'actionIssue': 'Sortie magasin', 'actionAdjustmentAdd': 'Ajustement positif', 'actionAdjustmentRemove': 'Ajustement négatif',
      'movementOpening': 'Stock initial', 'movementReceipt': 'Réception', 'movementProduction': 'Production', 'movementReturn': 'Retour',
      'movementTransfer': 'Transfert', 'movementIssue': 'Sortie', 'movementAdjustmentAdd': 'Ajustement +', 'movementAdjustmentRemove': 'Ajustement −',
      'roleError': 'Ce compte n’a pas accès au magasin.', 'accountMustExist': 'Ce compte doit d’abord être créé sur le site.',
      'permissionDenied': 'Accès refusé. Vérifiez votre compte et son accès au magasin.', 'serverUnavailable': 'Le serveur est momentanément indisponible.',
    },
    'en': {
      'language': 'Language', 'french': 'Français', 'english': 'English', 'turkish': 'Türkçe', 'movementSaved': 'Movement saved.', 'settingsSaved': 'Settings saved.',
      'brandEyebrow': 'INVENTORY & TRACEABILITY', 'loginTitle': 'Your inventory,\nat your fingertips.',
      'loginDescription': 'Sign in with your Semel account. Your administrator manages warehouse access.',
      'email': 'Email', 'password': 'Password', 'signIn': 'Sign in', 'loginFooter': 'INVENTORY MANAGEMENT  •  SEMEL SAVUNMA',
      'inventoryTag': 'SMART WAREHOUSE MANAGEMENT', 'inventoryTitle': 'Every part.\nOne clear view.',
      'inventoryDescription': 'Count, locate and trace every part from one place.', 'navHome': 'Home', 'navScan': 'Scan',
      'navStock': 'Stock', 'navSettings': 'Settings', 'movement': 'Movement', 'stockTitle': 'Current stock',
      'searchPlaceholder': 'Part, lot or location', 'noStock': 'No stock found', 'dashboardEyebrow': 'LIVE INVENTORY',
      'dashboardTitle': 'Every part\nin its place.', 'unitsInStock': 'UNITS IN STOCK', 'references': 'REFERENCES',
      'serialNumbers': 'Serial numbers', 'trackedLots': 'Tracked lots', 'locations': 'Locations', 'pending': 'Pending',
      'syncOperations': 'Sync operations', 'lastMovements': 'Recent movements', 'allStock': 'View all stock',
      'noMovements': 'No movements recorded', 'syncDone': 'All operations are synced.', 'syncPending': 'operation(s) are still pending.', 'queuedCount': 'No network: operation saved on this device ({count} pending).',
      'operationTitle': 'New movement', 'operation': 'Operation', 'product': 'Part', 'chooseProduct': 'Choose a catalogue part',
      'quantity': 'Quantity', 'pieces': 'Units', 'traceOptional': 'Optional traceability', 'trackLot': 'Track a lot',
      'thisOperationOnly': 'Enable for this movement only', 'lotNumber': 'Lot number', 'identifyEach': 'Identify each part',
      'serialPerPiece': 'One serial number for each unit', 'serialsPerLine': 'Serial numbers (one per line)',
      'serialHelp': 'Enter one number per part or generate them automatically.', 'generateSerials': 'Generate numbers',
      'placeOptional': 'Optional location', 'enterLocation': 'Add a location', 'sourceLocation': 'Source location',
      'destinationLocation': 'Destination location', 'location': 'Location', 'notSpecified': 'Not specified',
      'manageLocations': 'Manage locations', 'documentComment': 'Optional document and note', 'referenceDoc': 'Delivery, invoice or production order',
      'internalNote': 'Internal note', 'saveMovement': 'Save movement', 'chooseProductTitle': 'Choose a part',
      'searchProducts': 'Code, NSN or name', 'close': 'Close', 'scannerTitle': 'Scan a part',
      'scannerHint': 'Place a code in the frame to find a part or check its location. You can also search by code in stock.',
      'settingsTitle': 'Settings', 'account': 'Warehouse account', 'readOnly': 'Read only', 'operator': 'Operator', 'manager': 'Manager',
      'traceSettings': 'Optional traceability', 'traceExplanation': 'These details are optional and can be enabled for each movement. No field is required.',
      'lotSettings': 'Lot numbers', 'lotDetail': 'Show the lot field in movements', 'serialSettings': 'Serial numbers',
      'serialDetail': 'Identify each part individually', 'locationSettings': 'Locations', 'locationDetail': 'Track warehouse zones and shelves',
      'barcodeFormats': 'Barcode formats', 'qr': 'QR Code', 'dataMatrix': 'DataMatrix', 'code128': 'Code 128',
      'saveSettings': 'Save settings', 'administration': 'Warehouse administration', 'manageAccess': 'Manage operator access',
      'settingsManaged': 'Settings and access are managed by the warehouse lead.', 'footerBrand': 'SEMEL SAVUNMA  ·  STOCK',
      'newLocation': 'New location', 'locationCode': 'Code · e.g. A-01', 'locationName': 'Name · e.g. Shelf A',
      'cancel': 'Cancel', 'add': 'Add', 'accessTitle': 'Warehouse access', 'grantAccess': 'Grant warehouse access',
      'existingAccount': 'Existing account email', 'authorize': 'Grant access', 'removeAccess': 'Remove access', 'locationTitle': 'New location', 'locationsTitle': 'Locations', 'roleViewer': 'Read only',
      'labelTitle': 'Part label', 'labelFormat': 'Label format', 'printNote': 'Printing opens the options available on your phone or printer.',
      'print': 'Print', 'pcs': 'pcs', 'untracked': 'No traceability details', 'errorProduct': 'Choose a part.',
      'errorQuantity': 'Quantity must be a positive number.', 'errorSerialCount': 'Enter one serial number per part or adjust the quantity.',
      'offlineQueued': 'No network: movement saved on this device', 'roleError': 'This account does not have warehouse access.',
      'accountMustExist': 'Create this account on the website first.', 'permissionDenied': 'Access denied. Check your account and warehouse access.',
      'serverUnavailable': 'The server is temporarily unavailable.', 'actionOpening': 'Opening stock', 'actionReceipt': 'Receipt',
      'actionProduction': 'Production output', 'actionReturn': 'Return to stock', 'actionTransfer': 'Transfer', 'actionIssue': 'Issue',
      'actionAdjustmentAdd': 'Positive adjustment', 'actionAdjustmentRemove': 'Negative adjustment', 'movementOpening': 'Opening stock',
      'movementReceipt': 'Receipt', 'movementProduction': 'Production', 'movementReturn': 'Return', 'movementTransfer': 'Transfer',
      'movementIssue': 'Issue', 'movementAdjustmentAdd': 'Adjustment +', 'movementAdjustmentRemove': 'Adjustment −',
    },
    'tr': {
      'language': 'Dil', 'french': 'Français', 'english': 'English', 'turkish': 'Türkçe', 'movementSaved': 'Hareket kaydedildi.', 'settingsSaved': 'Ayarlar kaydedildi.',
      'brandEyebrow': 'DEPO VE İZLENEBİLİRLİK', 'loginTitle': 'Deponuz,\nher an elinizin altında.',
      'loginDescription': 'Semel hesabınızla giriş yapın. Depo erişimini yöneticiniz belirler.',
      'email': 'E-posta', 'password': 'Şifre', 'signIn': 'Giriş yap', 'loginFooter': 'STOK YÖNETİMİ  •  SEMEL SAVUNMA',
      'inventoryTag': 'AKILLI DEPO YÖNETİMİ', 'inventoryTitle': 'Her parça.\nTek ekranda.',
      'inventoryDescription': 'Tüm parçaları tek yerden sayın, bulun ve izleyin.', 'navHome': 'Ana sayfa', 'navScan': 'Tara',
      'navStock': 'Stok', 'navSettings': 'Ayarlar', 'movement': 'Hareket', 'stockTitle': 'Mevcut stok',
      'searchPlaceholder': 'Parça, lot veya konum', 'noStock': 'Stok bulunamadı', 'dashboardEyebrow': 'CANLI STOK TAKİBİ',
      'dashboardTitle': 'Her parça\nyerinde.', 'unitsInStock': 'STOKTAKİ ADET', 'references': 'REFERANSLAR',
      'serialNumbers': 'Seri numaraları', 'trackedLots': 'İzlenen lotlar', 'locations': 'Konumlar', 'pending': 'Bekleyen',
      'syncOperations': 'Hareketleri eşitle', 'lastMovements': 'Son hareketler', 'allStock': 'Tüm stoğu gör',
      'noMovements': 'Henüz stok hareketi yok', 'syncDone': 'Tüm hareketler eşitlendi.', 'syncPending': 'hareket hâlâ bekliyor.', 'queuedCount': 'Ağ yok: hareket bu cihaza kaydedildi ({count} bekliyor).',
      'operationTitle': 'Yeni stok hareketi', 'operation': 'İşlem', 'product': 'Parça', 'chooseProduct': 'Katalogdan parça seçin',
      'quantity': 'Miktar', 'pieces': 'Adet', 'traceOptional': 'İsteğe bağlı izlenebilirlik', 'trackLot': 'Lot takibi yap',
      'thisOperationOnly': 'Yalnızca bu hareket için etkinleştir', 'lotNumber': 'Lot numarası', 'identifyEach': 'Her parçayı tanımla',
      'serialPerPiece': 'Her parça için ayrı seri numarası', 'serialsPerLine': 'Seri numaraları (her satıra bir tane)',
      'serialHelp': 'Her parça için bir numara yazın veya otomatik oluşturun.', 'generateSerials': 'Numara oluştur',
      'placeOptional': 'İsteğe bağlı konum', 'enterLocation': 'Konum ekle', 'sourceLocation': 'Kaynak konum',
      'destinationLocation': 'Hedef konum', 'location': 'Konum', 'notSpecified': 'Belirtilmedi', 'manageLocations': 'Konumları yönet',
      'documentComment': 'İsteğe bağlı belge ve not', 'referenceDoc': 'İrsaliye, fatura veya üretim emri', 'internalNote': 'Dahili not',
      'saveMovement': 'Hareketi kaydet', 'chooseProductTitle': 'Parça seçin', 'searchProducts': 'Kod, NSN veya ad',
      'close': 'Kapat', 'scannerTitle': 'Parça tara', 'scannerHint': 'Parçayı bulmak veya konumunu kontrol etmek için kodu çerçeveye yerleştirin. Stok aramasında kodu kendiniz de yazabilirsiniz.',
      'settingsTitle': 'Ayarlar', 'account': 'Depo hesabı', 'readOnly': 'Salt okunur', 'operator': 'Operatör', 'manager': 'Depo sorumlusu',
      'traceSettings': 'İsteğe bağlı izlenebilirlik', 'traceExplanation': 'Bu bilgiler her hareket için isteğe bağlı olarak açılır. Hiçbir alan zorunlu değildir.',
      'lotSettings': 'Lot numaraları', 'lotDetail': 'Hareketlerde lot alanını göster', 'serialSettings': 'Seri numaraları',
      'serialDetail': 'Her parçayı ayrı ayrı tanımla', 'locationSettings': 'Konumlar', 'locationDetail': 'Depo alanlarını ve rafları izle',
      'barcodeFormats': 'Barkod türleri', 'qr': 'QR kod', 'dataMatrix': 'DataMatrix', 'code128': 'Code 128',
      'saveSettings': 'Ayarları kaydet', 'administration': 'Depo yönetimi', 'manageAccess': 'Operatör erişimini yönet',
      'settingsManaged': 'Ayarlar ve erişimler depo sorumlusu tarafından yönetilir.', 'footerBrand': 'SEMEL SAVUNMA  ·  STOK',
      'newLocation': 'Yeni konum', 'locationCode': 'Kod · ör. A-01', 'locationName': 'Ad · ör. A Rafı',
      'cancel': 'İptal', 'add': 'Ekle', 'accessTitle': 'Depo erişimi', 'grantAccess': 'Depo erişimi ver',
      'existingAccount': 'Mevcut hesabın e-postası', 'authorize': 'Erişim ver', 'removeAccess': 'Erişimi kaldır', 'locationTitle': 'Yeni konum', 'locationsTitle': 'Konumlar', 'roleViewer': 'Salt okunur',
      'labelTitle': 'Parça etiketi', 'labelFormat': 'Etiket biçimi', 'printNote': 'Yazdırma, telefonunuzdaki veya yazıcınızdaki seçenekleri açar.',
      'print': 'Yazdır', 'pcs': 'adet', 'untracked': 'İzlenebilirlik bilgisi yok', 'errorProduct': 'Bir parça seçin.',
      'errorQuantity': 'Miktar pozitif bir sayı olmalıdır.', 'errorSerialCount': 'Her parça için bir seri numarası girin veya miktarı düzenleyin.',
      'offlineQueued': 'Ağ yok: hareket bu cihaza kaydedildi', 'roleError': 'Bu hesabın depo erişimi yok.',
      'accountMustExist': 'Önce bu hesabı web sitesinde oluşturun.', 'permissionDenied': 'Erişim reddedildi. Hesabınızı ve depo yetkinizi kontrol edin.',
      'serverUnavailable': 'Sunucu geçici olarak kullanılamıyor.', 'actionOpening': 'Açılış stoğu', 'actionReceipt': 'Mal kabul',
      'actionProduction': 'Üretim girişi', 'actionReturn': 'Stok iadesi', 'actionTransfer': 'Transfer', 'actionIssue': 'Depodan çıkış',
      'actionAdjustmentAdd': 'Pozitif düzeltme', 'actionAdjustmentRemove': 'Negatif düzeltme', 'movementOpening': 'Açılış stoğu',
      'movementReceipt': 'Mal kabul', 'movementProduction': 'Üretim', 'movementReturn': 'İade', 'movementTransfer': 'Transfer',
      'movementIssue': 'Çıkış', 'movementAdjustmentAdd': 'Düzeltme +', 'movementAdjustmentRemove': 'Düzeltme −',
    },
  };
}

class AppStringsDelegate extends LocalizationsDelegate<AppStrings> {
  const AppStringsDelegate();

  @override
  bool isSupported(Locale locale) => const ['fr', 'en', 'tr'].contains(locale.languageCode);

  @override
  Future<AppStrings> load(Locale locale) => SynchronousFuture(AppStrings(locale.languageCode));

  @override
  bool shouldReload(AppStringsDelegate old) => false;
}
