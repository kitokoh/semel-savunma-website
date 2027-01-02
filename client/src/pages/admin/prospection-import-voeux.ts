/**
 * Lot #180 · Import de Prospection · fichier exemple pour les vœux et bilan
 * AVANT import.
 *
 * Le module est purement local : il construit un CSV fictif, le relit avec le
 * lecteur d'import existant, puis rend un bilan que l'opérateur relit avant
 * toute écriture. Aucun appel réseau, aucune écriture serveur, aucun envoi.
 *
 * Règle de consentement : la qualification d'un contact (« client »,
 * « prospect », « en cours ») n'est JAMAIS un consentement. Le bilan range donc
 * dans « consentement à vérifier » toute adresse retenue qui n'est pas
 * explicitement marquée « ne pas contacter » : celle-là est écartée d'office,
 * les autres attendent une vérification humaine. Le bilan ne valide aucun
 * destinataire de campagne.
 *
 * Six langues, arabe compris : fr, en, tr, ar, ru, uk.
 */
import { guessColumns, parseSpreadsheet, validateRows, type ImportIssue, type ImportValidation } from "./prospection-import";

export const VOEUVX_LOCALES = ["fr", "en", "tr", "ar", "ru", "uk"] as const;
export type VoeuxLocale = (typeof VOEUVX_LOCALES)[number];

/** En-têtes du fichier exemple (mêmes clés que le modèle d'import). */
export const VOEUVX_HEADERS = ["email", "owner_name", "interest", "qualification"] as const;

