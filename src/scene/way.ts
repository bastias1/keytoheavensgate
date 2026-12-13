// The way through: choosing a Strip plays it to that Strip's page. Free of three, so `npm test` runs it in bare Node.

export const WAY_KINDS = ["A", "B", "D", "E", "F", "G", "H", "I", "J", "K", "L"] as const;
export type WayKind = (typeof WAY_KINDS)[number];
export type WayPolarity = "light" | "dark";

export const WAY_OPTIONS: Record<string, WayKind> = {
  "A · Through the gate": "A",
  "B · The Eye shuts": "B",
  "D · The word takes over": "D",
  "E · Pupil cutout": "E",
  "F · Cryptex lock & part": "F",
  "G · Vertigo contra-zoom": "G",
  "H · Torn-tape slash": "H",
  "I · Slit-scan streak": "I",
  "J · Gravitational lens": "J",
  "K · Blink-line shear": "K",
  "L · Cloud surge & burn": "L",
};

export const WAY_DEFAULTS: Record<WayKind, number> = {
  A: 2.4,
  B: 1.6,
  D: 2.4,
  E: 1.5,
  F: 1.8,
  G: 2.0,
  H: 1.15,
  I: 1.6,
  J: 1.7,
  K: 1.25,
  L: 1.9,
};

/** Non-uniform stagger offsets ($animate RECIPES.md: 0, 50, 90, 120 ms ratios). */
export const STAGGER_OFFSETS = [0, 0.05, 0.09, 0.12] as const;

export const HOLD = 0.5; // seconds the way holds, through, before it rewinds

/**
 * The way chosen: the Menu (or `?tune` preview button) writes it, the scene and DOM read it each frame.
 * `word` is "" while none plays; `kind` is which way, `polarity` sets light/dark finish for dual-mode ways,
 * `d` its seconds, `start` when it was chosen (`performance.now()`), and `go` whether it leaves for `href`.
 */
export const way = {
  word: "",
  href: "",
  kind: "A" as WayKind,
  polarity: "light" as WayPolarity,
  d: 2.4,
  start: 0,
  go: false,
  resumeTraversal: undefined as (() => void) | undefined,
  lost: false,
};

type Listener = () => void;
const listeners = new Set<Listener>();

