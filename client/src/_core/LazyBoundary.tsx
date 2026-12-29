import React from "react";

/**
 * Garde-fou des écrans chargés à la demande (`React.lazy`).
 *
 * Un déploiement remplace les fichiers hachés de `dist/public/assets` : un
 * visiteur qui avait la page ouverte avant la publication demande un chunk que
 * le nouveau build n'a plus, et `import()` échoue avec « Failed to fetch
 * dynamically imported module ». Sans ce garde-fou, l'erreur remontait jusqu'à
 * l'ErrorBoundary racine et remplaçait toute la page par « Something went
 * wrong ».
 *
 * Ici, l'échec reste local à l'écran concerné : on relit la page une seule fois
 * (`Reload` ci-dessous, ou automatiquement quand c'est le tout premier
 * chargement), ce qui suffit à reprendre le nouveau `index.html`. Si l'échec
 * n'était pas dû à un déploiement, on l'affiche au lieu de boucler.
 */
type Props = { children: React.ReactNode };

type State = { error: Error | null };

/** Vrai pour l'erreur d'un chunk disparu après un déploiement. */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /dynamically imported module|Importing a module script failed|Loading chunk [^ ]+ failed|error loading dynamically imported module/i.test(message);
}

/** Clé de session : une seule relecture automatique par onglet. */
const AUTO_RELOAD_KEY = "semel.chunk-reload";

function autoReloaded(): boolean {
  try {
    return window.sessionStorage.getItem(AUTO_RELOAD_KEY) === "1";
  } catch {
    return true; // stockage indisponible : ne pas recharger en boucle
  }
}

function markAutoReload(): void {
  try {
    window.sessionStorage.setItem(AUTO_RELOAD_KEY, "1");
  } catch {
    /* stockage indisponible : le bouton reste disponible */
  }
}

export class LazyBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    if (!isChunkLoadError(error) || autoReloaded()) return;
    markAutoReload();
    window.location.reload();
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (isChunkLoadError(error)) {
      // Le rechargement automatique a déjà eu lieu (ou n'est pas possible) :
      // l'écran reste utilisable et propose de réessayer à la main.
      return (
        <div role="alert" className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-sm text-muted-foreground">
            Cette page a été mise à jour. Rechargez pour la reprendre.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
          >
            Reload
          </button>
        </div>
      );
    }
    // Erreur de rendu quelconque : on la laisse remonter au garde-fou racine,
    // qui affiche déjà le détail et le bouton de rechargement.
    throw error;
  }
}

export default LazyBoundary;
