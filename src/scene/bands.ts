import * as THREE from "three";
import { tune } from "./tune";
import { LENS_GLSL, lens } from "./warp";

// Each band's outer face carries Whispers too, carved into the white and filled with near-black ink; its own phrase is one of the lines.
export const PHRASES = [
  "the wheels were full of eyes round about",
  "a wheel within a wheel",
  "whither the spirit was to go they went",
  "nothing passes the gate unseen",
  "key to heavens gate",
];

// A Whisper is lines in Gate Script that change into one another, symbol by symbol, one band out of step with the next.
const WHISPERS = [
  ["i saw visions of god", "a whirlwind out of the north", "a fire infolding itself", "amber in the midst of fire"],
  ["their rings were dreadful", "high above the earth", "the likeness of a throne", "as the colour of beryl"],
  ["each went straight forward", "they turned not as they went", "the noise of great waters", "a voice of speech above"],
  ["four faces and four wings", "the spirit of life was in them", "lightning went forth", "as a flash of fire"],
  ["the heavens were opened", "the gate looks both ways", "keep what is behind it", "the eye never closes"],
];
// The Lost Page's lines, the same shape: a phrase per band and its Whispers.
const LOST_PHRASES = [
  "404 not found",
  "???",
  "this path was never carved",
  "the gate does not know this address",
  "what were you looking for",
];
const LOST_WHISPERS = [
  ["404", "not found", "nothing here", "the page is gone"],
  ["???", "where", "lost?", "? ? ?"],
  ["no wheel turns here", "the eye found nothing", "an empty room in the sky", "a door that opens on cloud"],
  ["you took a wrong turn", "the road ends in cloud", "turn back", "the way is behind you"],
  ["what did you seek", "it was never here", "or it was moved", "404 404 404"],
];
const HOLD = 3.2; // seconds a line holds before it changes
const SWEEP = 0.07; // seconds between one symbol changing and the next, so the change runs from the start of the line to its end

/** Line `from` turning into `to`, `t` seconds in: the symbols change one after another, left to right. */
function morph(from: string, to: string, t: number) {
  const n = Math.min(to.length, Math.floor(t / SWEEP));
  return to.slice(0, n) + from.slice(n);
}

/** radius, width, spin (rad/s; the sign is the direction), tilt of the band's axis */
const BANDS: [number, number, number, [number, number, number]][] = [
  [3.25, 0.42, 0.22, [1.25, 0.2, 0.1]],
  [3.7, 0.5, -0.16, [0.35, 0.1, 1.1]],
  [4.15, 0.38, 0.12, [1.7, 0.9, 0.0]],
  [4.6, 0.56, -0.09, [0.9, -0.7, 0.4]],
  [5.05, 0.46, 0.07, [1.45, 0.0, -0.8]],
];
// The inner group, close to the eye: smaller wheels within the wheels, built at `INNER_SIZE` and `INNER_WIDTH` of the
// outer bands' sizes (so the symbols keep their shape), each tilted and turning its own way.
const INNER_SIZE = 0.5, INNER_WIDTH = 0.8;
const INNER = ([
  [3.25, 0.42, -0.3, [0.6, 1.4, -0.5]],
  [3.7, 0.5, 0.24, [1.5, -0.4, 0.7]],
  [4.15, 0.38, -0.18, [0.2, 2.2, 1.6]],
] as typeof BANDS).map(([r, w, s, t]): (typeof BANDS)[number] => [r * INNER_SIZE, w * INNER_WIDTH, s, t]);
const THICK = 0.09;

/** A texture of `canvas` wrapped round the band. */
function wrap(canvas: HTMLCanvasElement, mirror: boolean) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  if (mirror) map.repeat.x = -1; // seen from inside, the cylinder's texture would read mirrored
  map.anisotropy = 8;
  return map;
}

/**
 * The Whisper's textures: the current line repeated round the band (`map`), redrawn only when it changes, and the
 * glow of the symbols just changed (`glow`, half size since it is soft): each flares as the change reaches it and
 * cools over the next `tune.glowTrail` symbols.
 */
