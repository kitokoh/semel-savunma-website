import { useEffect } from "react";
import { useLocation } from "wouter";
import { LEGACY_REDIRECTS } from "@/content/legacy-redirects";

/**
 * Le site d'origine publie ses pages sous `/sayfa/<slug>` et quelques adresses
 * plates (`/kategoriler`, `/markalar`, `/blog`…). On garde ces URL vivantes
 * pour ne pas casser les liens entrants ni le référencement : chaque ancienne
 * adresse pointe vers la page qui reprend son contenu.
 *
 * La table elle-même vit dans `@/content/legacy-redirects` (données pures) :
 * le serveur s'en sert pour ne pas répondre 404 sur ces adresses.
 */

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
