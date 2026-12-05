// A Whisper's timing. Free of three, so `npm test` runs it in bare Node.

export const HOLD = 3.2; // seconds a line holds before it changes
export const SWEEP = 0.07; // seconds between one symbol changing and the next, so the change runs from the start of the line to its end

/** Line `from` turning into `to`, `t` seconds in: the symbols change one after another, left to right. */
function morph(from: string, to: string, t: number) {
  const n = Math.min(to.length, Math.floor(t / SWEEP));
  return to.slice(0, n) + from.slice(n);
}

/**
 * What a Whisper shows `clock` seconds in, its lines `pool` all one length: the `text`, which of its symbols are
 * `readable` (from, to; the rest are Gate Script), and seconds `since` the last change began (-1 before any).
 * Without `reveal` the lines stay Gate Script, each changing into the next. With `reveal` (the Lost Page, and the Front Page by default) each line turns
 * readable left to right, holds, then the next comes in as Gate Script over it and turns readable in its turn.
 */
export function lineAt(pool: string[], clock: number, reveal: boolean): { text: string; readable: [number, number]; since: number } {
  const L = pool[0].length;
  const S = L * SWEEP; // one change, start to end of the line
  const cycle = reveal ? 2 * (HOLD + S) : HOLD + S;
  const k = Math.floor(clock / cycle), t = clock - k * cycle;
  const from = pool[k % pool.length], to = pool[(k + 1) % pool.length];
  const swept = (r: number) => Math.min(L, Math.floor(r / SWEEP));
  if (t < HOLD) return { text: from, readable: [0, 0], since: k > 0 ? t + S : -1 }; // the glow trails the change before
  if (!reveal) return { text: morph(from, to, t - HOLD), readable: [0, 0], since: t - HOLD };
  if (t < HOLD + S) return { text: from, readable: [0, swept(t - HOLD)], since: t - HOLD };
  if (t < 2 * HOLD + S) return { text: from, readable: [0, L], since: t - HOLD };
  const r = t - 2 * HOLD - S;
  return { text: morph(from, to, r), readable: [swept(r), L], since: r };
}
