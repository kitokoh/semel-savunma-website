// ── AGENT-OWNED: aperçu des e-mails sortants ─────────────────────────────────
// Le contrôle demandé — « les e-mails envoyés au client sont-ils dans les cinq
// langues ? » — se fait sur les gabarits eux-mêmes, sans rien envoyer : on
// rend chaque e-mail dans chaque langue et on vérifie qu'aucun texte français
// ne subsiste dans une version étrangère.
import {
  customerStatusBody,
  customerStatusFooter,
  customerStatusGreeting,
  customerStatusHeading,
  customerStatusSubject,
  dirOf,
  emailLabel,
  EMAIL_LOCALES,
  orderStatusLabel,
  returnKindLabel,
  type EmailLocale,
} from "./email-i18n";

export type EmailKind = "quote" | "return" | "newOrder" | "orderStatus";

export const EMAIL_KINDS: EmailKind[] = ["quote", "return", "newOrder", "orderStatus"];

const KIND_TITLE: Record<EmailKind, string> = {
  quote: "Notification interne — nouvelle demande de devis",
  return: "Notification interne — demande de retour / annulation",
  newOrder: "Notification interne — nouvelle commande",
  orderStatus: "E-mail au client — changement de statut de commande",
};

export type EmailPreview = {
  kind: EmailKind;
  kindTitle: string;
  locale: EmailLocale;
  dir: "ltr" | "rtl";
  subject: string;
  /** Lignes de texte telles qu'elles apparaissent dans l'e-mail. */
  lines: string[];
};

/**
 * Rendu texte d'un e-mail, langue par langue. Les valeurs de données
 * (référence, nom, montant) restent identiques dans toutes les langues : seul
 * le texte rédigé change.
 */
export function buildEmailPreview(): EmailPreview[] {
  const out: EmailPreview[] = [];
  for (const kind of EMAIL_KINDS) {
    for (const locale of EMAIL_LOCALES) {
      out.push(previewOne(kind, locale));
    }
  }
  return out;
}

function previewOne(kind: EmailKind, locale: EmailLocale): EmailPreview {
  const base = {
    kind,
    kindTitle: KIND_TITLE[kind],
    locale,
    dir: dirOf(locale),
  };
  if (kind === "quote") {
    return {
      ...base,
      subject: `[Devis] M113-A2-VERIN — Mehmet Yılmaz (Semel Test)`,
      lines: [
        emailLabel(locale, "quoteTitle"),
        emailLabel(locale, "fullName") + " : Mehmet Yılmaz",
        emailLabel(locale, "company") + " : Semel Test",
        emailLabel(locale, "email") + " : mehmet@example.com",
        emailLabel(locale, "productCode") + " : M113-A2-VERIN",
        emailLabel(locale, "quantity") + " : 20",
        emailLabel(locale, "formLocale") + " : " + locale,
        emailLabel(locale, "file") + " : DEV-2026-0A1B2C",
        emailLabel(locale, "message"),
        emailLabel(locale, "replyHint"),
      ],
    };
  }
  if (kind === "return") {
    return {
      ...base,
      subject: `[Retour] SS-2026-0001 — ${returnKindLabel(locale, "iade")}`,
      lines: [
        emailLabel(locale, "returnTitle"),
        emailLabel(locale, "email") + " : client@example.com",
        emailLabel(locale, "orderNumber") + " : SS-2026-0001",
        emailLabel(locale, "requestKind") + " : " + returnKindLabel(locale, "iade"),
        emailLabel(locale, "formLocale") + " : " + locale,
        emailLabel(locale, "file") + " : IADE-2026-0A1B2C",
        emailLabel(locale, "replyHint"),
      ],
    };
  }
  if (kind === "newOrder") {
    return {
      ...base,
      subject: `[Commande] SS-2026-0001 — Mehmet Yılmaz`,
      lines: [
        emailLabel(locale, "newOrderTitle"),
        "SS-2026-0001",
        emailLabel(locale, "customer") + " : Mehmet Yılmaz",
        emailLabel(locale, "email") + " : mehmet@example.com",
      ],
    };
  }
  const status = orderStatusLabel(locale, "shipped");
  return {
    ...base,
    subject: customerStatusSubject(locale, "SS-2026-0001", status),
    lines: [
      emailLabel(locale, "statusTitle"),
      customerStatusHeading(locale, "SS-2026-0001"),
      customerStatusGreeting(locale, "Mehmet Yılmaz"),
      customerStatusBody(locale, status).replace(/<\/?strong>/g, ""),
      customerStatusFooter(locale),
    ],
  };
}

/**
 * Contrôle : dans une version non française, aucune ligne ne doit reprendre
 * telle quelle une ligne française du même e-mail. Renvoie les fuites.
 */
export function findFrenchLeaks(previews: EmailPreview[] = buildEmailPreview()) {
  const leaks: { kind: EmailKind; locale: EmailLocale; line: string }[] = [];
  for (const kind of EMAIL_KINDS) {
    const fr = previews.find((p) => p.kind === kind && p.locale === "fr");
    if (!fr) continue;
    const frLines = new Set(fr.lines.map((l) => l.trim()).filter((l) => l.length > 3));
    for (const p of previews.filter((x) => x.kind === kind && x.locale !== "fr")) {
      for (const line of p.lines) {
        const clean = line.trim();
        // Une ligne de données (référence, e-mail, valeur) est légitimement
        // identique dans toutes les langues ; seule une phrase compte.
        if (clean.length < 4) continue;
        if (!/\s/.test(clean)) continue;
        if (/[0-9@]/.test(clean)) continue;
        if (frLines.has(clean)) leaks.push({ kind, locale: p.locale, line: clean });
      }
    }
  }
  return leaks;
}
