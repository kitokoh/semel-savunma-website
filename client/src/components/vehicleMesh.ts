import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vehicle } from "@shared/vehicle-display";

// Stylised navigation models. Dimensions are in scene units, not engineering data.
export const finishes = [0x899684, 0xcab48b, 0x708499] as const;

/** Matières de l'illustration. Aucune n'est un relevé technique. */
const palette = {
  coat: 0x899684,
  cap: 0x637461,
  rubber: 0x171f27,
  trim: 0x394957,
  alloy: 0xa9b8be,
  glass: 0x1e4059,
  lamp: 0xffecc4,
  mark: 0xed9856,
  edge: 0xdfe6e9,
} as const;

export type FinishKey = keyof typeof palette;
export type FinishState = { coat: T.Color; selected: number; paint: number };

export function buildVehicle(vehicle: Vehicle) {
  const materials: T.MeshStandardMaterial[] = [];
  const metal = (color: number, roughness = 0.47, metalness = 0.45) => {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness });
    materials.push(m);
    return m;
  };

  // Les matières qui portent la teinte du modèle suivent `finish()` ; celles
  // qui ne la portent pas sont fixes et ne sont jamais recolorées.
  const coat = metal(palette.coat);
  const cap = metal(palette.cap, 0.45);
  const rubber = metal(palette.rubber, 0.82, 0.12);
  const trim = metal(palette.trim, 0.5, 0.67);
  const alloy = metal(palette.alloy, 0.34, 0.72);
  const glass = metal(palette.glass, 0.19, 0.76);
  const lamp = metal(palette.lamp, 0.14, 0.24);
  lamp.emissive.setHex(0xffdfac).multiplyScalar(0.85);
  const mark = metal(palette.mark, 0.32, 0.24);

  // Reflet de détail : deux matières très dures pour les arêtes et les logos,
  // sans ajouter de géométrie. Elles remplacent les accents d'origine.
  const edge = metal(palette.edge, 0.28, 0.85);
  edge.envMapIntensity = 0.7;
  const logo = metal(palette.trim, 0.22, 0.9);
  logo.color.setHex(0x2a3947);

  const panelColors = Array.from({ length: 3 }, () => coat.clone());
  materials.push(...panelColors);

  // Teintes calculées une seule fois par modèle : pas de setHex dans la boucle
  // de rendu, `finish()` ne fait plus que recopier des couleurs.
  const capBase = new T.Color(palette.cap);
  const state: FinishState = { coat: new T.Color(palette.coat), selected: -1, paint: 0 };

  const root = new T.Group();
  const upper = new T.Group();
  const body = new T.Group();
  const rear = new T.Group();
  const near = new T.Group();
  root.add(upper, body, rear, near);

  const bins = new Map<T.Group, Map<T.Material, T.BufferGeometry[]>>();
  function add(g: T.Group, m: T.Material, geom: T.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    const shape = geom.index ? geom.toNonIndexed() : geom;
    if (shape !== geom) geom.dispose();
    shape.deleteAttribute("uv");
    shape.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))).translate(x, y, z);
    if (!bins.has(g)) bins.set(g, new Map());
    const groups = bins.get(g)!;
    if (!groups.has(m)) groups.set(m, []);
    groups.get(m)!.push(shape);
  }
  function block(g: T.Group, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0, tilt = 0) {
    const geom = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d);
    add(g, m, geom, x, y, z, 0, 0, tilt);
  }
  function disc(g: T.Group, m: T.Material, x: number, y: number, z: number, r: number, h: number, axis: "x" | "y" | "z" = "z", ends = 28) {
    add(g, m, new T.CylinderGeometry(r, r, h, ends), x, y, z, axis === "z" ? Math.PI / 2 : 0, 0, axis === "x" ? -Math.PI / 2 : 0);
  }
  function profile(g: T.Group, m: T.Material, pts: number[][], depth: number) {
    const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
    const geo = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2 });
    add(g, m, geo, 0, 0, -depth / 2);
  }
  const truck = vehicle.shape === "truck";
  const light = vehicle.shape === "utility";
  const wheeled = truck || light;
  const turret = vehicle.shape === "tank" || vehicle.shape === "artillery";
  const variant = vehicle.id;

  for (const sign of [-1, 1]) {
    const g = sign === 1 ? near : rear;
    const z = sign * 1.08;
    const axles = truck
      ? [-2.14, -0.99, 2.03]
      : light
        ? [-1.86, 1.86]
        : Array.from({ length: variant === "m113" ? 5 : 6 }, (_, i) => -2.12 + (4.24 * i) / (variant === "m113" ? 4 : 5));
    if (!wheeled) {
      const belt = new T.Shape();
      belt.moveTo(-2.16, -1.04);
      belt.lineTo(2.16, -1.04);
      belt.lineTo(2.73, -0.52);
      belt.quadraticCurveTo(3.14, 0.05, 2.49, 0.07);
      belt.lineTo(-2.49, 0.07);
      belt.quadraticCurveTo(-3.14, 0.05, -2.73, -0.52);
      belt.closePath();
      const hole = new T.Path();
      hole.moveTo(-2.1, -0.91);
      hole.lineTo(-2.6, -0.42);
      hole.quadraticCurveTo(-2.88, -0.07, -2.42, -0.07);
      hole.lineTo(2.42, -0.07);
      hole.quadraticCurveTo(2.88, -0.07, 2.6, -0.42);
      hole.lineTo(2.1, -0.91);
      hole.closePath();
      belt.holes.push(hole);
      add(g, rubber, new T.ExtrudeGeometry(belt, { depth: 0.57, bevelEnabled: false }), 0, 0, z - 0.285);
      const path = belt.getSpacedPoints(86);
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        block(g, trim, (a.x + b.x) / 2, (a.y + b.y) / 2, z, 0.113, 0.054, 0.63, 0, Math.atan2(b.y - a.y, b.x - a.x));
      }
      for (const x of [-2.54, 2.54]) {
        disc(g, trim, x, -0.25, z, 0.251, 0.53);
        disc(g, cap, x, -0.25, z + 0.275 * sign, 0.19, 0.055);
        disc(g, alloy, x, -0.25, z + 0.31 * sign, 0.085, 0.04);
      }
    }
    for (const x of axles) {
      const radius = wheeled ? 0.53 : 0.395;
      const y = wheeled ? -0.58 : -0.535;
      disc(g, rubber, x, y, z, radius, 0.465);
      if (wheeled) {
        for (let k = 0; k < 30; k++) {
          const angle = (Math.PI * k) / 15;
          block(g, rubber, x + 0.538 * Math.cos(angle), y + 0.538 * Math.sin(angle), z, 0.064, 0.091, 0.49, 0, angle);
        }
      }
      disc(g, cap, x, y, z + sign * 0.24, 0.317, 0.07);
      disc(g, trim, x, y, z + sign * 0.276, 0.26, 0.025);
      disc(g, coat, x, y, z + sign * 0.296, 0.21, 0.042);
      disc(g, alloy, x, y, z + sign * 0.335, 0.084, 0.055, "z", 12);
      for (let k = 0; k < 8; k++) {
        const angle = (Math.PI * k) / 4;
        disc(g, alloy, x + 0.156 * Math.cos(angle), y + 0.156 * Math.sin(angle), z + sign * 0.32, 0.021, 0.034, "z", 6);
      }
    }
    if (!wheeled) {
      for (let i = 0; i < 7; i++) {
        const x = -2.38 + 0.77 * i;
        block(body, coat, x, 0.065, 1.4 * sign, 0.742, 0.43, 0.12, 0.028);
        block(body, cap, x, 0.23, 1.468 * sign, 0.63, 0.044, 0.03);
        for (const dx of [-0.27, 0.27]) disc(body, alloy, x + dx, -0.07, sign * 1.47, 0.03, 0.025, "z", 6);
      }
    }
    block(body, cap, 0, 0.32, 1.22 * sign, 5.97, 0.114, 0.51, 0.022);
    for (const x of [2.22, 2.53]) block(body, trim, x, 0.403, sign * 1.24, 0.22, 0.089, 0.24, 0.022);
    block(body, trim, 2.91, 0.16, 1.05 * sign, 0.19, 0.22, 0.398, 0.035);
    disc(body, lamp, 3.02, 0.18, sign * 1.07, 0.073, 0.045, "x", 16);
    block(body, mark, -2.88, 0.12, 1.09 * sign, 0.06, 0.1, 0.24);
  }
  profile(body, coat, [[-2.85, 0.26], [-2.75, -0.28], [2.35, -0.28], [2.96, 0.16], [2.79, 0.32], [-2.54, 0.38]], 2.48);
  block(body, trim, -0.18, -0.287, 0, 4.52, 0.24, 1.6, 0.04);
  block(body, cap, 2.88, 0.02, 0, 0.16, 0.23, 1.79, 0.024, -0.51);
  for (let i = 0; i < 11; i++) block(body, trim, -2.61 + i * 0.103, 0.412, 0, 0.06, 0.07, 1.52, 0, 0.14);
  for (const z of [-0.96, 0.96]) block(body, trim, -2.1, 0.423, z, 1.02, 0.08, 0.21, 0.012);
  // Recessed deck panels and rails break up the specular highlight.
  for (const z of [-0.67, 0.67]) {
    block(body, coat, 1.72, 0.39, z, 1.47, 0.055, 0.91, 0.018);
    for (let i = 0; i < 8; i++) block(body, trim, 1.46 + i * 0.109, 0.427, z, 0.034, 0.023, 0.57);
    block(body, trim, 1.07, 0.446, z, 0.058, 0.06, 0.43);
    for (const x of [1.11, 2.35]) for (const dz of [-0.376, 0.376]) disc(body, alloy, x, 0.42, z + dz, 0.039, 0.03, "y", 8);
  }
  if (turret) {
    disc(upper, trim, -0.19, 0.455, 0, 1.03, 0.18, "y");
    disc(upper, cap, -0.19, 0.531, 0, 1.115, 0.12, "y");
    const tall = variant === "m109";
    const long = variant === "m1";
    profile(
      upper,
      coat,
      tall
        ? [[-1.94, 0.61], [-1.83, 1.49], [0.42, 1.48], [0.94, 0.96], [0.66, 0.61]]
        : long
          ? [[-2.04, 0.69], [-2.21, 1.21], [0.31, 1.24], [1.44, 0.83], [1.2, 0.62]]
          : [[-1.68, 0.74], [-1.33, 1.12], [-0.89, 1.32], [0.38, 1.29], [1.13, 0.94], [1.06, 0.68], [0.43, 0.58], [-1.08, 0.58]],
      2.03,
    );
    for (const sign of [-1, 1]) {
      block(upper, cap, -0.59, 0.94, 1.065 * sign, 1.455, 0.38, 0.13, 0.042);
      for (let i = 0; i < 6; i++) block(upper, trim, -1.16 + i * 0.113, 0.921, 1.139 * sign, 0.057, 0.195, 0.038, 0, 0.25);
      block(upper, mark, -0.06, 0.95, sign * 1.143, 0.069, 0.26, 0.019);
      block(upper, alloy, 0.05, 0.95, sign * 1.143, 0.055, 0.26, 0.019);
      block(upper, cap, -1.58, 0.81, sign * 0.72, 0.8, 0.29, 0.53, 0.038);
    }
    const top = tall ? 1.57 : 1.37;
    for (const [x, z, scale] of [[-0.55, 0.43, 1], [-0.28, -0.49, 0.75]]) {
      disc(upper, trim, x, top, z, 0.41 * scale, 0.17, "y", 12);
      disc(upper, glass, x, top + 0.079, z, 0.369 * scale, 0.109, "y", 12);
      disc(upper, coat, x, top + 0.171, z, 0.413 * scale, 0.08, "y", 12);
      block(upper, trim, x, top + 0.242, z, 0.28, 0.072, 0.08, 0.017);
    }
    const len = variant === "leo" ? 2.96 : 2.68;
    block(upper, cap, 1.019, 0.902, 0, 0.508, 0.469, 0.782, 0.09);
    disc(upper, trim, 1.34, 0.948, 0, 0.188, 0.29, "x");
    disc(upper, coat, 1.46 + len / 2, 0.948, 0, 0.089, len, "x");
    for (const [x, d, r] of [[1.6, 0.31, 0.136], [2.68, 0.44, 0.132], [1.39 + len, 0.291, 0.126]]) {
      disc(upper, cap, x, 0.948, 0, r, d, "x");
      disc(upper, trim, x + d / 2, 0.948, 0, r + 0.006, 0.026, "x");
    }
  } else if (wheeled) {
    if (truck) {
      block(upper, coat, -1.01, 0.94, 0, 3.34, 1.04, 2.32, 0.087);
      for (let k = 0; k < 7; k++) block(upper, cap, -2.47 + k * 0.485, 0.958, 0, 0.067, 1.1, 2.366, 0.03);
    }
    const start = truck ? 0.78 : -1.78;
    const height = variant === "mrap" ? 1.76 : 1.46;
    profile(upper, coat, [[start, 0.4], [start + 0.11, height], [1.52, height], [2.01, 0.89], [2.76, 0.76], [2.76, 0.41]], 2.19);
    for (const z of [-1.119, 1.119]) {
      const count = truck ? 1 : 3;
      const width = (1.56 - start) / count;
      for (let k = 0; k < count; k++) {
        block(upper, glass, start + width * (k + 0.56), height - 0.321, z, width - 0.156, 0.38, 0.074, 0.022);
        block(upper, cap, start + width * (k + 0.56), 0.69, z, width - 0.12, 0.374, 0.08, 0.02);
      }
    }
    block(upper, glass, 1.775, (height + 0.909) / 2, 0, 0.084, 0.55, 1.89, 0.018, 0.65);
    for (let k = 0; k < 10; k++) block(upper, trim, 2.8, 0.611, -0.6 + k * 0.134, 0.078, 0.21, 0.073);
  } else {
    profile(upper, coat, [[-2.66, 0.41], [-2.55, 1.45], [1.47, 1.45], [2.73, 0.41]], 2.27);
    for (const z of [-1.168, 1.168]) {
      for (let k = 0; k < 6; k++) {
        block(upper, cap, -2.11 + k * 0.584, 0.89, z, 0.526, 0.784, 0.068, 0.017);
        block(upper, glass, -2.11 + k * 0.584, 1.14, z * 1.04, 0.344, 0.142, 0.055, 0.02);
      }
    }
    for (const x of [-1.75, 0.84]) disc(upper, cap, x, 1.533, 0, 0.46, 0.126, "y", 12);
    if (vehicle.shape === "recovery") block(upper, trim, -0.44, 1.74, 0, 3.981, 0.162, 0.309, 0.042, 0.078);
    if (variant === "m2") disc(upper, trim, 0.113, 1.61, 0, 0.676, 0.296, "y", 10);
  }

  // ── Repères de lecture, ajoutés sans alourdir la silhouette ──────────────
  // Un liseré clair sur le haut des deux flancs (plaque d'arête), un bandeau
  // de nez sombre et deux cerclages de roue : ce sont des accents de dessin,
  // pas des pièces. Ils restent discrets et ne prétendent rien de technique.
  for (const sign of [-1, 1]) {
    block(body, edge, 0.1, 0.345, 1.255 * sign, 5.52, 0.012, 0.016);
  }
  block(body, logo, 2.955, 0.2, 0, 0.03, 0.19, 1.56, 0.01, -0.2);
  if (turret) {
    for (const sign of [-1, 1]) block(upper, edge, -0.19, 0.6, 1.1 * sign, 1.9, 0.01, 0.014);
  }
  if (wheeled) {
    for (const sign of [-1, 1]) {
      const g = sign === 1 ? near : rear;
      const z = sign * 1.08;
      const axles = truck ? [-2.14, -0.99, 2.03] : [-1.86, 1.86];
      for (const x of axles) {
        disc(g, edge, x, -0.58, z + sign * 0.245, 0.323, 0.012);
      }
    }
  }

  for (const [group, batches] of bins) {
    for (const [mat, shapes] of batches) {
      const geometry = mergeGeometries(shapes);
      for (const shape of shapes) shape.dispose();
      const family = group === upper ? 0 : group === body ? 1 : 2;
      group.add(new T.Mesh(geometry, mat === coat ? panelColors[family] : mat));
    }
  }
  bins.clear();

  return {
    root,
    groups: [upper, body, near],
    /** Déplace les groupes : la vue éclatée reste une illustration. */
    pose(progress: number) {
      upper.position.set(-0.28 * progress, 1.27 * progress, 0);
      body.position.set(0, 0.035 * progress, 0);
      near.position.set(-0.24 * progress, -0.77 * progress, 0.83 * progress);
      rear.position.set(0.24 * progress, -0.54 * progress, -0.88 * progress);
    },
    /**
     * Applique la finition sans recréer de couleur : on recopie des valeurs
     * déjà calculées, ce qui garde la boucle de rendu économe.
     */
    finish(index: number, selected = -1) {
      const paint = index >= 0 && index < finishes.length ? index : 0;
      if (state.paint === paint && state.selected === selected) return;
      if (state.paint !== paint) {
        state.paint = paint;
        state.coat.setHex(finishes[paint]);
        capBase.setHex(palette.cap);
      }
      state.selected = selected;
      coat.color.copy(state.coat);
      panelColors.forEach((material, i) => {
        material.color.copy(state.coat);
        if (selected === i) material.emissive.setHex(0x08547c);
        else material.emissive.setHex(0x000000);
      });
      cap.color.copy(capBase);
    },
    dispose() {
      root.traverse((obj) => {
        if (obj instanceof T.Mesh) obj.geometry.dispose();
      });
      materials.forEach((m) => m.dispose());
    },
  };
}
