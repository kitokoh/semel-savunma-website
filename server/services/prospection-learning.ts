import { desc, sql } from "drizzle-orm";
import { db } from "../_core/db";
import { prospectLearning } from "../../drizzle/schema";

/**
 * Apprentissage des préférences de rédaction.
 *
 * Chaque intervention humaine sur un brouillon (modification, approbation,
 * rejet, réponse reçue) est journalisée dans `prospect_learning`. Les signaux
 * récents sont ensuite résumés en consignes de style bornées, injectées dans
 * le prompt de rédaction : le système s'améliore sans réentraîner de modèle.
 *
 * Aucune adresse e-mail n'est stockée dans les signaux.
 */

export type LearningKind = "edit" | "approve" | "reject" | "reply" | "auto_approve";

export type LearningSignal = {
  /** Longueur du corps avant/après modification humaine. */
  beforeLength?: number;
  afterLength?: number;
  /** Objet avant/après (borné). */
  beforeSubject?: string;
  afterSubject?: string;
  /** Extrait du corps retenu (borné, sans identifiants). */
  excerpt?: string;
  /** Motif de rejet ou issue de réponse. */
  reason?: string;
  outcome?: string;
  provider?: string;
};

export type LearningGuidance = {
  /** Consignes de style déduites, prêtes pour le prompt. */
  guidance: string;
  /** Nombre de signaux pris en compte. */
  signals: number;
  /** Statistiques lisibles pour l'écran d'administration. */
  stats: {
    edits: number;
    approvals: number;
    rejections: number;
    replies: number;
    averageBodyLength: number | null;
    preferredSubjectPrefix: string | null;
  };
};

const MAX_SIGNALS = 200;

function bounded(value: string | null | undefined, max: number): string | undefined {
  if (!value) return undefined;
  return value.replace(/\s+/g, " ").trim().slice(0, max) || undefined;
}

/** Enregistre un signal ; une erreur d'écriture ne doit jamais bloquer l'action métier. */
export async function recordLearning(input: {
  campaignId?: string | null;
  contactId?: string | null;
  kind: LearningKind;
  locale?: string | null;
  signal: LearningSignal;
}): Promise<void> {
  try {
    const signal: LearningSignal = {
      ...input.signal,
      beforeSubject: bounded(input.signal.beforeSubject, 160),
      afterSubject: bounded(input.signal.afterSubject, 160),
      excerpt: bounded(input.signal.excerpt, 400),
      reason: bounded(input.signal.reason, 120),
      outcome: bounded(input.signal.outcome, 60),
      provider: bounded(input.signal.provider, 40),
    };
    await db.insert(prospectLearning).values({
      campaignId: input.campaignId ?? null,
      contactId: input.contactId ?? null,
      kind: input.kind,
      locale: input.locale ?? null,
      signal: signal as Record<string, unknown>,
    });
  } catch {
    // Journalisation best-effort : l'action principale reste valide.
  }
}

/** Résume les signaux récents en consignes de style. Fonction pure, testable. */
export function summarizeLearning(rows: {
  kind: string;
  locale: string | null;
  signal: Record<string, unknown> | null;
}[]): LearningGuidance {
  const recent = rows.slice(0, MAX_SIGNALS);
  const edits = recent.filter((r) => r.kind === "edit");
  const approvals = recent.filter((r) => r.kind === "approve" || r.kind === "auto_approve");
  const rejections = recent.filter((r) => r.kind === "reject");
  const replies = recent.filter((r) => r.kind === "reply");

  const lengths = edits
    .map((r) => Number((r.signal as LearningSignal | null)?.afterLength))
    .filter((n) => Number.isFinite(n) && n > 0);
  const averageBodyLength = lengths.length
    ? Math.round(lengths.reduce((sum, n) => sum + n, 0) / lengths.length)
    : null;

  const subjectPrefixes = new Map<string, number>();
  for (const row of approvals) {
    const subject = String((row.signal as LearningSignal | null)?.afterSubject ?? "");
    const prefix = subject.split(/[—:–-]/)[0]?.trim().slice(0, 40);
    if (prefix && prefix.length >= 3) subjectPrefixes.set(prefix, (subjectPrefixes.get(prefix) ?? 0) + 1);
  }
  const preferredSubjectPrefix = [...subjectPrefixes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  const parts: string[] = [];
  if (averageBodyLength) {
    const target = Math.max(350, Math.min(1600, averageBodyLength));
    parts.push("Les brouillons retenus par l'opérateur font environ " + target + " caractères : vise cette longueur.");
  }
  if (edits.length >= 3) {
    const shortened = edits.filter((r) => {
      const s = r.signal as LearningSignal | null;
      return typeof s?.beforeLength === "number" && typeof s?.afterLength === "number" && s.afterLength < s.beforeLength * 0.85;
    }).length;
    if (shortened > edits.length / 2) parts.push("L'opérateur raccourcit souvent les brouillons : reste concis, une idée par paragraphe.");
  }
  if (rejections.length >= 2) {
    const reasons = rejections
      .map((r) => String((r.signal as LearningSignal | null)?.reason ?? ""))
      .filter(Boolean).slice(0, 3);
    if (reasons.length) parts.push("Brouillons rejetés précédemment (à éviter) : " + reasons.join(" ; ") + ".");
  }
  if (replies.length >= 2) {
    const outcomes = replies
      .map((r) => String((r.signal as LearningSignal | null)?.outcome ?? ""))
      .filter(Boolean);
    const positive = outcomes.filter((o) => o === "interested" || o === "converted").length;
    if (positive > outcomes.length / 2) parts.push("Les messages qui obtiennent une réponse positive posent une question simple et concrète en fin de message.");
  }
  if (preferredSubjectPrefix) parts.push("Objet habituellement retenu : commence par « " + preferredSubjectPrefix + " ».");

  return {
    guidance: parts.join(" ").slice(0, 900),
    signals: recent.length,
    stats: {
      edits: edits.length,
      approvals: approvals.length,
      rejections: rejections.length,
      replies: replies.length,
      averageBodyLength,
      preferredSubjectPrefix,
    },
  };
}

/** Charge les signaux récents (campagne + global) et en déduit les consignes. */
export async function loadLearningGuidance(campaignId?: string | null): Promise<LearningGuidance> {
  try {
    const rows = await db.select({
      kind: prospectLearning.kind,
      locale: prospectLearning.locale,
      signal: prospectLearning.signal,
    }).from(prospectLearning)
      .where(campaignId ? sql`${prospectLearning.campaignId} = ${campaignId} OR ${prospectLearning.campaignId} IS NULL` : undefined)
      .orderBy(desc(prospectLearning.createdAt))
      .limit(MAX_SIGNALS);
    return summarizeLearning(rows as { kind: string; locale: string | null; signal: Record<string, unknown> | null }[]);
  } catch {
    return summarizeLearning([]);
  }
}

/** Statistiques d'apprentissage pour l'écran d'administration. */
export async function learningStats(campaignId?: string | null) {
  const guidance = await loadLearningGuidance(campaignId);
  return guidance;
}
