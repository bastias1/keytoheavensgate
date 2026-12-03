// Builds public/fonts/gate-script.otf: Heavensgate's invented alphabet, one symbol per letter.
// Run: node scripts/build-gate-script.mjs
import opentype from "opentype.js";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert";
import polygonClipping from "polygon-clipping";

const { union } = polygonClipping;

// Symbols on a 4 wide, 6 tall grid, y up. A stroke is a polyline; a dot is a bare [x, y];
// a curve is { arc: [cx, cy, r, fromDeg, toDeg] }, counter-clockwise from +x (360 makes a ring).
const GLYPHS = {
  A: [[[0, 6], [0, 0]], [[0, 3], [4, 3]], [[4, 6], [4, 4]]],
  B: [[[0, 6], [4, 6], [4, 0]], [[2, 0], [2, 3]]],
  C: [{ arc: [2, 3, 2, 0, 180] }, [2, 1]],
  D: [[[4, 6], [0, 6], [0, 3], [4, 0]]],
  E: [[[0, 6], [4, 6]], [[2, 6], [2, 0]], [[0, 0], [4, 0]]],
  F: [[[0, 0], [0, 6], [3, 6]], [2, 3], [4, 3]],
  G: [[[0, 6], [2, 4], [4, 6]], [[2, 4], [2, 0]], [0, 0]],
  H: [[[0, 0], [4, 0], [2, 6], [0, 0]]],
  I: [[[2, 0], [2, 6]], [0, 3], [4, 3]],
  J: [[[0, 6], [4, 6], [4, 3]], [[0, 0], [4, 0]], [0, 3]],
  K: [[[0, 6], [0, 0], [4, 6]], [[2, 6], [4, 6]]],
  L: [[[0, 3], [2, 6], [4, 3], [2, 0], [0, 3]]],
  M: [[[0, 6], [2, 0], [4, 6]], [2, 6]],
  N: [[[0, 6], [4, 6]], [[0, 0], [4, 0]], [[2, 6], [2, 4]], [[2, 0], [2, 2]]],
  O: [{ arc: [2, 4.2, 1.5, 0, 360] }, [[2, 2.7], [2, 0]]],
  P: [[[4, 0], [4, 6], [0, 6]], [[4, 3], [1, 3]], [0, 0]],
  Q: [{ arc: [4, 0, 4, 90, 180] }, [0, 6]],
  R: [[[0, 0], [0, 6]], { arc: [0, 3, 3, 0, 90] }],
  S: [{ arc: [2, 4.5, 1.5, 180, 360] }, [[2, 3], [2, 0]]],
  T: [[[2, 6], [2, 0]], [[0, 4], [2, 6], [4, 4]]],
  U: [[[0, 6], [0, 0], [4, 0], [4, 6]], [[2, 6], [2, 3]]],
  V: [{ arc: [2, 0, 2, 0, 180] }, [[2, 6], [2, 2]]],
  W: [{ arc: [0, 3, 3, -70, 70] }, [0.8, 3]],
  X: [[[0, 3], [4, 3]], [[2, 6], [2, 0]], [0, 6], [4, 0]],
  Y: [[[0, 6], [0, 0], [4, 0]], [[4, 6], [2, 3]]],
  Z: [[[0, 0], [4, 6]], [[0, 6], [0, 3]], [[4, 0], [4, 3]]],
  // Digits: 1-4 are bars, 5 a slash, 6-9 the slash with 1-4 dots, 0 a hollow diamond.
  0: [{ arc: [2, 3, 1.5, 0, 360] }],
  1: [[[2, 0], [2, 6]]],
  2: [[[1, 0], [1, 6]], [[3, 0], [3, 6]]],
  3: [[[0, 0], [0, 6]], [[2, 0], [2, 6]], [[4, 0], [4, 6]]],
  4: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 6], [4, 6]], [[0, 0], [4, 0]]],
  5: [[[0, 0], [4, 6]]],
  6: [[[0, 0], [4, 6]], [0, 6]],
  7: [[[0, 0], [4, 6]], [0, 6], [4, 0]],
  8: [[[0, 0], [4, 6]], [0, 6], [4, 0], [0, 3]],
  9: [[[0, 0], [4, 6]], [0, 6], [4, 0], [0, 3], [4, 3]],
  ".": [[2, 0]],
  ",": [[[2.5, 1], [1.5, -1]]],
  ":": [[2, 0], [2, 4]],
  ";": [[2, 4], [[2.5, 1], [1.5, -1]]],
  "!": [[[2, 6], [2, 2]], [2, 0]],
  "?": [[[0, 6], [4, 6], [2, 2]], [2, 0]],
  "-": [[[0.5, 3], [3.5, 3]]],
  "'": [[[2, 6], [2, 4.5]]],
  '"': [[[1, 6], [1, 4.5]], [[3, 6], [3, 4.5]]],
};

