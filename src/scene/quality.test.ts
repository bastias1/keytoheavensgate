// Run with `npm test` (Node runs TypeScript itself; no test package).
import assert from "node:assert/strict";
import test from "node:test";
import { createWatchdog, pickTier } from "./quality.ts";

/** Runs a watchdog for `seconds` of frames `ms` long, starting at `density`, obeying it; returns the limits it set, with when. */
function run(ms: number, seconds: number, density = 1.5) {
  const dog = createWatchdog();
  const out: [number, number][] = [];
  let limit = Infinity;
  for (let t = 0; t < seconds; t += ms / 1000) {
    const l = dog.step(ms / 1000, density);
    if (l !== limit) out.push([Math.round(t * 10) / 10, (limit = l)]);
    density = Math.min(density, limit);
  }
  return out;
}

test("until frames run slow the watchdog sets no limit, so the density may still rise", () => {
  const dog = createWatchdog();
  for (let i = 0; i < 600; i++) assert.equal(dog.step(1 / 60, 1), Infinity);
});

test("a touch screen gets the light tier, a mouse the full one", () => {
  assert.equal(pickTier("", true), "light");
  assert.equal(pickTier("", false), "full");
});

test("?tier forces a tier; any other value is ignored", () => {
  assert.equal(pickTier("?tier=light", false), "light");
  assert.equal(pickTier("?tune&tier=full", true), "full");
  assert.equal(pickTier("?tier=ultra", true), "light");
});

test("at 60 fps the watchdog never steps down", () => {
  assert.deepEqual(run(16.7, 30), []);
});

test("under 40 fps it steps down once every 2 s after a 2 s warm-up, to 0.75 and no further", () => {
  assert.deepEqual(run(30, 30), [[4, 1.25], [6, 1], [8, 0.75]]);
});

test("it steps from the density it is given, and an iPhone's 30 fps Low Power Mode counts as slow", () => {
  assert.deepEqual(run(33.3, 30, 1), [[4, 0.75]]);
});
