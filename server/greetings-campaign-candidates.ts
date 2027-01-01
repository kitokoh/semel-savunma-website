import { db } from "./_core/db";
import { newsletterSubscribers, prospectSuppressions, stockBulletinOptIns, users } from "../drizzle/schema";
import {
  greetingsLocale,
  type GreetingsCandidate,
  type GreetingsLocale,
} from "@shared/greetings-campaign";

/**
 * Sources de destinataires d'une campagne de vœux.
 *
 * Trois sources seulement, toutes explicitement consentantes :
 *  - la lettre d'information (`newsletter_subscribers`), inscription explicite ;
 *  - le bulletin de stock (`stock_bulletin_opt_ins`), consentement daté ;
 *  - les comptes clients (`users`), consentement daté par la même table
 *    d'abonnement lorsque l'adresse y figure.
 *
 * Les correspondants de la boîte aux lettres ne sont JAMAIS lus ici : ce sont
 * des personnes avec qui l'on a échangé, pas des abonnés. Une adresse qui
 * apparaît dans `prospect_suppressions` (désinscription ou refus) est marquée
 * refusée, quelle que soit la source.
 *
 * Aucune écriture : la fonction ne fait que lire.
 */

export type GreetingsSuppression = { email: string; reason: string };

export type GreetingsCandidateSources = {
  newsletter: Array<{ email: string; locale: string }>;
  optIns: Array<{
    email: string;
    locale: string;
    consentAt: Date;
    consentSource: string;
    unsubscribedAt: Date | null;
    excluded: boolean;
  }>;
  customers: Array<{ email: string; locale: string }>;
  suppressions: GreetingsSuppression[];
  /** Correspondants de la boîte : toujours écartés, jamais abonnés. */
  mailboxCorrespondents?: Array<{ email: string; locale?: string }>;
};

const localeOf = (value: string | null | undefined): GreetingsLocale => {
  const parsed = greetingsLocale.safeParse((value ?? "").toLowerCase());
  return parsed.success ? parsed.data : "fr";
};

/** Croise les sources et rend une ligne candidate par adresse distincte. */
export function buildGreetingsCandidates(sources: GreetingsCandidateSources): GreetingsCandidate[] {
  const suppressed = new Map<string, string>();
  for (const row of sources.suppressions) suppressed.set(row.email.trim().toLowerCase(), row.reason);

  const optInByEmail = new Map<string, GreetingsCandidateSources["optIns"][number]>();
  for (const row of sources.optIns) optInByEmail.set(row.email.trim().toLowerCase(), row);

  const candidates: GreetingsCandidate[] = [];
  const push = (candidate: GreetingsCandidate) => candidates.push(candidate);

  for (const row of sources.newsletter) {
    const email = row.email.trim().toLowerCase();
    const suppression = suppressed.get(email);
    const optIn = optInByEmail.get(email);
    push({
      email,
      source: "newsletter",
      locale: localeOf(row.locale),
      consentAt: optIn ? optIn.consentAt.toISOString() : null,
      consentSource: optIn ? optIn.consentSource : "newsletter",
      subscribed: true,
      unsubscribedAt: optIn?.unsubscribedAt ? optIn.unsubscribedAt.toISOString() : null,
      refused: Boolean(suppression) || Boolean(optIn?.excluded),
    });
  }

  for (const row of sources.optIns) {
    const email = row.email.trim().toLowerCase();
    const suppression = suppressed.get(email);
    push({
      email,
      source: "optIn",
      locale: localeOf(row.locale),
      consentAt: row.consentAt.toISOString(),
      consentSource: row.consentSource,
      subscribed: true,
      unsubscribedAt: row.unsubscribedAt ? row.unsubscribedAt.toISOString() : null,
      refused: Boolean(suppression) || row.excluded,
    });
  }

  for (const row of sources.customers) {
    const email = row.email.trim().toLowerCase();
    const suppression = suppressed.get(email);
    const optIn = optInByEmail.get(email);
    push({
      email,
      source: "manual",
      locale: localeOf(row.locale),
      consentAt: optIn ? optIn.consentAt.toISOString() : null,
      consentSource: optIn ? optIn.consentSource : null,
      subscribed: false,
      unsubscribedAt: optIn?.unsubscribedAt ? optIn.unsubscribedAt.toISOString() : null,
      refused: Boolean(suppression) || Boolean(optIn?.excluded),
    });
  }

  // Un correspondant de la boîte n'est jamais assimilé à un abonné : il est
  // tracé comme exclu, même s'il figure par ailleurs dans une liste.
  for (const row of sources.mailboxCorrespondents ?? []) {
    push({
      email: row.email.trim().toLowerCase(),
      source: "mailboxCorrespondent",
      locale: localeOf(row.locale),
      consentAt: null,
      consentSource: null,
      subscribed: false,
      unsubscribedAt: null,
      refused: false,
    });
  }

  return candidates;
}

/** Lecture en base des sources. Aucun écrivain, aucune table de la boîte. */
export async function readGreetingsCandidateSources(): Promise<GreetingsCandidateSources> {
  const [newsletter, optIns, customers, suppressions] = await Promise.all([
    db.select({ email: newsletterSubscribers.email, locale: newsletterSubscribers.locale }).from(newsletterSubscribers),
    db.select({
      email: stockBulletinOptIns.email,
      locale: stockBulletinOptIns.locale,
      consentAt: stockBulletinOptIns.consentAt,
      consentSource: stockBulletinOptIns.consentSource,
      unsubscribedAt: stockBulletinOptIns.unsubscribedAt,
      excluded: stockBulletinOptIns.excluded,
    }).from(stockBulletinOptIns),
    db.select({ email: users.email, locale: users.locale }).from(users),
    db.select({ email: prospectSuppressions.email, reason: prospectSuppressions.reason })
      .from(prospectSuppressions),
  ]);
  return {
    newsletter,
    optIns,
    customers,
    suppressions: suppressions.map((row) => ({ email: row.email, reason: row.reason })),
  };
}
