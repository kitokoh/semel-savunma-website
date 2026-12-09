/**
 * Anciennes adresses du site messavunma.com → nouvelles pages.
 *
 * Module de données pur (aucun import React) pour que le serveur puisse aussi
 * s'en servir : une ancienne adresse n'est pas une page inconnue, elle ne doit
 * donc pas répondre 404 avant que le client ne la redirige.
 */
export const LEGACY_REDIRECTS: Record<string, string> = {
  // Routes du site semelsavunma.com actuellement en ligne.
  "/hakkimizda": "/kurumsal",
  "/faaliyet-alanlarimiz": "/kabiliyetler",
  "/urunlerimiz": "/urunler",
  "/tank-envanteri": "/urunler",

  // Pages institutionnelles
  "/sayfa/kurumsal": "/kurumsal",
  "/sayfa/ar-ge": "/kurumsal/arge",
  "/sayfa/uretim-faaliyetlerimiz": "/kurumsal/uretim",
  "/sayfa/tedarik-faaliyetlerimiz": "/kurumsal/tedarik",
  "/sayfa/iso-belgelerimiz": "/kurumsal/sertifikalar",
  "/sayfa/sertifikalar": "/kurumsal/sertifikalar",
  "/sayfa/referanslarimiz": "/kurumsal/referanslar",
  "/sayfalar": "/kurumsal",

  // Pages légales
  "/sayfa/mesafeli-satis-sozlesmesi": "/yasal/mesafeli-satis-sozlesmesi",
  "/sayfa/gizlilik-ve-guvenlik": "/yasal/gizlilik-ve-guvenlik",
  "/sayfa/iptal-ve-iade-sartlari": "/yasal/iptal-ve-iade",
  "/sayfa/kisisel-veriler-politikasi": "/yasal/kisisel-veriler-politikasi",

  // Catalogue et listes
  "/kategoriler": "/urunler",
  "/markalar": "/urunler",
  "/indirimli-urunler": "/urunler",
  "/yeni-urunler": "/urunler",
  "/populer-urunler": "/urunler",
  "/sponsor-urunler": "/urunler",

  // Demande de devis (formulaire Ideasoft)
  "/Teklif-Al,DFO-1.html": "/iletisim",
  "/Get-Offer,DFO-2.html": "/iletisim",
};
