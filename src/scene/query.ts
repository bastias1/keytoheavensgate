import * as THREE from "three";
import { FontLoader, type Font } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { SWEEP, lineAt } from "./lines";
import { tune } from "./tune";

const CROSS = 0.9; // seconds a glint takes to cross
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

type Letter = { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>; read: THREE.BufferGeometry; gate: THREE.BufferGeometry; i: number };

/**
 * The Lost Page's Query: `tune.queryText` as solid letters, extruded with bevelled edges, glossy, a glint sweeping
 * across now and then. Like a Whisper, the word comes in as Gate Script, turns readable letter by letter, holds, turns
 * back to Gate Script and so on (`lineAt`), the letters glowing as they change. The fonts are the title's
 * (Instrument Sans) and Gate Script, built in the brand folder by `scripts/build-query-font.mjs`. Shows once they have loaded.
 */
export function createQuery() {
  const group = new THREE.Group(); // turns toward the cursor, set by the scene
  const word = new THREE.Group(); // the letters, centred in `group`
  group.add(word);
  const glint = { uGlint: { value: -REACH }, uGlintColor: { value: new THREE.Color() } };
  let fonts: Font[] | null = null;
  const loader = new FontLoader();
  Promise.all(["/fonts/query-font.json", "/fonts/query-gate.json"].map((f) => loader.loadAsync(f))).then((f) => (fonts = f));
  let letters: Letter[] = [];
  let built = "", clock = 0;

  /** Lays `text` out in the readable font, each letter also shaped in Gate Script, centred where the readable one stands. */
  const build = ([sans, gate]: Font[], text: string) => {
    for (const l of letters) {
      l.read.dispose();
      l.gate.dispose();
      l.mesh.material.dispose();
      word.remove(l.mesh);
    }
    letters = [];
    const shape = (font: Font, ch: string) =>
      new TextGeometry(ch, {
        font,
        size: tune.querySize,
        depth: tune.queryDepth,
        curveSegments: 12,
        bevelEnabled: tune.queryBevel > 0,
        bevelThickness: tune.queryBevel,
        bevelSize: tune.queryBevel * 0.8,
        bevelSegments: 4,
      });
    const glyphs = sans.data.glyphs;
    const scale = tune.querySize / sans.data.resolution;
    const box = new THREE.Box3();
    let x = 0;
    [...text].forEach((ch, i) => {
      const advance = (glyphs[ch] ?? glyphs["?"]).ha * scale;
      if (ch.trim()) {
        const read = shape(sans, ch), g = shape(gate, ch);
        g.computeBoundingBox();
        g.translate(advance / 2 - (g.boundingBox!.min.x + g.boundingBox!.max.x) / 2, 0, 0);
        read.computeBoundingBox();
        box.union(read.boundingBox!.clone().translate(new THREE.Vector3(x, 0, 0)));
        const mesh = new THREE.Mesh(g, glinting(new THREE.MeshPhysicalMaterial(), glint));
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.position.x = x;
        word.add(mesh);
        letters.push({ mesh, read, gate: g, i });
      }
      x += advance;
    });
    if (!box.isEmpty()) word.position.copy(box.getCenter(new THREE.Vector3()).negate());
  };

  return {
    group,
    /**
     * `dt` is zero and `still` true under reduced motion: the word then stays readable and nothing glints.
     * Rocks slowly, as if puzzled. Rebuilt only when a slider moves.
     */
    update(dt: number, time: number, still: boolean) {
      group.rotation.z = Math.sin(time * 0.7) * 0.12;
      const t = time % Math.max(tune.glintEvery, CROSS); // seconds into this glint's period; it crosses at the start
      glint.uGlint.value = t < CROSS ? -REACH + (2 * REACH * t) / CROSS : -REACH;
      glint.uGlintColor.value.set(tune.glowColor).multiplyScalar(tune.glintOn ? tune.glint : 0);
      const key = [tune.queryText, tune.querySize, tune.queryDepth, tune.queryBevel].join();
      if (fonts && key !== built) {
        built = key;
        build(fonts, tune.queryText);
      }
      clock += dt * tune.whisper;      const L = tune.queryText.length;
      const { readable, since } = still || !L ? { readable: [0, L], since: -1 } : lineAt([tune.queryText], clock, true);
      const n = since >= 0 ? Math.floor(since / SWEEP) - 1 : -1; // the newest changed letter (see bands.ts)
      const trail = Math.round(tune.glowTrail);
      for (const { mesh, read, gate, i } of letters) {
        mesh.geometry = i >= readable[0] && i < readable[1] ? read : gate;
        const m = mesh.material;
        m.color.set(tune.queryColor);
        m.metalness = tune.queryMetal;
        m.roughness = tune.queryRough;
        m.clearcoat = tune.queryCoat;
        m.emissive.set(tune.glowColor);
        m.emissiveIntensity = tune.glowOn && i <= n && n - i < trail ? tune.glow * (1 - (n - i) / trail) : 0;
      }
    },
  };
}