const UNIT = 110; // em units per grid step: cap height 660 of 1000
const HALF = 46; // half the stroke width
const SIDE = 120; // side bearing
const ADVANCE = 4 * UNIT + 2 * SIDE;

// One segment as a rectangle with square caps.
function segment([x1, y1], [x2, y2]) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const [ax, ay, bx, by] = [x1 - ux * HALF, y1 - uy * HALF, x2 + ux * HALF, y2 + uy * HALF];
  const nx = -uy * HALF, ny = ux * HALF;
  return [[[ax - nx, ay - ny], [bx - nx, by - ny], [bx + nx, by + ny], [ax + nx, ay + ny], [ax - nx, ay - ny]]];
}

// A curved stroke: a band between two arcs with square caps, or a ring when it goes all the way round.
function arc([cx, cy], r, from, to) {
  const ring = Math.abs(to - from) >= 360;
  const steps = Math.ceil(Math.abs(to - from) / 6);
  const pt = (rad, deg) => [cx + rad * Math.cos((deg * Math.PI) / 180), cy + rad * Math.sin((deg * Math.PI) / 180)];
  const along = (rad) => Array.from({ length: steps + 1 }, (_, i) => pt(rad, from + ((to - from) * i) / steps));
  const outer = along(r + HALF), inner = along(r - HALF).reverse();
  if (ring) return [outer, inner]; // inner runs the other way: the hole
  const band = [[...outer, ...inner, outer[0]]];
  // Square caps: a tiny segment at each end, which segment() pads by HALF on both sides.
  const cap = (deg, dir) => {
    const p = pt(r, deg), t = (dir * Math.PI) / 180;
    return segment(p, [p[0] - Math.sin((deg * Math.PI) / 180) * t, p[1] + Math.cos((deg * Math.PI) / 180) * t]);
  };
  return union(band, cap(from, -1), cap(to, 1))[0];
}

function dot(x, y) {
  const r = HALF * 1.6;
  return [[[x, y - r], [x + r, y], [x, y + r], [x - r, y], [x, y - r]]];
}

const at = ([x, y]) => [SIDE + x * UNIT, y * UNIT];
const glyphs = [
  new opentype.Glyph({ name: ".notdef", unicode: 0, advanceWidth: ADVANCE, path: new opentype.Path() }),
  new opentype.Glyph({ name: "space", unicode: 32, advanceWidth: ADVANCE * 0.6, path: new opentype.Path() }),
];
for (const [char, parts] of Object.entries(GLYPHS)) {
  const shapes = [];
  for (const part of parts) {
    if (part.arc) shapes.push(arc(at(part.arc), part.arc[2] * UNIT, part.arc[3], part.arc[4]));
    else if (typeof part[0] === "number") shapes.push(dot(...at(part)));
    else for (let i = 1; i < part.length; i++) shapes.push(segment(at(part[i - 1]), at(part[i])));
  }
  // Overlapping contours leave specks at the joints in some rasterizers, so merge them into one outline.
  const path = new opentype.Path();
  for (const polygon of union(...shapes))
    for (const ring of polygon) {
      path.moveTo(...ring[0]);
      for (const p of ring.slice(1, -1)) path.lineTo(...p);
      path.close();
    }
  const codes = [char.charCodeAt(0)];
  if (/[A-Z]/.test(char)) codes.push(char.toLowerCase().charCodeAt(0)); // both cases share a symbol
  for (const unicode of codes)
    glyphs.push(new opentype.Glyph({ name: `g${unicode}`, unicode, advanceWidth: ADVANCE, path }));
}

const font = new opentype.Font({
  familyName: "Gate Script",
  styleName: "Regular",
  unitsPerEm: 1000,
  ascender: 800,
  descender: -200,
  glyphs,
});
const bytes = Buffer.from(font.toArrayBuffer());

// Self-check: the file parses back and every letter, both cases, has a drawn symbol.
const back = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?-'\"")
  assert(back.charToGlyph(c).path.commands.length > 0, `no symbol for ${c}`);

mkdirSync("public/fonts", { recursive: true });
writeFileSync("public/fonts/gate-script.otf", bytes);
console.log(`gate-script.otf: ${glyphs.length} glyphs, ${bytes.length} bytes`);
