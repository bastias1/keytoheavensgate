import * as THREE from "three";
import { WORDS, echo } from "./echo";
import { type Line, SWEEP, echoing, lineAt } from "./lines";
import { quality } from "./quality";
import { tune } from "./tune";
import { flareD, ramp, way, wayNow } from "./way";

// Each band's outer face carries Whispers too, carved into the band and filled with ink; its own phrase is one of the lines.
const PHRASES = [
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
  map.anisotropy = quality.anisotropy;
  return map;
}

/**
 * The Whisper's textures: the current line repeated round the band (`map`), redrawn only when it changes, and the
 * glow of the symbols just changed (`glow`, half size since it is soft): each flares as the change reaches it and
 * cools over the next `tune.glowTrail` symbols. With `reveal` (the Lost Page) the lines turn readable in turn (`lineAt`).
 * While its Strip is pointed at, it takes up the Strip's word instead, readable (`echoing`); `room` is that word's length.
 */
function whisper(lines: string[], radius: number, width: number, H: number, maxW: number, mirror: boolean, reveal: boolean, room: number) {
  const L = Math.max(room, ...lines.map((l) => l.length));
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
  const gate = `${H * 0.5}px "Gate Script"`;
  // The page's own sans (next/font names the family), for the symbols turned readable.
  const read = `${H * 0.5}px ${getComputedStyle(document.documentElement).getPropertyValue("--font-instrument")}`;
  for (const c of [ctx, gctx]) {
    c.font = gate;
    c.textBaseline = "middle";
  }
  const step = ctx.measureText(`${pool[0]} - `).width;
  const copies = Math.max(1, Math.round(W / step));
  const map = wrap(canvas, mirror);
  const glow = wrap(glowCanvas, mirror);
  const y = H / 2 + H * 0.06;
  let shown = "", lit = "";
  /** Writes symbol `i` of `text` on `c`, in its Gate Script place in a copy starting at `x0`; a readable one is centred there. */
  const put = (c: CanvasRenderingContext2D, text: string, i: number, x0: number, readable: boolean) => {
    const x = x0 + ctx.measureText(text.slice(0, i)).width; // `ctx` is always back on Gate Script when measuring
    if (!readable) return c.fillText(text[i], x, y);
    const w = ctx.measureText(text[i]).width;
    c.font = read;
    c.textAlign = "center";
    c.fillText(text[i], x + w / 2, y);
    c.font = gate;
    c.textAlign = "start";
  };
  const draw = ({ text, readable }: Line) => {
    const key = `${text}|${readable.map(Number).join("")}|${tune.bandColor}|${tune.inkColor}`;
    if (key === shown) return;
    shown = key;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = tune.bandColor;
    ctx.fillRect(0, 0, W, H);
    ctx.scale(W / (copies * step), 1);
    ctx.fillStyle = tune.inkColor;
    for (let k = 0; k < copies; k++) {
      if (!readable.includes(true)) {
        ctx.fillText(`${text} - `, k * step, y);
        continue;
      }
      for (let i = 0; i < L; i++) put(ctx, text, i, k * step, readable[i]);
      ctx.fillText(" - ", k * step + ctx.measureText(text).width, y);
    }
    map.needsUpdate = true;
  };
  /** Lights the symbols of `text` up to `n`, brightest at `n`; `n` < 0 lights none. `flare` lights the whole band, 0 to 1. */
  const drawGlow = ({ text, readable }: Line, n: number, flare: number) => {
    const trail = Math.round(tune.glowTrail);
    const on = n >= 0 && n < L + trail;
    const f = Math.round(flare * 50) / 50; // in steps, so the flare redraws at most 50 times
    const key = on || f ? `${text}|${n}|${readable.map(Number).join("")}|${trail}|${tune.glowColor}|${f}` : "";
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
        for (let c = 0; c < copies; c++) put(gctx, text, i, c * step, readable[i]);
      }
    }
    if (f) {
      gctx.setTransform(1, 0, 0, 1, 0, 0);
      gctx.shadowBlur = 0;
      gctx.globalAlpha = f;
      gctx.fillStyle = tune.glowColor;
      gctx.fillRect(0, 0, W / 2, H / 2);
    }
    glow.needsUpdate = true;
  };
  const echoed = echoing(true);
  draw({ text: pool[0], readable: Array(L).fill(false) });
  return {
    map,
    glow,
    /**
     * `clock` is Whisper seconds since the start; `moving` is false while it is frozen (reduced motion), which hides the
     * glow and makes the echo's change instant. `word` is the Strip pointed at ("" for none), `echoClock` the echo's seconds.
     * The way through D: `roll` runs one glow along the line, 0 to 1 (below 0 for none), and `flare` lights it all.
     */
    update(clock: number, moving: boolean, word: string, echoClock: number, roll: number, flare: number) {
      const { text, readable: [a, b], since } = lineAt(pool, clock, reveal);
      const own = { text, readable: Array.from({ length: L }, (_, i) => i >= a && i < b) };
      const { line, swept } = echoed(own, word, echoClock, !moving);
      draw(line);
      // While the echo's change and its trail run, its glow; none while the word holds; otherwise the line's own, where
      // the symbols before `since / SWEEP` have changed, so the newest changed one is just before it.
      const n = swept < L + Math.round(tune.glowTrail) ? swept - 1 : word || since < 0 ? -1 : Math.floor(since / SWEEP) - 1;
      if (roll >= 0) drawGlow(line, Math.floor(roll * (L + Math.round(tune.glowTrail))), flare);
      else drawGlow(line, tune.glowOn && moving ? n : -1, flare);
    },
  };
}

