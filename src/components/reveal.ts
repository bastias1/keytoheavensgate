const FLICKER = 120; // each letter flickers between the two scripts this long before it settles

/** Whether letter `i` of `n` is still Gate Script `ms` into a reveal that turns a word readable, left to right, in `reveal` ms. */
export function stillGate(ms: number, i: number, n: number, reveal: number) {
  const since = ms - (i / n) * (reveal - FLICKER);
  return since < 0 || (since < FLICKER && Math.floor(since / 40) % 2 === 0);
}
