import * as T from "three";
import type { Vehicle } from "@shared/vehicle-display";
import { buildVehicle } from "./vehicleMesh";

/**
 * Éclairage du studio : une clé chaude, un contre-jour froid, un débouchage
 * large et un apport par le bas. Les trois premières étaient déjà là ; les
 * deux autres ne coûtent qu'une lumière de plus chacune et détaillent les
 * flancs sans texture ni post-traitement.
 */
const LIGHTING = {
  sky: 0xe3f4ff,
  ground: 0x526585,
  hemi: 1.5,
  key: { color: 0xfff0d8, power: 2.9, at: [-3, 6, 5] as [number, number, number] },
  rim: { color: 0x7ddfff, power: 3.6, at: [-3, 1.8, -5] as [number, number, number] },
  fill: { color: 0xd3ebff, power: 1.5, at: [5, 1, 2] as [number, number, number] },
  bounce: { color: 0x9fd6ff, power: 0.55, at: [0.5, -2.5, 3.5] as [number, number, number] },
  top: { color: 0xffffff, power: 0.5, at: [0.5, 6, -0.5] as [number, number, number] },
} as const;

export function createLighting(scene: T.Scene) {
  const lights: T.Light[] = [];
  const hemi = new T.HemisphereLight(LIGHTING.sky, LIGHTING.ground, LIGHTING.hemi);
  scene.add(hemi);
  lights.push(hemi);
  for (const spec of [LIGHTING.key, LIGHTING.rim, LIGHTING.fill, LIGHTING.bounce, LIGHTING.top]) {
    const light = new T.DirectionalLight(spec.color, spec.power);
    light.position.set(...spec.at);
    scene.add(light);
    lights.push(light);
  }
  return {
    dispose() {
      for (const light of lights) light.dispose();
      scene.remove(hemi);
    },
  };
}

/**
 * Dégradé de sol : un seul quad, un fragment shader sans dépendance, aucune
 * texture à télécharger. `phase` anime le halo pendant la vue éclatée.
 */
export function createGround() {
  const geometry = new T.PlaneGeometry(14, 10);
  const material = new T.ShaderMaterial({
    uniforms: { phase: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 st; void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st; uniform float phase;
      void main(){
        vec2 p=(st-.5)*vec2(2.,2.6);
        float d=length(p);
        float wave=.5+.5*cos(32.*d-5.*phase);
        float halo=(1.-smoothstep(.4,.97,d))*smoothstep(.35,.75,d)*pow(wave,10.);
        float shade=1.-smoothstep(.16,.67,length(p*vec2(1.,1.5)));
        gl_FragColor=vec4(mix(vec3(.009,.025,.056),vec3(.2,.75,1.),halo),shade*.89+halo*.31);
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  return {
    mesh,
    material,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

export type StudioModel = ReturnType<typeof buildVehicle>;

export function createModel(vehicle: Vehicle): StudioModel {
  return buildVehicle(vehicle);
}