const LABELS: Record<VoeuxLocale, {
  title: string; intro: string; hint: string; download: string;
  rows: string; eligible: string; blocked: string; invalid: string; duplicates: string; toVerify: string;
  noConsent: string; issues: string; issueInvalidEmail: string; issueDuplicate: string; issueConflicting: string;
  sampleNote: string; dir: "ltr" | "rtl";
}> = {
  fr: {
    title: "Fichier exemple pour les vœux",
    intro: "Un fichier fictif, relu avant import : aucun envoi n’est déclenché depuis cet aperçu.",
    hint: "La qualification n’est pas un consentement : seules les lignes marquées « ne pas contacter » sont écartées d’office, les autres restent à vérifier.",
    download: "Télécharger l’exemple des vœux (CSV)",
    rows: "lignes retenues", eligible: "adresses écartées d’office", blocked: "ne pas contacter", invalid: "adresses invalides",
    duplicates: "doublons", toVerify: "consentement à vérifier", noConsent: "Aucune adresse n’est validée par la qualification.",
    issues: "Lignes écartées", issueInvalidEmail: "adresse e-mail invalide ou qualification inconnue",
    issueDuplicate: "doublon dans le fichier", issueConflicting: "doublon avec une qualification différente : marqué « ne pas contacter »",
    sampleNote: "Données fictives uniquement (adresses en .invalid).", dir: "ltr",
  },
  en: {
    title: "Sample file for the greetings",
    intro: "A fictional file, reviewed before import: nothing is sent from this preview.",
    hint: "Qualification is not consent: only rows marked “do not contact” are ruled out, the rest stay to be verified.",
    download: "Download the greetings sample (CSV)",
    rows: "rows kept", eligible: "addresses ruled out", blocked: "do not contact", invalid: "invalid addresses",
    duplicates: "duplicates", toVerify: "consent to verify", noConsent: "No address is approved by its qualification.",
    issues: "Skipped rows", issueInvalidEmail: "invalid email address or unknown qualification",
    issueDuplicate: "duplicate in the file", issueConflicting: "duplicate with a different qualification: marked “do not contact”",
    sampleNote: "Fictional data only (addresses under .invalid).", dir: "ltr",
  },
  tr: {
    title: "Yeni yıl için örnek dosya",
    intro: "Kurgusal bir dosya, içe aktarmadan önce yeniden okunur: bu önizlemeden hiçbir gönderim yapılmaz.",
    hint: "Nitelik onay değildir: yalnızca «iletişim kurmayın» olarak işaretli satırlar elenir, diğerleri doğrulanmayı bekler.",
    download: "Yeni yıl örneğini indir (CSV)",
    rows: "kalan satır", eligible: "baştan elenen adres", blocked: "iletişim kurmayın", invalid: "geçersiz adres",
    duplicates: "yinelenen", toVerify: "doğrulanacak onay", noConsent: "Hiçbir adres niteliğiyle onaylanmaz.",
    issues: "Atlanan satırlar", issueInvalidEmail: "geçersiz e-posta adresi veya bilinmeyen nitelik",
    issueDuplicate: "dosyada yinelenen", issueConflicting: "farklı nitelikle yinelenen: “iletişim kurmayın” olarak işaretlendi",
    sampleNote: "Yalnızca kurgusal veri (.invalid adresler).", dir: "ltr",
  },
  ar: {
    title: "ملف مثال للتهاني",
    intro: "ملف تجريبي يُراجع قبل الاستيراد: لا يُرسل شيء من هذه المعاينة.",
    hint: "التصنيف ليس موافقة: الأسطر الموسومة «لا تتواصل» فقط تُستبعد، والبقية تبقى للتحقق.",
    download: "تنزيل مثال التهاني (CSV)",
    rows: "أسطر محفوظة", eligible: "عناوين مستبعدة", blocked: "لا تتواصل", invalid: "عناوين غير صالحة",
    duplicates: "مكرر", toVerify: "موافقة تحتاج تحققًا", noConsent: "لا يُعتمد أي عنوان بسبب تصنيفه.",
    issues: "الأسطر المستبعدة", issueInvalidEmail: "عنوان بريد غير صالح أو تصنيف غير معروف",
    issueDuplicate: "مكرر في الملف", issueConflicting: "مكرر بتصنيف مختلف: وُسم «لا تتواصل»",
    sampleNote: "بيانات تجريبية فقط (عناوين بنطاق .invalid).", dir: "rtl",
  },
  ru: {
    title: "Пример файла для поздравлений",
    intro: "Вымышленный файл, перечитанный перед импортом: из предпросмотра ничего не отправляется.",
    hint: "Квалификация — не согласие: исключаются только строки «не связываться», остальные требуют проверки.",
    download: "Скачать пример поздравлений (CSV)",
    rows: "строк сохранено", eligible: "адреса исключены", blocked: "не связываться", invalid: "неверные адреса",
    duplicates: "дубликаты", toVerify: "согласие требует проверки", noConsent: "Ни один адрес не одобрен квалификацией.",
    issues: "Пропущенные строки", issueInvalidEmail: "неверный адрес почты или неизвестная квалификация",
    issueDuplicate: "дубликат в файле", issueConflicting: "дубликат с другой квалификацией: помечен «не связываться»",
    sampleNote: "Только вымышленные данные (адреса в домене .invalid).", dir: "ltr",
  },
  uk: {
    title: "Зразок файлу для вітань",
    intro: "Вигаданий файл, перечитаний перед імпортом: з цього перегляду нічого не надсилається.",
    hint: "Кваліфікація — не згода: виключаються лише рядки «не зв’язуватися», решта потребує перевірки.",
    download: "Завантажити зразок вітань (CSV)",
    rows: "рядків збережено", eligible: "адреси виключено", blocked: "не зв’язуватися", invalid: "недійсні адреси",
    duplicates: "дублікати", toVerify: "згода потребує перевірки", noConsent: "Жодна адреса не схвалена кваліфікацією.",
    issues: "Пропущені рядки", issueInvalidEmail: "недійсна адреса пошти або невідома кваліфікація",
    issueDuplicate: "дублікат у файлі", issueConflicting: "дублікат з іншою кваліфікацією: позначено «не зв’язуватися»",
    sampleNote: "Лише вигадані дані (адреси в домені .invalid).", dir: "ltr",
  },
};

/** Libellés de l'écran, dans les six langues (arabe inclus). */
export function voeuxCopy(locale: VoeuxLocale) {
  return LABELS[locale] ?? LABELS.fr;
}

/**
 * Lignes fictives de l'exemple : une adresse valide par cas couvert.
 * Aucune adresse réelle, tout est en `.invalid`.
 */