function whisper(lines: string[], radius: number, width: number, H: number, maxW: number, mirror: boolean) {
  const L = Math.max(...lines.map((l) => l.length));
  const pool = lines.map((l) => l.padEnd(L)); // equal lengths, so every symbol has a partner to morph into
  const W = Math.min(maxW, Math.round((H * (2 * Math.PI * radius)) / width));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = W / 2;
  glowCanvas.height = H / 2;
  const gctx = glowCanvas.getContext("2d")!;
  for (const c of [ctx, gctx]) {
    c.font = `${H * 0.5}px "Gate Script"`;
    c.textBaseline = "middle";
  }
  const step = ctx.measureText(`${pool[0]} - `).width;
  const copies = Math.max(1, Math.round(W / step));
  const map = wrap(canvas, mirror);
  const glow = wrap(glowCanvas, mirror);
  const y = H / 2 + H * 0.06;
  let shown = "", lit = "";
  const draw = (text: string) => {
    if (text === shown) return;
    shown = text;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.scale(W / (copies * step), 1);
    ctx.fillStyle = "#17191c";
    for (let i = 0; i < copies; i++) ctx.fillText(`${text} - `, i * step, y);
    map.needsUpdate = true;
  };
  /** Lights the symbols of `text` up to `n`, brightest at `n`; `n` < 0 lights none. */
  const drawGlow = (text: string, n: number) => {
    const trail = Math.round(tune.glowTrail);
    const on = n >= 0 && n < L + trail;
    const key = on ? `${text}|${n}|${trail}|${tune.glowColor}` : "";
    if (key === lit) return;
    lit = key;
    gctx.setTransform(1, 0, 0, 1, 0, 0);
    gctx.globalAlpha = 1;
    gctx.fillStyle = "#000";
    gctx.fillRect(0, 0, W / 2, H / 2);
    if (on) {
      gctx.scale(W / 2 / (copies * step), 0.5);
      gctx.fillStyle = gctx.shadowColor = tune.glowColor;
      gctx.shadowBlur = H * 0.12;
      for (let i = Math.max(0, n - trail + 1); i <= Math.min(n, L - 1); i++) {
        if (text[i] === " ") continue;
        gctx.globalAlpha = 1 - (n - i) / trail;
        const x = ctx.measureText(text.slice(0, i)).width;
        for (let c = 0; c < copies; c++) gctx.fillText(text[i], c * step + x, y);
      }
    }
    glow.needsUpdate = true;
  };
  draw(pool[0]);
  return {
    map,
    glow,
    /** `clock` is Whisper seconds since the start; `moving` is false while it is frozen (reduced motion), which hides the glow. */
    update(clock: number, moving: boolean) {
      const cycle = HOLD + L * SWEEP;
      const k = Math.floor(clock / cycle), t = clock - k * cycle;
      const from = pool[k % pool.length], to = pool[(k + 1) % pool.length];
      const text = t < HOLD ? from : morph(from, to, t - HOLD);
      draw(text);
      // Seconds since the last change began: the glow trails it into the next hold. The first hold has no change behind it.
      const since = t >= HOLD ? t - HOLD : k > 0 ? t + L * SWEEP : -1;
      // `morph` has changed the symbols before `since / SWEEP`, so the newest changed one is just before it.
      drawGlow(text, tune.glowOn && moving && since >= 0 ? Math.floor(since / SWEEP) - 1 : -1);
    },
  };
}

