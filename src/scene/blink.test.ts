// Run with `npm test` (Node runs TypeScript itself; no test package).
import assert from "node:assert/strict";
import test from "node:test";
import { BLINK, createBlink, shut } from "./blink.ts";

test("a blink shuts the lids fully, then opens them again", () => {
  assert.equal(shut(0), 0);
  assert.equal(Math.max(...Array.from({ length: 101 }, (_, i) => shut((i / 100) * BLINK))), 1);
  assert.equal(shut(BLINK), 0);
  assert.equal(shut(BLINK + 1), 0);
});

/** Steps a blinker through `seconds` at 100 fps, returning the times its lids start to close. */
function starts(random: () => number, rate: number, seconds: number) {
  const blink = createBlink(random);
  const out: number[] = [];
  let was = 0;
  for (let i = 1; i <= seconds * 100; i++) {
    const c = blink.step(0.01, rate);
    if (c > 0 && was === 0) out.push(i / 100);
    was = c;
  }
  return out;
}

test("at 12 a minute with no randomness, the eye blinks once every 5 s", () => {
  const s = starts(() => 0.5, 12, 16); // 0.5 never rolls a double blink
  assert.equal(s.length, 3);
  for (const [i, t] of s.entries()) assert.ok(Math.abs(t - 5 * (i + 1) - BLINK * i) < 0.05, `blink ${i} at ${t}`);
});

test("now and then it blinks twice in quick succession", () => {
  const s = starts(() => 0.1, 12, 6); // 0.1 rolls a double blink every time
  assert.ok(s.length >= 2 && s[1] - s[0] < BLINK * 2, `${s}`);
});

test("rate 0 never blinks", () => {
  assert.deepEqual(starts(() => 0.5, 0, 30), []);
});
