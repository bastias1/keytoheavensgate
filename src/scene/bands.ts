import * as THREE from "three";
import { tune } from "./tune";

// Each band's outer face carries Whispers too, carved into the white and filled with near-black ink; its own phrase is one of the lines.
export const PHRASES = [
  "the wheels were full of eyes round about",
  "a wheel within a wheel",
  "whither the spirit was to go they went",
  "nothing passes the gate unseen",
  "key to heavens gate",
];

// A Whisper is lines in Gate Script that morph into one another, one band out of step with the next.
const WHISPERS = [
  ["i saw visions of god", "a whirlwind out of the north", "a fire infolding itself", "amber in the midst of fire"],
  ["their rings were dreadful", "high above the earth", "the likeness of a throne", "as the colour of beryl"],
  ["each went straight forward", "they turned not as they went", "the noise of great waters", "a voice of speech above"],
  ["four faces and four wings", "the spirit of life was in them", "lightning went forth", "as a flash of fire"],
  ["the heavens were opened", "the gate looks both ways", "keep what is behind it", "the eye never closes"],
];
const HOLD = 3.2; // seconds a line holds before it morphs
const STAGGER = 0.05; // seconds between one symbol starting to morph and the next
const FLICKER = 0.45; // seconds each symbol flickers before it settles
const ALPHABET = "abcdefghijklmnopqrstuvwxyz";

/** Line `from` turning into `to`, `t` seconds in: each symbol flickers through random ones, left to right, then settles. */
function morph(from: string, to: string, t: number, salt: number) {
  let out = "";
  for (let i = 0; i < to.length; i++) {
    const start = i * STAGGER;
    if (t < start) out += from[i];
    else if (t >= start + FLICKER || to[i] === " ") out += to[i];
    else {
      const r = Math.abs(Math.sin((i + 1) * 12.9898 + Math.floor(t * 16) * 78.233 + salt) * 43758.5453) % 1;
      out += ALPHABET[Math.floor(r * 26)];
    }
  }
  return out;
}

/** radius, width, spin (rad/s; the sign is the direction), tilt of the band's axis */
const BANDS: [number, number, number, [number, number, number]][] = [
  [3.25, 0.42, 0.22, [1.25, 0.2, 0.1]],
  [3.7, 0.5, -0.16, [0.35, 0.1, 1.1]],
  [4.15, 0.38, 0.12, [1.7, 0.9, 0.0]],
  [4.6, 0.56, -0.09, [0.9, -0.7, 0.4]],
  [5.05, 0.46, 0.07, [1.45, 0.0, -0.8]],
];
const THICK = 0.09;

/** The Whisper's texture: the current line repeated round the band, redrawn only when it changes. */
function whisper(lines: string[], radius: number, width: number, salt: number, H: number, maxW: number, mirror: boolean) {
  const L = Math.max(...lines.map((l) => l.length));
  const pool = lines.map((l) => l.padEnd(L)); // equal lengths, so every symbol has a partner to morph into
  const W = Math.min(maxW, Math.round((H * (2 * Math.PI * radius)) / width));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.font = `${H * 0.5}px "Gate Script"`;
  ctx.textBaseline = "middle";
  const step = ctx.measureText(`${pool[0]} - `).width;
  const copies = Math.max(1, Math.round(W / step));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  if (mirror) map.repeat.x = -1; // seen from inside, the cylinder's texture would read mirrored
  map.anisotropy = 8;
  let shown = "";
  const draw = (text: string) => {
    if (text === shown) return;
    shown = text;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.scale(W / (copies * step), 1);
    ctx.fillStyle = "#17191c";
    for (let i = 0; i < copies; i++) ctx.fillText(`${text} - `, i * step, H / 2 + H * 0.06);
    map.needsUpdate = true;
  };
  draw(pool[0]);
  return {
    map,
    /** `clock` is Whisper seconds since the start. */
    update(clock: number) {
      const cycle = HOLD + L * STAGGER + FLICKER;
      const n = Math.floor(clock / cycle), t = clock - n * cycle;
      const from = pool[n % pool.length], to = pool[(n + 1) % pool.length];
      draw(t < HOLD ? from : morph(from, to, t - HOLD, salt));
    },
  };
}

function band(text: string, radius: number, width: number, lines: string[], salt: number) {
  const inner = whisper(lines, radius, width, salt, 96, 4096, true);
  const outer = whisper([text, ...lines.slice().reverse()], radius, width, salt + 3, 160, 8192, false);
  const face = new THREE.MeshStandardMaterial({ map: outer.map, bumpMap: outer.map, bumpScale: 3, roughness: 0.5 });
  const plain = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.55, side: THREE.DoubleSide });
  const g = new THREE.Group();
  const seg = 256;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, seg, 1, true), face));
  const inside = new THREE.CylinderGeometry(radius - THICK, radius - THICK, width, seg, 1, true);
  const whispers = new THREE.MeshStandardMaterial({ map: inner.map, roughness: 0.55, side: THREE.BackSide });
  g.add(new THREE.Mesh(inside, whispers));
  for (const y of [-width / 2, width / 2]) {
    const rim = new THREE.Mesh(new THREE.RingGeometry(radius - THICK, radius, seg), plain);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = y;
    g.add(rim);
  }
  return { group: g, whispers: [inner, outer] };
}

export function createBands() {
  const group = new THREE.Group();
  // Each clock runs at its own slider speed, so moving a slider never makes a band jump.
  let spinT = 0, driftT = 0, whisperT = 0;
  const spinners = BANDS.map(([radius, width, speed, tilt], i) => {
    const pivot = new THREE.Group(); // holds the tilt and drifts it
    pivot.rotation.set(...tilt);
    const { group: ring, whispers: w } = band(PHRASES[i], radius, width, WHISPERS[i], i * 7.1);
    pivot.add(ring);
    group.add(pivot);
    return { pivot, ring, w, speed, tilt };
  });
  return {
    group,
    /** `dt` is zero under reduced motion, which freezes the bands and the Whispers. */
    update(dt: number) {
      spinT += dt * tune.spin;
      driftT += dt * tune.drift;
      whisperT += dt * tune.whisper;
      spinners.forEach(({ pivot, ring, w, speed, tilt }, i) => {
        pivot.visible = i < Math.round(tune.bands);
        if (!pivot.visible) return;
        ring.rotation.y = spinT * speed;
        pivot.rotation.x = tilt[0] + Math.sin(driftT * 0.05 + tilt[1]) * 0.35;
        pivot.rotation.z = tilt[2] + driftT * speed * 0.15;
        w[0].update(whisperT + i * 1.7);
        w[1].update(whisperT + i * 1.7 + 2.3);
      });
    },
  };
}