/** Bends a band's vertices in the lens, by how far behind the eye they lie (nothing in front of z 0.6 moves). */
function bend<T extends THREE.Material>(m: T) {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lens);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
${LENS_GLSL}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
  float wz = (modelMatrix * vec4(transformed, 1.0)).z;
  vec2 np = gl_Position.xy / gl_Position.w * 0.5;
  np.x *= uLensAspect;
  vec2 push = lensPush(np) * (1.0 - smoothstep(-0.6, 0.6, wz));
  gl_Position.xy += vec2(push.x / uLensAspect, push.y) * 2.0 * gl_Position.w;`,
      );
  };
  return m;
}

function band(text: string, radius: number, width: number, lines: string[]) {
  const inner = whisper(lines, radius, width, 64, 2048, true);
  const outer = whisper([text, ...lines.slice().reverse()], radius, width, 112, 4096, false);
  const lit = { emissive: 0xffffff, emissiveIntensity: 0 }; // the Whisper glow, its strength set each frame
  const face = bend(new THREE.MeshStandardMaterial({ map: outer.map, bumpMap: outer.map, bumpScale: 3, roughness: 0.5, emissiveMap: outer.glow, ...lit }));
  const plain = bend(new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.55, side: THREE.DoubleSide }));
  const g = new THREE.Group();
  const seg = 256;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, seg, 1, true), face));
  const inside = new THREE.CylinderGeometry(radius - THICK, radius - THICK, width, seg, 1, true);
  const whispers = bend(new THREE.MeshStandardMaterial({ map: inner.map, roughness: 0.55, side: THREE.BackSide, emissiveMap: inner.glow, ...lit }));
  g.add(new THREE.Mesh(inside, whispers));
  for (const y of [-width / 2, width / 2]) {
    const rim = new THREE.Mesh(new THREE.RingGeometry(radius - THICK, radius, seg), plain);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = y;
    g.add(rim);
  }
  return { group: g, whispers: [inner, outer], glowing: [face, whispers] };
}

/** `lost`: carry the Lost Page's lines instead of the Front Page's. */
export function createBands(lost: boolean) {
  const [phrases, whispers] = lost ? [LOST_PHRASES, LOST_WHISPERS] : [PHRASES, WHISPERS];
  const group = new THREE.Group();
  // Each clock runs at its own slider speed, so moving a slider never makes a band jump.
  let spinT = 0, driftT = 0, whisperT = 0;
  const make = (inner: boolean) => ([radius, width, speed, tilt]: (typeof BANDS)[number], nth: number) => {
    const pivot = new THREE.Group(); // holds the tilt and drifts it
    pivot.rotation.set(...tilt);
    const text = inner ? (nth + 3) % phrases.length : nth; // the inner bands carry other lines than the outer ones beside them
    const { group: ring, whispers: w, glowing } = band(phrases[text], radius, width, whispers[text]);
    pivot.add(ring);
    group.add(pivot);
    return { pivot, ring, w, glowing, speed, tilt, inner, nth };
  };
  const spinners = [...BANDS.map(make(false)), ...INNER.map(make(true))];
  return {
    group,
    /** `dt` is zero under reduced motion, which freezes the bands and the Whispers. */
    update(dt: number) {
      spinT += dt * tune.spin;
      driftT += dt * tune.drift;
      whisperT += dt * tune.whisper;
      spinners.forEach(({ pivot, ring, w, glowing, speed, tilt, inner, nth }, i) => {
        pivot.visible = inner ? tune.innerOn && nth < Math.round(tune.innerBands) : nth < Math.round(tune.bands);
        if (!pivot.visible) return;
        const size = inner ? tune.innerSize / INNER_SIZE : tune.bandSize;
        ring.scale.set(size, inner ? tune.innerWidth / INNER_WIDTH : tune.bandWidth, size);
        ring.rotation.y = spinT * speed;
        for (const m of glowing) m.emissiveIntensity = tune.glowOn ? tune.glow : 0;
        pivot.rotation.x = tilt[0] + Math.sin(driftT * 0.05 + tilt[1]) * 0.35;
        pivot.rotation.z = tilt[2] + driftT * speed * 0.15;
        w[0].update(whisperT + i * 1.7, dt > 0);
        w[1].update(whisperT + i * 1.7 + 2.3, dt > 0);
      });
    },
  };
}
