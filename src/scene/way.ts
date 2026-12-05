// The way through: choosing a Strip plays it to that Strip's page. Free of three, so `npm test` runs it in bare Node.

export const HOLD = 0.5; // seconds the way holds, through, before it rewinds

/**
 * The way chosen: the Menu writes it, the scene and the Menu read it each frame. `word` is "" while none plays; `kind`
 * is which way (A, B or D), `d` its seconds, `start` when it was chosen (`performance.now()`), and `go` whether it
 * leaves for `href` rather than rewinding.
 */
export const way = { word: "", href: "", kind: "A", d: 1, start: 0, go: false };

/** How far through a way `d` seconds long is, `t` seconds after it was chosen: 0 the page, 1 through. It plays, holds, then rewinds, unless it will `go`. */
export function wayAt(t: number, d: number, go: boolean) {
  if (t < d) return Math.max(0, t / d);
  if (go || t < d + HOLD) return 1;
  return Math.max(0, 1 - (t - d - HOLD) / d);
}

/** How far through the way playing now is; 0 when none is. */
export const wayNow = () => (way.word ? wayAt((performance.now() - way.start) / 1000, way.d, way.go) : 0);

/** 0 before `a`, 1 after `b`, smooth between: one part of a way, by how far through it is. */
export function ramp(p: number, a: number, b: number) {
  const t = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** How lit everything is at the end of the way through D, the word taking over, by how far through it is. */
export const flareD = (p: number) => ramp(p, 0.65, 0.95);