export const VOEUVX_SAMPLE_ROWS: readonly (readonly [string, string, string, string])[] = [
  ["voeux.prospect@example.invalid", "Camille Durand", "Roulements", "prospect"],
  ["voeux.client@example.invalid", "Deniz Aydın", "Roulements", "client"],
  ["voeux.stop@example.invalid", "Sacha Martin", "Pneus", "ne pas contacter"],
  ["Voeux.Prospect@Example.Invalid", "Camille D.", "Roulements", "prospect"],
  ["pas-une-adresse", "Sans adresse", "Pneus", "prospect"],
  ["voeux.conflit@example.invalid", "Léa Roy", "Roulements", "prospect"],
  ["voeux.conflit@example.invalid", "Léa R.", "Roulements", "ne pas contacter"],
];

const cell = (value: string) => (/[",\r\n;]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value);

/** Construit le CSV de l'exemple (RFC 4180, séparateur virgule, UTF-8). */
export function buildVoeuxSampleCsv(): string {
  const lines = [VOEUVX_HEADERS.join(",")];
  for (const row of VOEUVX_SAMPLE_ROWS) lines.push(row.map(cell).join(","));
  return lines.join("\n") + "\n";
}

/** Nom du fichier exemple, sans caractère hors ASCII. */
export function voeuxSampleFileName(): string {
  return "prospection-voeux-modele.csv";
}

export type VoeuxIssue = ImportIssue & { label: string };

export type VoeuxBilan = {
  /** Lignes du fichier, en-tête exclu. */
  rows: number;
  /** Contacts retenus après validation (doublons et invalides écartés). */
  kept: number;
  /** Adresses marquées « ne pas contacter » : écartées d'office. */
  blocked: number;
  /** Adresses valides mais sans consentement établi : à vérifier. */
  toVerify: number;
  /** Lignes écartées : adresse invalide ou qualification inconnue. */
  invalid: number;
  /** Doublons dans le fichier (dont conflits de qualification). */
  duplicates: number;
  /** Détail des lignes écartées, avec leur libellé traduit. */
  issues: VoeuxIssue[];
  /** Le consentement n'est jamais déduit de la qualification. */
  consentFromQualification: false;
  /** Aucun envoi n'est déclenché par le bilan. */
  sendsMail: false;
  /** Libellés de l'écran pour la langue demandée. */
  copy: ReturnType<typeof voeuxCopy>;
};

/** Bilan avant import : ce qui partirait réellement, et ce qui reste à vérifier. */
export function buildVoeuxBilan(validation: ImportValidation, locale: VoeuxLocale = "fr", rowCount?: number): VoeuxBilan {
  const copy = voeuxCopy(locale);
  const label = (reason: ImportIssue["reason"]) =>
    reason === "conflicting_qualification" ? copy.issueConflicting : reason === "duplicate" ? copy.issueDuplicate : copy.issueInvalidEmail;
  const blocked = validation.contacts.filter((contact) => contact.qualification === "do_not_contact").length;
  return {
    rows: rowCount ?? validation.contacts.length + validation.issues.length,
    kept: validation.contacts.length,
    blocked,
    // Toute adresse retenue non marquée « ne pas contacter » reste à vérifier :
    // sa qualification (client, prospect, en cours) ne prouve aucun consentement.
    toVerify: validation.contacts.length - blocked,
    invalid: validation.invalid,
    duplicates: validation.duplicates,
    issues: validation.issues.map((issue) => ({ ...issue, label: label(issue.reason) })),
    consentFromQualification: false,
    sendsMail: false,
    copy,
  };
}

/**
 * Relit le fichier exemple avec le lecteur d'import et rend le bilan avant
 * import. Séparateur, BOM et ligne « sep= » sont ceux gérés par l'import.
 */
export async function reviewVoeuxSample(locale: VoeuxLocale = "fr", csv: string = buildVoeuxSampleCsv()): Promise<VoeuxBilan> {
  const file = new File([new TextEncoder().encode(csv)], voeuxSampleFileName(), { type: "text/csv" });
  const sheet = await parseSpreadsheet(file);
  const mapping = guessColumns(sheet.headers);
  return buildVoeuxBilan(validateRows(sheet.rows, mapping), locale, sheet.rows.length);
}
