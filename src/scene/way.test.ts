// Run with `npm test` (Node runs TypeScript itself; no test package).
import assert from "node:assert/strict";
import test from "node:test";
import { HOLD, wayAt } from "./way.ts";

test("the way through plays, holds, then rewinds to the page", () => {
  assert.equal(wayAt(0, 2, false), 0);
  assert.equal(wayAt(1, 2, false), 0.5);
  assert.equal(wayAt(2 + HOLD / 2, 2, false), 1);
  assert.equal(wayAt(2 + HOLD + 1, 2, false), 0.5);
  assert.equal(wayAt(10, 2, false), 0);
});

test("going after, it stays through instead of rewinding", () => {
  assert.equal(wayAt(1, 2, true), 0.5);
  assert.equal(wayAt(10, 2, true), 1);
});
