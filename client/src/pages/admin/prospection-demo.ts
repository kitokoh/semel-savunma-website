/**
 * Parcours découverte de la prospection : données fictives et logique pure,
 * sans réseau ni écriture serveur. Une adresse de démonstration utilise le
 * domaine réservé « .invalid » (RFC 2606) : elle ne peut atteindre personne.
 *
 * Ce module ne contient aucun contact réel, aucun courriel réel, aucune clé.
 * Il sert uniquement à montrer, avant tout import, ce que le module ferait
 * d'un fichier : colonnes reconnues, doublon écarté, qualification, plafond.
 */
import { guessColumns, validateRows, type ParsedSheet } from "./prospection-import";
import { foldLower } from "./prospection-import";

/** Adresses de démonstration : domaine réservé, jamais joignables. */
export const DEMO_EMAILS = {
  kept: "demo.acheteur@exemple.invalid",
  duplicate: "DEMO.Acheteur@exemple.invalid",
} as const;

export const DEMO_CSV = [
  "email,owner_name,interest,qualification",
  `${DEMO_EMAILS.kept},Société Fictive A,Pièces détachées,prospect`,
  `${DEMO_EMAILS.duplicate},Société Fictive A (doublon),Pièces détachées,prospect`,
].join("\n") + "\n";

/**
 * Feuille de démonstration déjà analysée : mêmes en-têtes et mêmes lignes que
 * le CSV ci-dessus, sans lecture de fichier ni appel réseau.
 */
export const DEMO_SHEET: ParsedSheet = {
  headers: ["email", "owner_name", "interest", "qualification"],
  rows: [
    { email: DEMO_EMAILS.kept, owner_name: "Société Fictive A", interest: "Pièces détachées", qualification: "prospect" },
    { email: DEMO_EMAILS.duplicate, owner_name: "Société Fictive A (doublon)", interest: "Pièces détachées", qualification: "prospect" },
  ],
};

/** Correspondance devinée pour la feuille de démonstration. */
export const DEMO_MAPPING = guessColumns(DEMO_SHEET.headers);

export type DemoPreview = Readonly<{
  rows: number;
  kept: number;
  duplicates: number;
  invalid: number;
  emails: string[];
}>;

/** Aperçu de la démonstration : ce qui serait retenu, ce qui serait écarté. */
export function previewDemoImport(): DemoPreview {
  const { contacts, duplicates, invalid } = validateRows(DEMO_SHEET.rows, DEMO_MAPPING);
  return { rows: DEMO_SHEET.rows.length, kept: contacts.length, duplicates, invalid, emails: contacts.map((contact) => contact.email) };
}

/** Deux adresses ne sont jamais fusionnées au-delà de la casse et du point turc. */
export function isDemoDuplicatePair(): boolean {
  return foldLower(DEMO_EMAILS.kept) === foldLower(DEMO_EMAILS.duplicate);
}

export type DemoDailyLimit = Readonly<{
  sentToday: number;
  dailyLimit: number;
  /** Nombre qui partirait aujourd'hui si tout le reste partait maintenant. */
  sendable: number;
  /** Nombre qui resterait pour le lendemain, plafond atteint. */
  deferred: number;
  reached: boolean;
}>;

/**
 * Plafond quotidien d'une campagne : ce qui part aujourd'hui et ce qui
 * attendrait demain. Aucun envoi n'est déclenché par ce calcul.
 */
export function demoDailyLimit(sentToday: number, dailyLimit: number, pending: number): DemoDailyLimit {
  const limit = Math.max(1, Math.min(5000, Number.isFinite(dailyLimit) ? Math.floor(dailyLimit) : 50));
  const used = Math.max(0, Math.floor(sentToday) || 0);
  const waiting = Math.max(0, Math.floor(pending) || 0);
  const room = Math.max(0, limit - used);
  const sendable = Math.min(waiting, room);
  return { sentToday: used, dailyLimit: limit, sendable, deferred: waiting - sendable, reached: used >= limit };
}
