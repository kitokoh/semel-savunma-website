import { isFamilyVisual } from "./catalogue-visuals";

/**
 * Audit du catalogue (#156 SEO, #186 traductions, #187 images).
 *
 * Fonctions pures, sans base de données : la même règle sert à l'écran admin,
 * aux exports XLSX et aux tests. Une provenance n'est jamais devinée à partir
 * du contenu de l'image : seul le préfixe du fichier (ou le fait qu'il vienne
 * de la médiathèque) est reconnu.
 */

// ── Provenance des images ────────────────────────────────────────────────────

export const IMAGE_AUDIT_STATUSES = [
  "missing",
  "family",
  "brand",
  "unverified",
  "unknown",
  "review",
] as const;

export type ImageAuditStatus = (typeof IMAGE_AUDIT_STATUSES)[number];

export type ImageProvenance = {
  source: string;
  licence: string;
  status: ImageAuditStatus;
  note: string;
};

const PROVENANCE_PREFIXES: { prefix: string; source: string; licence: string; status: ImageAuditStatus; note: string }[] = [
  { prefix: "kkairis-nsn-", source: "kkairis", licence: "a_verifier", status: "review", note: "Photo fournisseur kkairis, rattachée par NSN." },
  { prefix: "kkairis-depot-", source: "kkairis", licence: "a_verifier", status: "review", note: "Photo fournisseur kkairis (dépôt)." },
  { prefix: "verifie-nsn-", source: "web_verifie", licence: "a_verifier", status: "review", note: "Photo web vérifiée à l'œil (docs/photos-web-verifiees.md)." },
  { prefix: "wbparts-", source: "wbparts", licence: "a_verifier", status: "review", note: "Photo WBParts vérifiée par P/N." },
  { prefix: "nsnlookup-", source: "nsnlookup", licence: "a_verifier", status: "review", note: "Photo nsnlookup." },
  { prefix: "web-nsn-", source: "web_non_verifie", licence: "non_verifiee", status: "unverified", note: "Import web non vérifié : jamais affichée (displayPhoto la masque)." },
  { prefix: "bing-", source: "bing", licence: "non_verifiee", status: "unverified", note: "Recherche d'images Bing, non vérifiée." },
];

function fileNameOf(path: string): string {
  return path.trim().replace(/\\/g, "/").split("/").pop() ?? "";
}

export function classifyImageProvenance(imageKey: string | null | undefined): ImageProvenance {
  const value = imageKey?.trim() ?? "";
  if (!value) {
    return { source: "aucune", licence: "sans_objet", status: "missing", note: "Aucune image source." };
  }
  if (isFamilyVisual(value)) {
    return { source: "visuel_famille", licence: "interne", status: "family", note: "Visuel technique de secours : ce n'est pas une photo de la pièce." };
  }
  // Les lots historiques numérotent les fichiers (« 002-kkairis-depot-… ») :
  // le préfixe de lot ne doit pas masquer la provenance.
  const rawName = fileNameOf(value).toLowerCase();
  if (/(?:^|-)adsiz-tasarim-/.test(rawName)) {
    return { source: "logo_marque", licence: "interne", status: "brand", note: "Visuel de marque, pas une pièce : ne doit pas illustrer une fiche." };
  }
  const name = rawName.replace(/^\d+-/, "");
  if (/^\/(?:media|app-storage\/cms)\//i.test(value)) {
    return { source: "media_interne", licence: "interne", status: "review", note: "Média téléversé depuis l'administration : vérifier la pièce et les droits avant diffusion." };
  }
  for (const entry of PROVENANCE_PREFIXES) {
    if (name.startsWith(entry.prefix)) {
      return { source: entry.source, licence: entry.licence, status: entry.status, note: entry.note };
    }
  }
  return { source: "inconnue", licence: "inconnue", status: "unknown", note: "Préfixe non reconnu : provenance à documenter avant publication." };
}