/** A Band carved with `text` and `lines` outside, Whispering `lines` inside; its outside takes up `word` when its Strip is pointed at. */
function band(text: string, word: string, radius: number, width: number, lines: string[], reveal: boolean) {
  const inner = whisper(lines, radius, width, 64, quality.whisperWidth / 2, true, reveal, 0);
  const outer = whisper([text, ...lines.slice().reverse()], radius, width, 112, quality.whisperWidth, false, reveal, word.length);
  const lit = { emissive: 0xffffff, emissiveIntensity: 0 }; // the Whisper glow, its strength set each frame
  const face = new THREE.MeshStandardMaterial({ map: outer.map, bumpMap: outer.map, bumpScale: 3, roughness: 0.5, emissiveMap: outer.glow, ...lit });
  const plain = new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide }); // the rims, in the band's colour
  const g = new THREE.Group();
  const seg = quality.bandSegments;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, seg, 1, true), face));
  const inside = new THREE.CylinderGeometry(radius - THICK, radius - THICK, width, seg, 1, true);
  const whispers = new THREE.MeshStandardMaterial({ map: inner.map, roughness: 0.55, side: THREE.BackSide, emissiveMap: inner.glow, ...lit });
  g.add(new THREE.Mesh(inside, whispers));
  for (const y of [-width / 2, width / 2]) {
    const rim = new THREE.Mesh(new THREE.RingGeometry(radius - THICK, radius, seg), plain);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = y;
    g.add(rim);
  }
  return { group: g, whispers: [inner, outer], glowing: [face, whispers], face, plain };
}

