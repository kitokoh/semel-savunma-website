import { describe, expect, it } from "vitest";
import { auditGlb, GLB_LIMITS, isLocalModelUrl, readModelSlots, modelSlotFor, digest, loadLocalModel } from "./vehicleModelImport";

// GLB minimal fabriqué dans le test : un cube, aucun fichier externe, aucune
// texture. C'est le format que le studio accepte une fois autorisé.
function buildGlb(mutate?: (gltf: Record<string, unknown>) => void): Uint8Array {
  const positions = new Float32Array([
    -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
    -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5,
  ]);
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0]);
  const bin = Buffer.concat([Buffer.from(positions.buffer), Buffer.from(indices.buffer)]);
  const gltf: Record<string, unknown> = {
    asset: { version: "2.0", generator: "semel-test" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.6, 0.7, 0.5, 1], metallicFactor: 0.4, roughnessFactor: 0.5 } }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 8, type: "VEC3", min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] },
      { bufferView: 1, componentType: 5123, count: 36, type: "SCALAR" },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.byteLength, target: 34962 },
      { buffer: 0, byteOffset: positions.byteLength, byteLength: indices.byteLength, target: 34963 },
    ],
    buffers: [{ byteLength: bin.length }],
  };
  mutate?.(gltf);
  const json = Buffer.from(JSON.stringify(gltf), "utf8");
  const pad = (b: Buffer, fill: number) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
  const jsonPadded = pad(json, 0x20);
  const binPadded = pad(bin, 0);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + 8 + jsonPadded.length + 8 + binPadded.length, 8);
  const jsonHead = Buffer.alloc(8);
  jsonHead.writeUInt32LE(jsonPadded.length, 0);
  jsonHead.writeUInt32LE(0x4e4f534a, 4);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(binPadded.length, 0);
  binHead.writeUInt32LE(0x004e4942, 4);
  return new Uint8Array(Buffer.concat([header, jsonHead, jsonPadded, binHead, binPadded]));
}

const glb = () => buildGlb();

describe("contrat d'import GLB", () => {
  it("accepte un GLB local conforme et en compte les triangles", () => {
    const audit = auditGlb(glb());
    expect(audit).toEqual({ ok: true, triangles: 12, nodes: 1, textures: 0, materials: 1 });
  });

  it("refuse un fichier trop lourd avant de lire son contenu", () => {
    const bytes = new Uint8Array(GLB_LIMITS.maxBytes + 1);
    expect(auditGlb(bytes)).toEqual({ ok: false, reason: "too-heavy" });
  });

  it("refuse ce qui n'est pas un GLB ou pas du glTF 2", () => {
    expect(auditGlb(new Uint8Array(4))).toEqual({ ok: false, reason: "not-glb" });
    const wrong = glb();
    new DataView(wrong.buffer).setUint32(4, 1, true);
    expect(auditGlb(wrong)).toEqual({ ok: false, reason: "not-gltf-2" });
  });

  it("refuse toute ressource distante ou externe", () => {
    const remote = buildGlb((g) => { g.images = [{ uri: "https://cdn.example.com/x.png" }]; });
    expect(auditGlb(remote)).toEqual({ ok: false, reason: "network-resource" });
    const sibling = buildGlb((g) => { (g.buffers as { uri?: string }[])[0].uri = "parts.bin"; });
    expect(auditGlb(sibling)).toEqual({ ok: false, reason: "external-resource" });
  });

  it("refuse une extension requise non prise en charge", () => {
    const draco = buildGlb((g) => { g.extensionsRequired = ["KHR_draco_mesh_compression"]; });
    expect(auditGlb(draco)).toEqual({ ok: false, reason: "unsupported-extension" });
  });

  it("refuse un modèle sans géométrie ou trop dense", () => {
    const empty = buildGlb((g) => { g.meshes = [{ primitives: [] }]; });
    expect(auditGlb(empty)).toEqual({ ok: false, reason: "no-geometry" });
    const dense = buildGlb((g) => {
      (g.accessors as { count: number }[])[1].count = (GLB_LIMITS.maxTriangles + 1) * 3;
    });
    expect(auditGlb(dense)).toEqual({ ok: false, reason: "too-many-triangles" });
  });

  it("n'accepte que des chemins locaux en .glb", () => {
    expect(isLocalModelUrl("/models/vehicles/m113.glb")).toBe(true);
    expect(isLocalModelUrl("https://cdn.example.com/m113.glb")).toBe(false);
    expect(isLocalModelUrl("//cdn.example.com/m113.glb")).toBe(false);
    expect(isLocalModelUrl("/models/../secret.glb")).toBe(false);
    expect(isLocalModelUrl("/models/vehicle.gltf")).toBe(false);
    expect(isLocalModelUrl("")).toBe(false);
  });

  it("n'expose aucun slot par défaut et ignore une configuration invalide", () => {
    expect(modelSlotFor("m113")).toBeNull();
    expect(readModelSlots("{}")).toEqual({});
    expect(readModelSlots("not json")).toEqual({});
    expect(readModelSlots(JSON.stringify({ m113: { url: "https://x/m.glb", sha256: "a".repeat(64), source: "x" } }))).toEqual({});
    const slots = readModelSlots(JSON.stringify({ m113: { url: "/models/m113.glb", sha256: "A".repeat(64), source: "test" } }));
    expect(slots.m113).toEqual({ url: "/models/m113.glb", sha256: "a".repeat(64), source: "test" });
  });

  it("refuse un GLB dont l'empreinte diverge et accepte le bon", async () => {
    const bytes = glb();
    const sha256 = await digest(bytes);
    expect(sha256).toMatch(/^[a-f0-9]{64}$/);
    const ok = await loadLocalModel({ url: "/models/m113.glb", sha256: sha256!, source: "test" },
      (async () => new Response(new Uint8Array(bytes), { status: 200 })) as unknown as typeof fetch);
    expect(ok.ok).toBe(true);
    const bad = await loadLocalModel({ url: "/models/m113.glb", sha256: "0".repeat(64), source: "test" },
      (async () => new Response(new Uint8Array(bytes), { status: 200 })) as unknown as typeof fetch);
    expect(bad).toEqual({ ok: false, reason: "hash-mismatch" });
  });

  it("ne tente aucune requête si l'URL sort du contrat", async () => {
    let called = false;
    const fetcher = (async () => { called = true; return new Response(new Uint8Array(glb())); }) as unknown as typeof fetch;
    const result = await loadLocalModel({ url: "https://cdn.example.com/m.glb", sha256: "a".repeat(64), source: "x" }, fetcher);
    expect(result).toEqual({ ok: false, reason: "external-resource" });
    expect(called).toBe(false);
  });
});
