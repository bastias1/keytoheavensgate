// Run with `npm test` (Node runs TypeScript itself; no test package).
import assert from "node:assert/strict";
import test from "node:test";
import {
  HOLD,
  WAY_DEFAULTS,
  WAY_KINDS,
  bellEase,
  contraZoomRatio,
  easeInOut,
  easeOut,
  holdbeat,
  resetWay,
  startWay,
  way,
  wayAt,
  wayEndColor,
} from "./way.ts";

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

test("history resumes once after the way clears, never on a later click", () => {
  let resumes = 0;
  const home = { word: "home", href: "/", kind: "H", polarity: "dark", d: WAY_DEFAULTS.H, go: true } as const;
  const resumeTraversal = () => {
    assert.equal(way.word, "");
    resumes++;
  };
  assert.ok(startWay({ ...home, resumeTraversal }));
  assert.equal(startWay(home), false);
  assert.equal(resumes, 0);
  resetWay();
  assert.equal(resumes, 1);
  assert.ok(startWay(home));
  resetWay();
  assert.equal(resumes, 1);
});

test("$animate curves hit exact endpoints and preserve monotonicity", () => {
  for (const fn of [easeOut, easeInOut, bellEase]) {
    assert.equal(fn(0, 0.2, 0.8), 0);
    assert.equal(fn(0.2, 0.2, 0.8), 0);
    assert.equal(fn(0.8, 0.2, 0.8), 1);
    assert.equal(fn(1, 0.2, 0.8), 1);
    let prev = 0;
    for (let i = 1; i <= 20; i++) {
      const p = 0.2 + (0.6 * i) / 20;
      const cur = fn(p, 0.2, 0.8);
      assert.ok(cur >= prev - 1e-9, `monotonic at step ${i}`);
      prev = cur;
    }
  }
  // easeOut starts fast (>0.75 at midpoint); easeInOut eases gently at both ends; bellEase crosses 0.5 at midpoint.
  assert.ok(easeOut(0.5, 0, 1) > 0.75);
  assert.ok(easeInOut(0.15, 0, 1) < 0.05 && easeInOut(0.85, 0, 1) > 0.95);
  assert.ok(Math.abs(bellEase(0.5, 0, 1, 3) - 0.5) < 1e-9);
});

test("holdbeat pauses flat on the emblem silhouette before the final snap", () => {
  assert.equal(holdbeat(0.1, 0.12, 0.58, 0.78, 1, 0.72), 0);
  assert.equal(holdbeat(0.6, 0.12, 0.58, 0.78, 1, 0.72), 0.72);
  assert.equal(holdbeat(0.75, 0.12, 0.58, 0.78, 1, 0.72), 0.72);
  assert.equal(holdbeat(1, 0.12, 0.58, 0.78, 1, 0.72), 1);
});

test("contraZoomRatio keeps z * tan(fov/2) invariant across FOV changes", () => {
  const base = Math.tan((40 * Math.PI) / 360);
  for (const fov of [40, 75, 110, 122]) {
    const zRatio = contraZoomRatio(fov, 40);
    const product = zRatio * Math.tan((fov * Math.PI) / 360);
    assert.ok(Math.abs(product - base) < 1e-12);
  }
});

test("every way kind has a positive default duration and deterministic end colour", () => {
  for (const k of WAY_KINDS) {
    assert.ok(WAY_DEFAULTS[k] > 0);
  }
  assert.equal(wayEndColor("B", "light"), "#000000");
  assert.equal(wayEndColor("A", "dark"), "#ffffff");
  assert.equal(wayEndColor("E", "dark"), "#000000");
  assert.equal(wayEndColor("E", "light"), "#ffffff");
});