/** `lost`: carry the Lost Page's lines instead of the Front Page's. */
export function createBands(lost: boolean) {
  const [phrases, whispers] = lost ? [LOST_PHRASES, LOST_WHISPERS] : [PHRASES, WHISPERS];
  const group = new THREE.Group();
  // Each clock runs at its own slider speed, so moving a slider never makes a band jump.
  let spinT = 0, whisperT = 0, echoT = 0, waveT = 0;
  const make = (inner: boolean) => ([radius, width, speed, tilt]: (typeof BANDS)[number], nth: number) => {
    const pivot = new THREE.Group(); // holds the tilt and drifts it
    pivot.rotation.set(...tilt);
    const text = inner ? (nth + 3) % phrases.length : nth; // the inner bands carry other lines than the outer ones beside them
    // Each word has its own Band: the two outer Bands shown by default the first two, the two inner ones the others.
    // shortcut: more bands than words repeat them, and more words than bands go without; assign them when that comes.
    const word = WORDS[(inner ? nth + 2 : nth) % WORDS.length];
    const { group: ring, whispers: w, glowing, face, plain } = band(phrases[text], word, radius, width, whispers[text], lost);
    pivot.add(ring);
    group.add(pivot);
    // Its own drift clock, which stops while it is level; `level` 0 to 1, and the turn about z it levels to.
    const state = { drift: 0, level: 0, want: false, aimZ: 0 };
    return { pivot, ring, w, glowing, face, plain, radius, speed, tilt, inner, nth, word, state };
  };
  const spinners = [...BANDS.map(make(false)), ...INNER.map(make(true))];
  const inkTone = new THREE.Color(), bandTone = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  return {
    group,
    /** `dt` is zero under reduced motion, which freezes the bands and the Whispers. */
    update(dt: number) {
      // The way through, by how far through each is (0 unless it is the one playing). A: the Bands stop and swing flat
      // to face the viewer, a tunnel; B: they spin up and collapse into the Eye; D: a glow rolls along each, then they flare.
      const p = wayNow();
      const [pA, pB, pD] = ["A", "B", "D"].map((k) => (way.kind === k ? p : 0));
      const stop = 1 - ramp(pA, 0, 0.35), flat = ramp(pA, 0.05, 0.45), shrink = ramp(pB, 0.3, 0.8), flare = flareD(pD);
      spinT += dt * tune.spin * stop * (1 + 8 * ramp(pB, 0, 0.6));
      const drift = dt * tune.drift * stop;
      whisperT += dt * tune.whisper;
      echoT += dt * tune.echoSpeed;
      waveT += dt;
      // The chosen Strip's word while its way plays; else the one pointed at, held `echoReturn` seconds after the Menu is left.
      const word = p > 0 ? way.word : tune.echoOn && performance.now() - echo.left < tune.echoReturn * 1000 ? echo.word : "";
      // The bump map is the drawn face, so its height follows brightness: when the ink is lighter than the band, flip it
      // so the symbols stay carved in rather than standing out.
      const carve = inkTone.set(tune.inkColor).getHSL(hsl).l > bandTone.set(tune.bandColor).getHSL(hsl).l ? -3 : 3;
      spinners.forEach(({ pivot, ring, w, glowing, face, plain, radius, speed, tilt, inner, nth, word: own, state: b }, i) => {
        pivot.visible = inner ? tune.innerOn && nth < Math.round(tune.innerBands) : nth < Math.round(tune.bands);
        if (!pivot.visible) return;
        const size = (inner ? tune.innerSize / INNER_SIZE : tune.bandSize) * Math.max(1e-3, 1 - shrink);
        ring.scale.set(size, inner ? tune.innerWidth / INNER_WIDTH : tune.bandWidth, size);
        // Its Strip pointed at, the Band swings level through the middle and rocks there gently, its word still turning.
        const x = tilt[0] + Math.sin(b.drift * 0.05 + tilt[1]) * 0.35, z = tilt[2] + b.drift * speed * 0.15;
        const want = word === own;
        if (want && !b.want) b.aimZ = Math.round(z / (2 * Math.PI)) * 2 * Math.PI;
        b.want = want;
        const rate = want ? 1 / tune.echoLevel : -1 / tune.echoBack;
        b.level = dt > 0 ? THREE.MathUtils.clamp(b.level + rate * dt, 0, 1) : Number(want);
        // Slow, fast, slow: its speed rises and falls like a bell, peaking at `echoEase` times its average.
        const t = b.level, level = t ** tune.echoEase / (t ** tune.echoEase + (1 - t) ** tune.echoEase);
        b.drift += drift * (1 - level);
        ring.rotation.y = spinT * speed;
        const wave = level * tune.echoWave, phase = nth + (inner ? 2 : 0);
        for (const m of glowing) m.emissiveIntensity = tune.glowOn || pD > 0 ? tune.glow : 0;
        plain.color.copy(bandTone);
        face.bumpScale = carve;
        // Flat: the axis (the cylinder's y) turned onto the view, which a twist about z of a whole half turn keeps.
        const lx = THREE.MathUtils.lerp(x, 0, level) + wave * Math.sin(waveT * 1.3 + phase);
        const lz = THREE.MathUtils.lerp(z, b.aimZ, level) + wave * 0.6 * Math.sin(waveT * 0.9 + phase * 2);
        pivot.rotation.x = THREE.MathUtils.lerp(lx, Math.PI / 2, flat);
        pivot.rotation.z = THREE.MathUtils.lerp(lz, Math.round(lz / Math.PI) * Math.PI, flat);
        pivot.position.z = flat * (radius * size - 2) * 1.5; // the wider, the nearer: a tunnel down into the Eye
        // The glow rolls from the inner Bands out, one after another.
        const order = inner ? nth : nth + INNER.length, roll = pD > 0 ? ramp(pD, 0, 0.6) * 1.7 - order * 0.1 : -1;
        w[0].update(whisperT + i * 1.7, dt > 0, "", echoT, roll, flare);
        w[1].update(whisperT + i * 1.7 + 2.3, dt > 0, want ? own : "", echoT, roll, flare);
      });
    },
  };
}
