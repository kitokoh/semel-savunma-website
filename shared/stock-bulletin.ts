import { z } from "zod";

/**
 * Bulletin de disponibilité du catalogue (issue #185).
 *
 * Logique pure partagée client/serveur : consentement opt-in, périmètre,
 * planification récurrente et calcul de la prochaine échéance. Aucun prix
 * n'entre dans le bulletin ; seules la référence/NSN, la désignation, la
 * disponibilité et l'URL canonique de la fiche sont publiées.
 */

export const bulletinLocales = ["fr", "en", "tr", "ar", "ru", "uk"] as const;
export const bulletinLocale = z.enum(bulletinLocales);
export type BulletinLocale = z.infer<typeof bulletinLocale>;

export const bulletinFrequencies = ["weekly", "daily", "monthly"] as const;
export const bulletinFrequency = z.enum(bulletinFrequencies);
export type BulletinFrequency = z.infer<typeof bulletinFrequency>;

/** Jour de la semaine ISO : 0 = lundi … 6 = dimanche. */
export const bulletinWeekday = z.number().int().min(0).max(6);
export const bulletinHour = z.number().int().min(0).max(23);

export const bulletinSchedule = z
  .strictObject({
    frequency: bulletinFrequency,
    /** weekly : 0 = lundi … 6 = dimanche. */
    weekday: bulletinWeekday.optional(),
    /** monthly : 1 … 28 (jamais 29-31 pour éviter les mois courts). */
    dayOfMonth: z.number().int().min(1).max(28).optional(),
    /** Heure UTC d'envoi. */
    hourUtc: bulletinHour,
  })
  .superRefine((value, ctx) => {
    if (value.frequency === "weekly" && value.weekday === undefined) {
      ctx.addIssue({ code: "custom", message: "BULLETIN_WEEKDAY_REQUIRED" });
    }
    if (value.frequency === "monthly" && value.dayOfMonth === undefined) {
      ctx.addIssue({ code: "custom", message: "BULLETIN_DAY_REQUIRED" });
    }
  });
export type BulletinSchedule = z.infer<typeof bulletinSchedule>;

/** Périmètre explicite choisi avant l'envoi. */
export const bulletinScope = z.strictObject({
  /** Intersect the selected prospect list with active stock subscriptions. */
  campaignId: z.uuid().optional(),
  /** Slugs de catégories ; vide = toutes les catégories actives. */
  categories: z.array(z.string().trim().min(1).max(120)).max(50).default([]),
  /** Références (code stock / NSN) ; vide = tout le périmètre catégories. */
  references: z.array(z.string().trim().min(1).max(80)).max(500).default([]),
  /** Afficher les quantités dans le message et le fichier. */
  showQuantities: z.boolean().default(true),
});
export type BulletinScope = z.infer<typeof bulletinScope>;

/** Ligne d'instantané horodaté. Aucun prix. */
export const bulletinRow = z.strictObject({
  code: z.string().min(1).max(80),
  nsn: z.string().max(40).nullable(),
  name: z.string().min(1).max(300),
  quantity: z.number().int().nonnegative(),
  /** URL canonique absolue de la fiche publique. */
  url: z.string().url(),
});
export type BulletinRow = z.infer<typeof bulletinRow>;

export const bulletinSnapshot = z.strictObject({
  generatedAt: z.iso.datetime(),
  rows: z.array(bulletinRow).max(10000),
});
export type BulletinSnapshot = z.infer<typeof bulletinSnapshot>;

/** Consentement explicite d'un destinataire. */
export const bulletinOptIn = z.strictObject({
  email: z.email().max(254),
  locale: bulletinLocale,
  /** Preuve de consentement : date d'acceptation explicite. */
  consentAt: z.iso.datetime(),
  consentSource: z.string().trim().min(1).max(120),
  unsubscribedAt: z.iso.datetime().nullable().default(null),
  excluded: z.boolean().default(false),
});
export type BulletinOptIn = z.infer<typeof bulletinOptIn>;

export const bulletinOptInInput = z.strictObject({
  email: z.email().max(254),
  locale: bulletinLocale,
  consentSource: z.string().trim().min(1).max(120),
  excluded: z.boolean().default(false),
});
export type BulletinOptInInput = z.infer<typeof bulletinOptInInput>;

/** Un destinataire ne reçoit le bulletin que s'il a consenti et n'est ni exclu ni désabonné. */
export function isBulletinRecipient(record: Pick<BulletinOptIn, "consentAt" | "unsubscribedAt" | "excluded">): boolean {
  return Boolean(record.consentAt) && record.unsubscribedAt === null && record.excluded === false;
}

export function filterBulletinRecipients(records: readonly BulletinOptIn[]): BulletinOptIn[] {
  const seen = new Set<string>();
  const out: BulletinOptIn[] = [];
  for (const record of records) {
    const key = record.email.trim().toLowerCase();
    if (seen.has(key) || !isBulletinRecipient(record)) continue;
    seen.add(key);
    out.push(record);
  }
  return out;
}

