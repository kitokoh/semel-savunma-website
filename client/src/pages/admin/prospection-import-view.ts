/**
 * Vue de l'import des contacts : libellés d'erreur, résumé de l'import et
 * aperçu textuel. Fonctions pures, sans état ni appel réseau : l'écran et les
 * tests partagent la même lecture du résumé et des motifs d'écart.
 */
import type { ImportIssue, ImportValidation } from "./prospection-import";

export type ImportResultView = {
  imported: number;
  duplicates: number;
  invalid: number;
  blocked: number;
};

export type ImportSummaryView = {
  /** Nombre de lignes envoyées à l'import (contacts retenus, cochés). */
  rows: number;
  /** Lignes écartées pour qualification inconnue ou e-mail invalide. */
  invalid: number;
  /** Doublons dans le fichier (dont conflits de qualification). */
  duplicates: number;
  /** Contacts marqués « ne pas contacter » parmi les lignes envoyées. */
  qualified: number;
};

/** Résumé affiché avant la réponse du serveur : ce qui part réellement. */
export function summarizeImport(validation: ImportValidation): ImportSummaryView {
  return {
    rows: validation.contacts.length,
    invalid: validation.invalid,
    duplicates: validation.duplicates,
    qualified: validation.contacts.filter((contact) => contact.qualification === "do_not_contact").length,
  };
}

/** Résumé final : le compte serveur fait foi pour importés et bloqués. */
export function mergeImportResult(server: { imported: number; duplicates: number; blocked: number }, validation: ImportValidation): ImportResultView {
  return { imported: server.imported, duplicates: validation.duplicates + server.duplicates, blocked: server.blocked, invalid: validation.invalid };
}

/** Code d'erreur de lecture renvoyé par `parseSpreadsheet`, traduit en clé de message. */
export const IMPORT_ERROR_KEYS = {
  INVALID_FILE_SIZE: "errSize",
  INVALID_FORMAT: "errFormat",
  INVALID_XLSX: "errXlsx",
  INVALID_CSV: "errCsv",
  IMPORT_LIMIT: "errLimit",
  DUPLICATE_HEADERS: "errDuplicateHeaders",
} as const;

export type ImportErrorKey = (typeof IMPORT_ERROR_KEYS)[keyof typeof IMPORT_ERROR_KEYS];

/** Clé de message pour une erreur de lecture ; `errGeneric` pour tout le reste. */
export function importErrorKey(failure: unknown): ImportErrorKey | "errGeneric" {
  const code = failure instanceof Error ? failure.message : "";
  return (IMPORT_ERROR_KEYS as Record<string, ImportErrorKey>)[code] ?? "errGeneric";
}

/** Clé de message du motif d'écart d'une ligne. */
export function issueReasonKey(reason: ImportIssue["reason"]): "issueInvalidEmail" | "issueDuplicate" | "issueConflicting" {
  if (reason === "conflicting_qualification") return "issueConflicting";
  if (reason === "duplicate") return "issueDuplicate";
  return "issueInvalidEmail";
}

/** Libellé du motif d'écart, dans la langue de l'écran. */
export function describeImportIssue(issue: ImportIssue, copy: Record<string, string>): string {
  return copy[issueReasonKey(issue.reason)] ?? issue.reason;
}
