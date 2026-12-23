import { isFamilyVisual } from "../shared/catalogue-visuals";
import { readdirSync } from "node:fs";
import { join } from "node:path";

type ProductImage = { nsn: string | null; imageKey: string | null };
let index: ReadonlySet<string> | undefined;

// The number printed on these supplier images differs from the filename.
// Do not infer a gallery from these NSNs. Explicit operator media still works.
const mismatchedSupplierPhotos = new Set([
  "2520-00-655-9331", "2520-12-181-9076", "2920-01-415-9497",
  "3020-01-022-8276", "4330-01-326-8037", "5995-00-840-0793",
  "6680-00-730-0561",
]);

// Build the index once per process, with the files shipped in this release.
// In development Vite serves client/public directly.
function publishedFiles() {
  if (index) return index;
  const root = process.env.NODE_ENV === "production" ? "dist" : "client";
  try {
    index = new Set(readdirSync(join(root, "public", "images", "products"), { withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.startsWith("kkairis-nsn-"))
      .map(entry => entry.name));
  } catch {
    index = new Set<string>();
  }
  return index;
}

export function matchingPhotos(product: ProductImage, files = publishedFiles()): string[] {
  const nsn = product.nsn?.trim();
  if (nsn && mismatchedSupplierPhotos.has(nsn)) return [];
  if (!nsn || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(nsn)) return [];
  const stem = "kkairis-nsn-" + nsn;
  const primary = stem + ".jpg";
  if (!files.has(primary)) return [];
  const base = "/images/products/";
  // A custom primary also owns its gallery. Never add supplier photos to it.
  if (product.imageKey?.trim() && product.imageKey !== base + primary) return [];
  const result = [base + primary];
  for (let i = 2; i <= 6; i++) {
    const filename = stem + "-" + i + ".jpg";
    if (files.has(filename)) result.push(base + filename);
  }
  return result;
}

type DisplayProduct<T> = Omit<T, "imageKey"> & { imageKey: string | null };

// Files imported by the legacy web search have no verified provenance.
// Keep the original database value for review, never present it as a confirmed photo.
function unverified(key:string|null) {
  return /^\/?images\/products\/web-nsn-/i.test(key?.trim() ?? "");
}

export function displayPhoto<T extends ProductImage>(row: T): DisplayProduct<T> {
  if (unverified(row.imageKey)) return { ...row, imageKey:null };
  if (row.imageKey?.trim() && !isFamilyVisual(row.imageKey)) return row;
  if (isFamilyVisual(row.imageKey)) return { ...row, imageKey: matchingPhotos({ ...row, imageKey:null })[0] ?? null };
  const imageKey = matchingPhotos(row)[0];
  return imageKey ? { ...row, imageKey } : row;
}

export function detailPhotos<T extends ProductImage>(row: T): DisplayProduct<T> & { otherPhotos: string[] } {
  if (unverified(row.imageKey)) return { ...row, imageKey:null, otherPhotos:[] };
  const [first, ...otherPhotos] = matchingPhotos(isFamilyVisual(row.imageKey) ? {...row,imageKey:null} : row);
  return { ...row, imageKey: first ?? (isFamilyVisual(row.imageKey) ? null : row.imageKey), otherPhotos };
}