/** Vrai si la photo affichée publiquement peut être considérée comme une vraie photo de pièce. */
export function hasUsablePhoto(imageKey: string | null | undefined): boolean {
  const value = imageKey?.trim() ?? "";
  if (!value || value === "/images/components.jpg") return false;
  const { status } = classifyImageProvenance(value);
  return status === "review" || status === "unknown";
}

// ── Audit SEO factuel (#156) ─────────────────────────────────────────────────

export const SEO_ISSUE_KEYS = [
  "nameTr",
  "nameFr",
  "nameEn",
  "nameAr",
  "nameRu",
  "nameUk",
  "description",
  "nsn",
  "partNumber",
  "category",
  "platform",
  "photo",
  "referenceName",
] as const;

export type SeoIssue = (typeof SEO_ISSUE_KEYS)[number];

export type SeoAuditProduct = {
  code: string;
  nsn?: string | null;
  partNumber?: string | null;
  stockCode?: string | null;
  category?: string | null;
  platform?: string | null;
  nameTr?: string | null;
  nameFr?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameRu?: string | null;
  nameUk?: string | null;
  specFr?: string | null;
  imageKey?: string | null;
};

const NAME_COLUMNS = {
  nameTr: "nameTr",
  nameFr: "nameFr",
  nameEn: "nameEn",
  nameAr: "nameAr",
  nameRu: "nameRu",
  nameUk: "nameUk",
} as const;

const REFERENCE_PREFIX = /^NSN\s*[:\-]/i;
const REFERENCE_ONLY = /^[0-9][0-9\s.\-/]{4,}$/;

/** Un nom qui n'est qu'une référence (« NSN:… », un NSN ou un P/N) n'aide pas l'acheteur. */
export function looksLikeReferenceName(name: string | null | undefined): boolean {
  const value = name?.trim() ?? "";
  if (!value) return false;
  return REFERENCE_PREFIX.test(value) || REFERENCE_ONLY.test(value);
}

/** Champs SEO manquants d'une fiche active, dans un ordre stable. */
export function seoIssues(product: SeoAuditProduct): SeoIssue[] {
  const issues: SeoIssue[] = [];
  for (const key of Object.keys(NAME_COLUMNS) as (keyof typeof NAME_COLUMNS)[]) {
    const value = product[key];
    if (typeof value !== "string" || value.trim() === "") issues.push(key);
  }
  if (!product.specFr?.trim()) issues.push("description");
  if (!product.nsn?.trim()) issues.push("nsn");
  if (!product.partNumber?.trim()) issues.push("partNumber");
  if (!product.category?.trim()) issues.push("category");
  if (!product.platform?.trim()) issues.push("platform");
  if (!hasUsablePhoto(product.imageKey)) issues.push("photo");
  if (Object.keys(NAME_COLUMNS).some((key) => looksLikeReferenceName(product[key as keyof typeof NAME_COLUMNS]))) {
    issues.push("referenceName");
  }
  return issues;
}

export function emptySeoIssueCounts(): Record<SeoIssue, number> {
  return Object.fromEntries(SEO_ISSUE_KEYS.map((key) => [key, 0])) as Record<SeoIssue, number>;
}

export function emptyImageStatusCounts(): Record<ImageAuditStatus, number> {
  return Object.fromEntries(IMAGE_AUDIT_STATUSES.map((key) => [key, 0])) as Record<ImageAuditStatus, number>;
}

/** Libellé lisible pour le rapport XLSX interne (l'écran admin utilise ses traductions). */
export function seoIssueLabel(issue: SeoIssue): string {
  const labels: Record<SeoIssue, string> = {
    nameTr: "Nom TR",
    nameFr: "Nom FR",
    nameEn: "Nom EN",
    nameAr: "Nom AR",
    nameRu: "Nom RU",
    nameUk: "Nom UK",
    description: "Description",
    nsn: "NSN",
    partNumber: "P/N",
    category: "Catégorie",
    platform: "Plateforme",
    photo: "Photo",
    referenceName: "Nom réduit à une référence",
  };
  return labels[issue];
}
