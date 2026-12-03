import * as THREE from "three";
import { FontLoader, type Font } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { tune } from "./tune";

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

/**
 * The Lost Page's Query: `tune.queryText` in the title's font (Instrument Sans, `scripts/build-query-font.mjs`),
 * extruded with bevelled edges, glossy, a glint sweeping across now and then. Shows once its font has loaded.
 */
export function createQuery() {
  const group = new THREE.Group(); // turns toward the cursor, set by the scene
  const glint = { uGlint: { value: -REACH }, uGlintColor: { value: new THREE.Color() } };
  const material = glinting(new THREE.MeshPhysicalMaterial({ color: 0xf4f4f2 }), glint);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  let font: Font | null = null;
  new FontLoader().loadAsync("/fonts/query-font.json").then((f) => (font = f));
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
      const key = [tune.queryText, tune.querySize, tune.queryDepth, tune.queryBevel].join();
      if (!font || key === built) return;
      built = key;
      mesh.geometry.dispose();
      mesh.geometry = tune.queryText.trim()
        ? new TextGeometry(tune.queryText, {
            font,
            size: tune.querySize,
            depth: tune.queryDepth,
            curveSegments: 12,
            bevelEnabled: tune.queryBevel > 0,
            bevelThickness: tune.queryBevel,
            bevelSize: tune.queryBevel * 0.8,
            bevelSegments: 4,
          }).center()
        : new THREE.BufferGeometry();
    },
  };
}
