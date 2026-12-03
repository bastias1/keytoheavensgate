import * as THREE from "three";
import { tune } from "./tune";

const V = (x: number, y: number) => new THREE.Vector3(x, y, 0);
const END = 2.8; // the "?"'s hook's open end, in radians round its centre

/**
 * The Query's strokes, about 1.7 tall and centred on 0, as curves and dots: "?" (a hook from its upper-left end, over
 * the top and down to the middle, then a stem and a dot) or "404" (straight-stroked fours round an oval nought).
 * `curve` widens the "?"'s hook.
 */
export function glyph(text: string, curve: number): { curves: THREE.Curve<THREE.Vector3>[]; dots: THREE.Vector3[] } {
  if (text === "404") {
    const four = (x: number) => [
      new THREE.LineCurve3(V(x + 0.2, 0.8), V(x - 0.4, -0.25)),
      new THREE.LineCurve3(V(x - 0.4, -0.25), V(x + 0.4, -0.25)),
      new THREE.LineCurve3(V(x + 0.2, 0.8), V(x + 0.2, -0.8)),
    ];
    const nought = Array.from({ length: 32 }, (_, i) => V(Math.cos((i / 32) * 2 * Math.PI) * 0.38, Math.sin((i / 32) * 2 * Math.PI) * 0.8));
    return { curves: [...four(-1.05), new THREE.CatmullRomCurve3(nought, true), ...four(1.05)], dots: [] };
  }
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = END - (i / 48) * (END + Math.PI / 2);
    points.push(V(Math.cos(a) * 0.4 * curve, 0.35 + Math.sin(a) * 0.4));
  }
  for (let y = -0.1; y >= -0.35; y -= 0.05) points.push(V(0, y));
  return { curves: [new THREE.CatmullRomCurve3(points, false, "centripetal")], dots: [V(0, -0.72)] };
}

const closed = (c: THREE.Curve<THREE.Vector3>) => c instanceof THREE.CatmullRomCurve3 && c.closed;

const SWEEP = 0.9; // seconds a glint takes to cross
const REACH = 4; // the glint runs from this far left of the centre to this far right, in world units

/** Adds the glint to `m`: a soft diagonal band of light, at world position `uGlint` along x + 0.6y, added on top of the lit colour. */
function glinting<T extends THREE.Material>(m: T, uniforms: { uGlint: { value: number }; uGlintColor: { value: THREE.Color } }) {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
varying vec3 vGlintPos;`)
      .replace("#include <project_vertex>", `#include <project_vertex>
  vGlintPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vGlintPos;
uniform float uGlint;
uniform vec3 uGlintColor;`)
      .replace(
        "#include <opaque_fragment>",
        `float d = (vGlintPos.x + 0.6 * vGlintPos.y - uGlint) * 3.0;
  outgoingLight += uGlintColor * exp(-d * d);
  #include <opaque_fragment>`,
      );
  };
  return m;
}

/** The Lost Page's Query: the strokes as tubes with rounded ends and round dots, glossy, a glint sweeping across now and then. */
export function createQuery() {
  const group = new THREE.Group(); // turns toward the cursor, set by the scene
  const strokes = new THREE.Group(); // in the strokes' own units, scaled to `tune.querySize`
  group.add(strokes);
  const glint = { uGlint: { value: -REACH }, uGlintColor: { value: new THREE.Color() } };
  const material = glinting(new THREE.MeshPhysicalMaterial({ color: 0xf4f4f2 }), glint);
  let built = "";
  return {
    group,
    /** Rocks slowly, as if puzzled, and glints; `time` stands still under reduced motion. Rebuilt only when a slider moves. */
    update(time: number) {
      group.rotation.z = Math.sin(time * 0.7) * 0.12;
      material.color.set(tune.queryColor);
      material.metalness = tune.queryMetal;
      material.roughness = tune.queryRough;
      material.clearcoat = tune.queryCoat;
      const t = time % Math.max(tune.glintEvery, SWEEP); // seconds into this glint's period; it crosses at the start
      glint.uGlint.value = t < SWEEP ? -REACH + (2 * REACH * t) / SWEEP : -REACH;
      glint.uGlintColor.value.set(tune.glowColor).multiplyScalar(tune.glintOn ? tune.glint : 0);
      strokes.scale.setScalar(tune.querySize);
      const key = [tune.queryText, tune.querySize, tune.queryThick, tune.queryCurve].join();
      if (key === built) return;
      built = key;
      for (const m of [...strokes.children] as THREE.Mesh[]) {
        m.geometry.dispose();
        strokes.remove(m);
      }
      const r = tune.queryThick / tune.querySize; // the thickness stays in world units whatever the size
      const add = (geometry: THREE.BufferGeometry, at?: THREE.Vector3) => {
        const m = new THREE.Mesh(geometry, material);
        m.castShadow = m.receiveShadow = true;
        if (at) m.position.copy(at);
        strokes.add(m);
      };
      const { curves, dots } = glyph(tune.queryText, tune.queryCurve);
      for (const c of curves) {
        add(new THREE.TubeGeometry(c, closed(c) ? 128 : 96, r, 24, closed(c)));
        if (!closed(c)) for (const end of [0, 1]) add(new THREE.SphereGeometry(r, 24, 16), c.getPoint(end));
      }
      for (const d of dots) add(new THREE.SphereGeometry(r * 1.3, 32, 24), d);
    },
  };
}
