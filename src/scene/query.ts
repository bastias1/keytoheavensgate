import * as THREE from "three";
import { FontLoader, type Font } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { SWEEP, lineAt } from "./lines";
import { tune } from "./tune";
import { bellEase, easeInOut, easeOut, flareD, span, way, wayNow } from "./way";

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

type Letter = {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  read: THREE.BufferGeometry;
  gate: THREE.BufferGeometry;
  i: number;
  baseX: number;
};

/**
 * The Lost Page's Query: `tune.queryText` as solid letters, extruded with bevelled edges, glossy.
 * `dev`: enables the glint shader hook and prototype ways (`glintOn` is false in the chosen settings).
 */
export function createQuery(dev = false) {
  const isDev = process.env.NODE_ENV !== "production" && dev;
  const group = new THREE.Group(); // turns toward the cursor, set by the scene
  const word = new THREE.Group(); // the letters, centred in `group`
  group.add(word);
  const glint = { uGlint: { value: -REACH }, uGlintColor: { value: new THREE.Color() } };
  let fonts: Font[] | null = null;
  const loader = new FontLoader();
  Promise.all(["/fonts/query-font.json", "/fonts/query-gate.json"].map((f) => loader.loadAsync(f))).then((f) => (fonts = f));
  let letters: Letter[] = [];
  let built = "", clock = 0;
  const glowTone = new THREE.Color();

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
        const baseMat = new THREE.MeshPhysicalMaterial({
          color: tune.queryColor,
          metalness: tune.queryMetal,
          roughness: tune.queryRough,
          clearcoat: tune.queryCoat,
          emissive: tune.glowColor,
        });
        const mesh = new THREE.Mesh(g, isDev ? glinting(baseMat, glint) : baseMat);
        if (isDev) mesh.castShadow = mesh.receiveShadow = true;
        mesh.position.x = x;
        word.add(mesh);
        letters.push({ mesh, read, gate: g, i, baseX: x });
      }
      x += advance;
    });
    if (!box.isEmpty()) word.position.copy(box.getCenter(new THREE.Vector3()).negate());
  };

  return {
    group,
    /**
     * `dt` is zero and `still` true under reduced motion: the word then stays readable and nothing glints.
     * Rocks slowly, as if puzzled. Rebuilt only when a slider moves in dev.
     */
    update(dt: number, time: number, still: boolean) {
      if (!isDev) {
        if (fonts && !built) {
          built = tune.queryText;
          build(fonts, tune.queryText);
        }
        group.rotation.z = Math.sin(time * 0.7) * 0.12;
        clock += dt * tune.whisper;
        const L = tune.queryText.length;
        const { readable, since } = still || !L ? { readable: [0, L], since: -1 } : lineAt([tune.queryText], clock, true);
        const n = since >= 0 ? Math.floor(since / SWEEP) - 1 : -1;
        const trail = Math.round(tune.glowTrail);
        for (const { mesh, read, gate, i } of letters) {
          mesh.geometry = i >= readable[0] && i < readable[1] ? read : gate;
          mesh.material.emissiveIntensity = tune.glowOn && i <= n && n - i < trail ? tune.glow * (1 - (n - i) / trail) : 0;
        }
        return;
      }

      // Dev (`?tune` / `?menu`) path: glint shader, live geometry rebuilds, and prototype ways.
      const p = still ? 0 : wayNow();
      const k = way.kind;
      const s = tune.wayStrength;
      const level =
        p === 0 ? 1
        : k === "E" ? 1 - easeOut(p, 0, 0.28)
        : k === "F" ? 1 - bellEase(p, 0, 0.48, 3.5)
        : k === "G" ? 1 - easeOut(p, 0, 0.3)
        : k === "B" ? 1 - easeOut(p, 0.45, 0.75)
        : 1;
      group.rotation.z = Math.sin(time * 0.7) * 0.12 * level;

      if (k === "K" && p > 0) {
        glint.uGlint.value = THREE.MathUtils.lerp(-REACH * 0.6, REACH * 0.2, easeOut(p, 0.02, 0.26));
        glint.uGlintColor.value.set(tune.glowColor).multiplyScalar(4 * s * span(p, 0, 0.04));
      } else {
        const t = time % Math.max(tune.glintEvery, CROSS);
        glint.uGlint.value = t < CROSS ? -REACH + (2 * REACH * t) / CROSS : -REACH;
        glint.uGlintColor.value.set(tune.glowColor).multiplyScalar(tune.glintOn ? tune.glint : 0);
      }

      const key = [tune.queryText, tune.querySize, tune.queryDepth, tune.queryBevel].join();
      if (fonts && key !== built) {
        built = key;
        build(fonts, tune.queryText);
      }

      const sy = k === "B" && p > 0 ? Math.max(0.03, 1 - 0.97 * easeOut(p, 0.62, 0.85)) : 1;
      word.scale.set(1, sy, 1);

      const partAG = (k === "A" || k === "G") && p > 0 ? easeInOut(p, 0.55, 0.88) : 0;
      const litD = k === "D" && p > 0 ? flareD(p) : 0;
      const detentF = k === "F" && p > 0 ? Math.sin(Math.PI * span(p, 0.48, 0.64)) : 0;
      const partF = k === "F" && p > 0 ? easeInOut(p, 0.64, 0.98) : 0;
      const streakI = k === "I" && p > 0 ? easeOut(p, 0, 0.5) : 0;

      clock += dt * tune.whisper;
      const L = tune.queryText.length;
      const { readable, since } = still || !L ? { readable: [0, L], since: -1 } : lineAt([tune.queryText], clock, true);
      const n = since >= 0 ? Math.floor(since / SWEEP) - 1 : -1;
      const trail = Math.round(tune.glowTrail);
      const center = -word.position.x;
      const spaceIdx = tune.queryText.indexOf(" ");
      const splitAtSpace = spaceIdx > 0 && spaceIdx < L - 1 && spaceIdx >= L * 0.25 && spaceIdx <= L * 0.75;

      for (const { mesh, read, gate, i, baseX } of letters) {
        mesh.geometry = i >= readable[0] && i < readable[1] ? read : gate;
        const dir = baseX >= center ? 1 : -1;
        const dirF = splitAtSpace ? (i > spaceIdx ? 1 : -1) : dir;
        mesh.position.x = baseX + dir * partAG * 3.8 * s + dirF * partF * 4.4 * s;
        const m = mesh.material;
        m.color.set(tune.queryColor);
        if (litD > 0) m.color.lerp(glowTone.set(tune.glowColor), litD);
        m.metalness = tune.queryMetal;
        m.roughness = tune.queryRough;
        m.clearcoat = tune.queryCoat;
        m.emissive.set(tune.glowColor);
        let emissive = tune.glowOn && i <= n && n - i < trail ? tune.glow * (1 - (n - i) / trail) : 0;
        if (partAG > 0) emissive = Math.max(emissive, tune.glow * 1.4 * s * partAG);
        if (litD > 0) emissive = Math.max(emissive, tune.glow * 1.5 * litD);
        if (detentF > 0) emissive = Math.max(emissive, tune.glow * (1 + 2.2 * s) * detentF);
        if (streakI > 0) emissive = Math.max(emissive, 8 * s * streakI);
        m.emissiveIntensity = emissive;
      }
    },
  };
}
