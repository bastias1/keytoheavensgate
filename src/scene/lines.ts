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
 * The Front Page's lines stay Gate Script, each changing into the next. With `reveal` (the Lost Page) each line turns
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

/** A line as drawn: its symbols, and which of them are readable (the rest are Gate Script). */
export type Line = { text: string; readable: boolean[] };

/**
 * A Whisper taking up the Menu's word. Each call says what it shows at echo `clock` seconds, given its `own` line then
 * and the `word` pointed at ("" for none): a new word starts a sweep from what it shows into the word (as many copies
 * as fit, centred; `readable` or Gate Script), and "" sweeps back into its own line. `swept` counts the symbols changed
 * so far, running on past the end for the glow's trail; `instant` (reduced motion) makes the change at once.
 */
export function echoing(readable: boolean) {
  let word = "", start = -Infinity, from: Line | null = null, shown: Line | null = null;
  return (own: Line, next: string, clock: number, instant: boolean) => {
    const L = own.text.length;
    if (next !== word) [word, start, from] = [next, clock, shown ?? own];
    const swept = instant ? Infinity : Math.floor((clock - start) / SWEEP);
    let to = own;
    if (word) {
      const fill = Array(Math.max(1, Math.floor((L + 3) / (word.length + 3)))).fill(word).join(" - ");
      to = { text: fill.padStart(Math.ceil((L + fill.length) / 2)).padEnd(L).slice(0, L), readable: Array(L).fill(readable) };
    }
    const f = from ?? own;
    shown = { text: to.text.slice(0, swept) + f.text.slice(swept), readable: f.readable.map((r, i) => (i < swept ? to.readable[i] : r)) };
    return { line: shown, swept };
  };
}
