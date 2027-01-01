import { VEHICLES } from "@shared/vehicle-display";

// Contrat d'import d'un modèle GLB local, autonome et autorisé.
// Ces règles sont volontairement strictes : un modèle qui échoue ici n'est
// jamais chargé, et le studio retombe sur l'illustration procédurale.
export const GLB_LIMITS = {
  maxBytes: 4_000_000,
  maxTriangles: 150_000,
  maxNodes: 1500,
  maxTextureEdge: 2048,
  maxTextures: 12,
  maxMaterials: 24,
} as const;

export type GlbRejection =
  | "too-heavy"
  | "not-glb"
  | "not-gltf-2"
  | "network-resource"
  | "external-resource"
  | "unsupported-extension"
  | "too-many-nodes"
  | "too-many-triangles"
  | "too-many-textures"
  | "texture-too-large"
  | "too-many-materials"
  | "no-geometry";

export type GlbAudit =
  | { ok: true; triangles: number; nodes: number; textures: number; materials: number }
  | { ok: false; reason: GlbRejection };

const MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;

// Extensions qu'un chargeur local sait lire sans décodeur tiers ni fichier
// supplémentaire. Tout le reste est refusé plutôt que deviné.
const ALLOWED_EXTENSIONS = new Set([
  "KHR_materials_unlit",
  "KHR_materials_clearcoat",
  "KHR_materials_specular",
  "KHR_materials_ior",
  "KHR_texture_transform",
  "KHR_mesh_quantization",
  "EXT_texture_webp",
]);

const NETWORK = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

export function isLocalModelUrl(url: string) {
  if (typeof url !== "string" || !url.trim()) return false;
  if (url.length > 200) return false;
  if (NETWORK.test(url)) return false;
  if (url.includes("..") || url.includes("\\")) return false;
  return /^\/[A-Za-z0-9._~\-\/]+\.glb$/i.test(url);
}

type GltfLike = {
  asset?: { version?: string };
  extensionsRequired?: string[];
  extensionsUsed?: string[];
  buffers?: { uri?: string }[];
  images?: { uri?: string; mimeType?: string }[];
  meshes?: { primitives?: { indices?: number; mode?: number }[] }[];
  accessors?: { count?: number }[];
  nodes?: unknown[];
  textures?: unknown[];
  materials?: unknown[];
};

/** Audite les octets d'un GLB avant tout chargement. Aucune requête n'est émise. */
export function auditGlb(bytes: Uint8Array): GlbAudit {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength < 20) return { ok: false, reason: "not-glb" };
  if (bytes.byteLength > GLB_LIMITS.maxBytes) return { ok: false, reason: "too-heavy" };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== MAGIC) return { ok: false, reason: "not-glb" };
  if (view.getUint32(4, true) !== 2) return { ok: false, reason: "not-gltf-2" };
  const declared = view.getUint32(8, true);
  if (declared !== bytes.byteLength) return { ok: false, reason: "not-glb" };

  // Premier bloc JSON. Sa longueur et son type sont lus, jamais interprétés
  // comme du texte avant validation.
  const jsonLength = view.getUint32(12, true);
  const jsonType = view.getUint32(16, true);
  if (jsonType !== CHUNK_JSON) return { ok: false, reason: "not-glb" };
  const jsonEnd = 20 + jsonLength;
  if (jsonEnd > bytes.byteLength) return { ok: false, reason: "not-glb" };

  let gltf: GltfLike;
  try {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes.subarray(20, jsonEnd));
    gltf = JSON.parse(text) as GltfLike;
  } catch {
    return { ok: false, reason: "not-glb" };
  }

  if (gltf.asset?.version !== "2.0") return { ok: false, reason: "not-gltf-2" };

  // Une URI externe, distante ou non, sortirait le modèle de son fichier :
  // on refuse sans même tenter de la résoudre.
  for (const buffer of gltf.buffers ?? []) {
    if (buffer.uri !== undefined) {
      if (NETWORK.test(buffer.uri)) return { ok: false, reason: "network-resource" };
      return { ok: false, reason: "external-resource" };
    }
  }
  for (const image of gltf.images ?? []) {
    if (image.uri !== undefined) {
      if (NETWORK.test(image.uri)) return { ok: false, reason: "network-resource" };
      return { ok: false, reason: "external-resource" };
    }
  }

  for (const ext of gltf.extensionsRequired ?? []) {
    if (!ALLOWED_EXTENSIONS.has(ext)) return { ok: false, reason: "unsupported-extension" };
  }

  const nodes = gltf.nodes?.length ?? 0;
  if (nodes > GLB_LIMITS.maxNodes) return { ok: false, reason: "too-many-nodes" };

  const textures = gltf.textures?.length ?? 0;
  if (textures > GLB_LIMITS.maxTextures) return { ok: false, reason: "too-many-textures" };

  const materials = gltf.materials?.length ?? 0;
  if (materials > GLB_LIMITS.maxMaterials) return { ok: false, reason: "too-many-materials" };

  let triangles = 0;
  for (const mesh of gltf.meshes ?? []) {
    for (const primitive of mesh.primitives ?? []) {
      const mode = primitive.mode ?? 4;
      if (mode !== 4) return { ok: false, reason: "unsupported-extension" };
      if (primitive.indices !== undefined) {
        const count = gltf.accessors?.[primitive.indices]?.count ?? 0;
        triangles += Math.floor(count / 3);
      }
    }
  }
  if (triangles > GLB_LIMITS.maxTriangles) return { ok: false, reason: "too-many-triangles" };
  if (triangles === 0) return { ok: false, reason: "no-geometry" };

  return { ok: true, triangles, nodes, textures, materials };
}