/** Subscribes to way start/reset notifications so DOM components stay synced with `?tune` triggers. */
export function onWayChange(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Starts `kind` playing from `performance.now()` unless a way is already active. */
export function startWay(opts: {
  word: string;
  href: string;
  kind: WayKind;
  polarity: WayPolarity;
  d: number;
  go: boolean;
  resumeTraversal?: () => void;
}) {
  if (way.word) return false;
  Object.assign(way, { ...opts, start: performance.now() });
  for (const fn of listeners) fn();
  return true;
}

/** Clears active way state (on rewind completion or `pageshow` bfcache restore). */
export function resetWay() {
  if (!way.word && way.start === 0) return;
  const resumeTraversal = way.resumeTraversal;
  way.resumeTraversal = undefined;
  way.word = "";
  way.href = "";
  way.start = 0;
  for (const fn of listeners) fn();
  resumeTraversal?.();
}

/** Terminal curtain hex colour (`#000000` or `#ffffff`) for `kind` under `polarity`. */
export function wayEndColor(kind: WayKind, polarity: WayPolarity = way.polarity): "#000000" | "#ffffff" {
  if (kind === "B") return "#000000";
  if (kind === "E" || kind === "H" || kind === "J" || kind === "K") {
    return polarity === "dark" ? "#000000" : "#ffffff";
  }
  return "#ffffff";
}

let arrivalTimeout: number | undefined;

export function coverArrival() {
  document.documentElement.dataset.arrival = "wait";
  window.clearTimeout(arrivalTimeout);
  arrivalTimeout = window.setTimeout(arrive, 3000);
}

/** Uncovers a page the way through led to (the tapes over it: `Arrival` in `menu.tsx`); on any other page it does nothing. */
export function arrive() {
  window.clearTimeout(arrivalTimeout);
  const { dataset } = document.documentElement;
  if (dataset.arrival) dataset.arrival = "go";
}

/** How far through a way `d` seconds long is, `t` seconds after it was chosen: 0 the page, 1 through. It plays, holds, then rewinds, unless it will `go`. */
export function wayAt(t: number, d: number, go: boolean) {
  if (t < d) return Math.max(0, t / d);
  if (go || t < d + HOLD) return 1;
  return Math.max(0, 1 - (t - d - HOLD) / d);
}

/** How far through the way playing now is; 0 when none is. */
export const wayNow = () =>
  way.word && Number.isFinite(way.start) && way.start > 0
    ? wayAt((performance.now() - way.start) / 1000, way.d, way.go)
    : 0;

/** Normalized linear progress in [0, 1] across sub-interval [a, b]. */
export function span(p: number, a: number, b: number) {
  if (b <= a) return p >= b ? 1 : 0;
  return Math.min(1, Math.max(0, (p - a) / (b - a)));
}

/** 0 before `a`, 1 after `b`, smooth between: one part of a way, by how far through it is. */
export function ramp(p: number, a: number, b: number) {
  const t = span(p, a, b);
  return t * t * (3 - 2 * t);
}

/** Solves CSS `cubic-bezier(x1, y1, x2, y2)` at `x` in [0, 1] via Newton-Raphson + bisection fallback. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number, x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sampleX = (u: number) => ((ax * u + bx) * u + cx) * u;
  const slopeX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  const sampleY = (u: number) => ((ay * u + by) * u + cy) * u;
  let u = x, lo = 0, hi = 1;
  for (let i = 0; i < 10; i++) {
    const err = sampleX(u) - x;
    if (Math.abs(err) < 1e-6) return sampleY(u);
    if (err > 0) hi = u;
    else lo = u;
    const d = slopeX(u);
    u = Math.abs(d) > 1e-6 ? u - err / d : 0.5 * (lo + hi);
    if (u <= lo || u >= hi) u = 0.5 * (lo + hi);
  }
  return sampleY(u);
}

/** Deliberate UI/cinematic ease-out from `$animate` (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`). */
export function easeOut(p: number, a: number, b: number) {
  return cubicBezier(0.23, 1, 0.32, 1, span(p, a, b));
}

/** Strong on-screen morph/movement curve from `$animate` (`--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`). */
export function easeInOut(p: number, a: number, b: number) {
  return cubicBezier(0.77, 0, 0.175, 1, span(p, a, b));
}

/** Symmetric bell-curve ease from `bands.ts` (`echoEase`): slow-fast-slow, peaking at `power` times average speed. */
export function bellEase(p: number, a: number, b: number, power = 3) {
  const t = span(p, a, b);
  if (t <= 0 || t >= 1) return t;
  const tp = t ** power, qp = (1 - t) ** power;
  return tp / (tp + qp);
}

/**
 * Two-stage videogame cutout curve (Candidate E): eases from 0 to `plateau` over [a, holdStart],
 * holds steady over [holdStart, holdEnd] so the silhouette registers, then snaps to 1 over [holdEnd, b].
 */
export function holdbeat(p: number, a: number, holdStart: number, holdEnd: number, b: number, plateau = 0.72) {
  if (p <= a) return 0;
  if (p < holdStart) return plateau * easeOut(p, a, holdStart);
  if (p <= holdEnd) return plateau;
  if (p < b) return plateau + (1 - plateau) * easeInOut(p, holdEnd, b);
  return 1;
}

/** Camera Z multiplier `tan(baseFov/2) / tan(fov/2)` keeping z=0 world height fixed during a contra-zoom (Candidate G). */
export function contraZoomRatio(fovDeg: number, baseFovDeg = 40) {
  const rad = Math.PI / 360;
  return Math.tan(baseFovDeg * rad) / Math.tan(fovDeg * rad);
}

/** How lit everything is at the end of the way through D, the word taking over, by how far through it is. */
export const flareD = (p: number) => ramp(p, 0.65, 0.95);
