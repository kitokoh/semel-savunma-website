import { useEffect } from "react";
import { useLocation } from "wouter";

/**
 * Anciennes adresses du site messavunma.com → nouvelles pages.
 *
 * Le site d'origine publie ses pages sous `/sayfa/<slug>` et quelques adresses
 * plates (`/kategoriler`, `/markalar`, `/blog`…). On garde ces URL vivantes
 * pour ne pas casser les liens entrants ni le référencement : chaque ancienne
 * adresse pointe vers la page qui reprend son contenu.
 */
export const LEGACY_REDIRECTS: Record<string, string> = {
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

/** Redirige une ancienne adresse vers sa page de reprise, sinon 404. */
export default function LegacyRedirect() {
  const [location, navigate] = useLocation();

  useEffect(() => {
    const target = LEGACY_REDIRECTS[location] ?? LEGACY_REDIRECTS[location.replace(/\/$/, "")];
    if (target) {
      navigate(target, { replace: true });
    }
  }, [location, navigate]);

  return (
    <main className="wrap py-24">
      <p className="eyebrow mb-2">404</p>
      <h1 className="display text-ink">Page introuvable</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Cette adresse n'existe pas ou a été déplacée.{" "}
        <a href="/" className="text-ink underline">
          Retour à l'accueil
        </a>
        .
      </p>
    </main>
  );
}