/** URL canonique d'une fiche produit : `<origin>/<locale>/urun/<code>`. */
export function bulletinProductUrl(origin: string, locale: BulletinLocale, code: string): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/${locale}/urun/${encodeURIComponent(code)}`;
}

/**
 * Prochaine échéance strictement postérieure à `after`.
 * Le calcul se fait en UTC pour être identique sur tous les serveurs.
 */
export function nextBulletinRun(schedule: BulletinSchedule, after: Date): Date {
  const candidate = new Date(Date.UTC(after.getUTCFullYear(), after.getUTCMonth(), after.getUTCDate(), schedule.hourUtc, 0, 0, 0));
  if (schedule.frequency === "daily") {
    if (candidate.getTime() <= after.getTime()) candidate.setUTCDate(candidate.getUTCDate() + 1);
    return candidate;
  }
  if (schedule.frequency === "weekly") {
    const weekday = schedule.weekday ?? 0;
    // getUTCDay() : 0 = dimanche … 6 = samedi → convertir en 0 = lundi.
    const current = (candidate.getUTCDay() + 6) % 7;
    let delta = (weekday - current + 7) % 7;
    if (delta === 0 && candidate.getTime() <= after.getTime()) delta = 7;
    candidate.setUTCDate(candidate.getUTCDate() + delta);
    return candidate;
  }
  const day = schedule.dayOfMonth ?? 1;
  candidate.setUTCDate(day);
  if (candidate.getTime() <= after.getTime()) {
    candidate.setUTCMonth(candidate.getUTCMonth() + 1);
    candidate.setUTCDate(day);
  }
  return candidate;
}

/** Clé de créneau : empêche un double envoi sur la même échéance. */
export function bulletinSlotKey(schedule: BulletinSchedule, runAt: Date): string {
  const iso = runAt.toISOString().slice(0, 13); // AAAA-MM-JJTHH
  return `${schedule.frequency}:${iso}`;
}

const SUBJECTS: Record<BulletinLocale, string> = {
  fr: "Disponibilité du catalogue — Semel Savunma",
  en: "Catalogue availability — Semel Savunma",
  tr: "Katalog stok durumu — Semel Savunma",
  ar: "توفر الكتالوج — Semel Savunma",
  ru: "Наличие на складе — Semel Savunma",
  uk: "Наявність на складі — Semel Savunma",
};

const INTROS: Record<BulletinLocale, string> = {
  fr: "Voici la disponibilité de nos références à la date indiquée. Le fichier Excel joint contient les liens vers chaque fiche.",
  en: "Here is the availability of our references at the stated time. The attached Excel file links to each product page.",
  tr: "Belirtilen tarihte referanslarımızın stok durumu aşağıdadır. Ekli Excel dosyası her ürün sayfasına bağlantı içerir.",
  ar: "فيما يلي توفر مراجعنا في التاريخ المذكور. يحتوي ملف Excel المرفق على روابط لكل صفحة منتج.",
  ru: "Ниже — наличие наших позиций на указанную дату. Во вложенном файле Excel есть ссылки на каждую карточку.",
  uk: "Нижче — наявність наших позицій на вказану дату. У вкладеному файлі Excel є посилання на кожну картку.",
};

const UNSUBSCRIBE: Record<BulletinLocale, string> = {
  fr: "Vous recevez ce bulletin car vous avez accepté de le recevoir. Pour vous désabonner, répondez « STOP ».",
  en: "You receive this bulletin because you opted in. To unsubscribe, reply \"STOP\".",
  tr: "Bu bülteni almayı kabul ettiğiniz için alıyorsunuz. Çıkmak için \"STOP\" yazıp yanıtlayın.",
  ar: "تتلقى هذه النشرة لأنك وافقت على استلامها. لإلغاء الاشتراك، أجب بـ «STOP».",
  ru: "Вы получаете этот бюллетень, потому что согласились его получать. Чтобы отписаться, ответьте «STOP».",
  uk: "Ви отримуєте цей бюлетень, бо погодилися його отримувати. Щоб відписатися, дайте відповідь «STOP».",
};

const QUANTITY_LABEL: Record<BulletinLocale, string> = {
  fr: "Disponibilité",
  en: "Availability",
  tr: "Stok",
  ar: "التوفر",
  ru: "Наличие",
  uk: "Наявність",
};

export function bulletinSubject(locale: BulletinLocale): string {
  return SUBJECTS[locale];
}

export function bulletinUnsubscribeLine(locale: BulletinLocale): string {
  return UNSUBSCRIBE[locale];
}

/** Brouillon de message multilingue, modifiable avant envoi. */
export function bulletinDraft(locale: BulletinLocale, snapshot: BulletinSnapshot, scope: BulletinScope): { subject: string; body: string } {
  const lines = snapshot.rows.map((row) => {
    const ref = row.nsn ? `${row.code} · ${row.nsn}` : row.code;
    const qty = scope.showQuantities ? ` — ${QUANTITY_LABEL[locale]}: ${row.quantity}` : "";
    return `- ${ref} — ${row.name}${qty}\n  ${row.url}`;
  });
  const body = [
    INTROS[locale],
    "",
    `${snapshot.generatedAt}`,
    "",
    ...lines,
    "",
    UNSUBSCRIBE[locale],
  ].join("\n");
  return { subject: SUBJECTS[locale], body };
}
