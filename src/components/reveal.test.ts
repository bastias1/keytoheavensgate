// Run with `npm test` (Node runs TypeScript itself; no test package).
import assert from "node:assert/strict";
import test from "node:test";
import { stillGate } from "./reveal.ts";

test("a reveal turns every letter readable, left to right", () => {
  const n = 6, reveal = 300;
  const gate = (r: number) => Array.from({ length: n }, (_, i) => stillGate(r, i, n, reveal));
  assert.deepEqual(gate(-1), Array(n).fill(true));
  assert.deepEqual(gate(reveal), Array(n).fill(false));
  // Halfway, the first letter has settled and the last is still Gate Script.
  const mid = gate(reveal / 2);
  assert.equal(mid[0], false);
  assert.equal(mid[n - 1], true);
});
