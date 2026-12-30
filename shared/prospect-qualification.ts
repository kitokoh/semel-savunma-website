export const qualificationValues = ["client", "in_progress", "prospect", "do_not_contact"] as const;
export type Qualification = (typeof qualificationValues)[number];

/** Normalise une qualification libre (Excel) vers une valeur connue. */
export function parseQualification(raw: string | null | undefined): Qualification | null {
  if (!raw) return null;
  const value = raw.trim().normalize("NFC").toLowerCase().replace(/i\u0307/g, "i");
  if (!value) return null;
  if (/^(client|client existant|existing client|customer|müşteri|musteri|عميل|клиент|клієнт)$/.test(value)) return "client";
  if (/^(en cours|in progress|in_progress|conversion|devis|quote|teklif|قيد|в процессе|в роботі)$/.test(value)) return "in_progress";
  if (/^(prospect|prospekt|potentiel|lead|aday|محتمل|потенциальный|потенційний)$/.test(value)) return "prospect";
  if (/^(ne pas contacter|do not contact|do_not_contact|stop|désinscrit|unsubscribed|opt.?out|çıkma|çikma|cikma|إلغاء|отписаться|відписатися)$/.test(value)) return "do_not_contact";
  return null;
}
