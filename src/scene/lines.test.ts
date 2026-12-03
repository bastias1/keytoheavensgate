// Run with `npm test` (Node runs TypeScript itself; no test package).
import assert from "node:assert/strict";
import test from "node:test";
import { HOLD, SWEEP, lineAt } from "./lines.ts";

const POOL = ["abcd", "wxyz"];
const SWEPT = 4 * SWEEP; // a whole line's change
/** The line with `since` rounded, so float noise doesn't fail a comparison. */
const round = (l: ReturnType<typeof lineAt>) => ({ ...l, since: Math.round(l.since * 1e6) / 1e6 });
const near = (x: number) => Math.round(x * 1e6) / 1e6;

test("Front Page: a line holds in Gate Script, then changes into the next symbol by symbol", () => {
  assert.deepEqual(lineAt(POOL, 0, false), { text: "abcd", readable: [0, 0], since: -1 });
  assert.equal(lineAt(POOL, HOLD + 2.5 * SWEEP, false).text, "wxcd");
  assert.deepEqual(lineAt(POOL, HOLD + SWEPT + 0.1, false).readable, [0, 0]);
  assert.equal(lineAt(POOL, HOLD + SWEPT + 0.1, false).text, "wxyz");
});

test("Lost Page: Gate Script turns readable, then the next line comes in Gate Script and turns readable", () => {
  const at = (t: number) => lineAt(POOL, t, true);
  assert.deepEqual(at(0), { text: "abcd", readable: [0, 0], since: -1 });
  // Turning readable, left to right.
  assert.deepEqual(at(HOLD + 2.5 * SWEEP).readable, [0, 2]);
  // All readable, held.
  assert.deepEqual(round(at(HOLD + SWEPT + 0.1)), { text: "abcd", readable: [0, 4], since: near(SWEPT + 0.1) });
  // The next line comes in as Gate Script over the readable old one.
  const changing = at(2 * HOLD + SWEPT + 2.5 * SWEEP);
  assert.equal(changing.text, "wxcd");
  assert.deepEqual(changing.readable, [2, 4]);
  // Then it holds in Gate Script, the glow still trailing the change, and turns readable in its turn.
  assert.deepEqual(round(at(2 * HOLD + 2 * SWEPT + 0.1)), { text: "wxyz", readable: [0, 0], since: near(SWEPT + 0.1) });
  assert.deepEqual(at(3 * HOLD + 3 * SWEPT + 0.1).readable, [0, 4]);
  // And back round to the first line.
  assert.equal(at(4 * HOLD + 4 * SWEPT + 0.1).text, "abcd");
});