export type ModelSlot = {
  /** Chemin local sous client/public, ou URL absolue du même site. */
  url: string;
  /** Empreinte de la source approuvée ; un fichier qui diverge est refusé. */
  sha256: string;
  /** Auteur ou licence vérifiée, lisible par le PM. */
  source: string;
};

/**
 * Slots vides par défaut : aucun modèle n'est activé tant que le PM n'a pas
 * fourni un GLB autorisé et son empreinte. Le registre peut être surchargé
 * par `VITE_SEMEL_GLB_MODELS` (JSON) au déploiement.
 */
export const defaultModelSlots: Partial<Record<string, ModelSlot>> = {};

export function readModelSlots(raw?: string): Partial<Record<string, ModelSlot>> {
  if (!raw || raw.length > 4096) return defaultModelSlots;
  try {
    const parsed = JSON.parse(raw) as Record<string, ModelSlot>;
    if (!parsed || typeof parsed !== "object") return defaultModelSlots;
    const slots: Partial<Record<string, ModelSlot>> = {};
    for (const vehicle of VEHICLES) {
      const slot = parsed[vehicle.id];
      if (!slot || typeof slot.url !== "string" || !isLocalModelUrl(slot.url)) continue;
      if (typeof slot.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(slot.sha256)) continue;
      slots[vehicle.id] = { url: slot.url, sha256: slot.sha256.toLowerCase(), source: String(slot.source ?? "") };
    }
    return slots;
  } catch {
    return defaultModelSlots;
  }
}

export function modelSlotFor(id: string, raw?: string): ModelSlot | null {
  return readModelSlots(raw)[id] ?? null;
}

/** Empreinte SHA-256 en hexadécimal ; `crypto.subtle` est exigé par le contrat. */
export async function digest(bytes: Uint8Array): Promise<string | null> {
  const subtle = typeof globalThis !== "undefined" ? globalThis.crypto?.subtle : undefined;
  if (!subtle) return null;
  const hash = await subtle.digest("SHA-256", bytes as unknown as BufferSource);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type LoadResult = { ok: true; bytes: ArrayBuffer; triangles: number } | { ok: false; reason: GlbRejection | "hash-mismatch" | "fetch-failed" };

/**
 * Charge un GLB local depuis le même site, vérifie sa taille, son empreinte
 * et son contenu, puis le rend au parseur glTF. Refuse tout ce qui sort du
 * contrat : aucune requête vers un autre domaine, aucun fichier annexe.
 */
export async function loadLocalModel(slot: ModelSlot, fetcher: typeof fetch = fetch): Promise<LoadResult> {
  if (!isLocalModelUrl(slot.url)) return { ok: false, reason: "external-resource" };
  let response: Response;
  try {
    response = await fetcher(slot.url, { credentials: "same-origin", redirect: "error", cache: "force-cache" });
  } catch {
    return { ok: false, reason: "fetch-failed" };
  }
  if (!response.ok) return { ok: false, reason: "fetch-failed" };
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > GLB_LIMITS.maxBytes) return { ok: false, reason: "too-heavy" };
  const bytes = new Uint8Array(buffer);
  const audit = auditGlb(bytes);
  if (!audit.ok) return audit;
  const hash = await digest(bytes);
  if (!hash || hash !== slot.sha256) return { ok: false, reason: "hash-mismatch" };
  return { ok: true, bytes: buffer, triangles: audit.triangles };
}
