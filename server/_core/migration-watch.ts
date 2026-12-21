// Contrôle de retard de migrations au démarrage du serveur.
//
// Pourquoi : une base locale s'arrête ou se restaure, et le serveur repart
// pendant que `drizzle.__drizzle_migrations` a dix entrées de moins que le
// dépôt. Tout va bien sur les pages publiques (elles ne lisent pas les
// colonnes neuves), puis une requête qui sélectionne `products.*` tombe en 500
// sur `column "barcode" does not exist`. Le diagnostic n'était visible que
// dans `/api/health`, que personne ne va lire quand le catalogue casse.
//
// Ici, au démarrage : une sonde de santé unique, un message clair sur la
// console si la base est injoignable ou en retard, et rien de plus. Le serveur
// ne refuse pas de démarrer : les pages publiques n'ont pas besoin des
// migrations, et un démarrage raté serait pire que le problème signalé.
import { databaseHealth } from "./health";

/** Ce qu'on a à dire, ou `null` si la base est prête ou non configurée. */
export type MigrationWarning = {
  status: "unreachable" | "migrations_pending";
  /** Ligne unique, prête à écrire sur la console. */
  message: string;
};

/**
 * Traduit la sonde de santé en avertissement de démarrage.
 *
 * `databaseHealth` est lu une seule fois : au démarrage, on ne surveille pas
 * en boucle, on donne l'état à l'instant où le serveur se met à écouter.
 */
export async function migrationWarning(
  health: () => Promise<{ status: string; applied?: number; expected?: number; detail?: string }> = databaseHealth,
): Promise<MigrationWarning | null> {
  const h = await health();
  if (h.status === "ok" || h.status === "unconfigured") return null;

  if (h.status === "migrations_pending") {
    const numbers =
      h.applied !== undefined && h.expected !== undefined
        ? ` (${h.applied} appliquée(s) sur ${h.expected})`
        : "";
    return {
      status: "migrations_pending",
      message:
        `[server] base en retard de migrations${numbers} : ${h.detail ?? ""} ` +
        "Les pages publiques répondent, mais le catalogue, les comptes et les commandes " +
        "peuvent échouer en 500. Lancer `./node_modules/.bin/drizzle-kit migrate` (ou `pnpm run db:migrate`).",
    };
  }

  return {
    status: "unreachable",
    message:
      `[server] base injoignable au démarrage : ${h.detail ?? "cause inconnue"} ` +
      "Le site répond, mais catalogue, comptes, devis et commandes sont hors service tant que " +
      "la base n'est pas revenue (voir /api/health).",
  };
}

/**
 * Écrit l'avertissement sur la console, s'il y en a un. Ne jette jamais :
 * un contrôle de démarrage ne doit pas empêcher le serveur de se lever.
 */
export async function warnOnMigrationLag(
  health?: () => Promise<{ status: string; applied?: number; expected?: number; detail?: string }>,
): Promise<MigrationWarning | null> {
  try {
    const warning = await migrationWarning(health);
    if (!warning) return null;
    // eslint-disable-next-line no-console
    console.warn(warning.message);
    return warning;
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[server] contrôle des migrations impossible au démarrage", err);
    return null;
  }
}
