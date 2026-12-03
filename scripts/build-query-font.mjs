// Builds the Lost Page Query's fonts in three.js's font format (three's TextGeometry extrudes them):
// public/fonts/query-font.json, Instrument Sans (the title's font) at the title's weight, and
// public/fonts/query-gate.json, Gate Script, which the letters change into and back. The page itself only has
// Instrument Sans as WOFF2, which neither opentype.js nor three can read, hence the TTF here (OFL, from github.com/google/fonts).
// Run: node scripts/build-query-font.mjs
import opentype from "opentype.js";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert";

const WEIGHT = 500; // the title's font-medium
const r = Math.round;

const load = (path) => {
  const bytes = readFileSync(new URL(path, import.meta.url));
  return opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
};

/** `font`'s printable ASCII as three.js font JSON, written to `out`; `shape` picks a glyph's outline (for a weight). */
function convert(font, familyName, out, shape = (g) => g) {
  const glyphs = {};
  for (let code = 32; code < 127; code++) {
    const ch = String.fromCharCode(code);
    const glyph = shape(font.charToGlyph(ch));
    // three's outline: m/l x y; q x y cx cy (end point first); b x y c1x c1y c2x c2y. Font units, y up.
    const o = glyph.path.commands
      .map((c) =>
        c.type === "M" ? `m ${r(c.x)} ${r(c.y)}`
        : c.type === "L" ? `l ${r(c.x)} ${r(c.y)}`
        : c.type === "Q" ? `q ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)}`
        : c.type === "C" ? `b ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} ${r(c.x2)} ${r(c.y2)}`
        : "",
      )
      .filter(Boolean)
      .join(" ");
    glyphs[ch] = { ha: r(glyph.advanceWidth), o };
  }
  for (const ch of "0123456789?!ABCabc") assert.ok(glyphs[ch].o.length > 0, `${familyName}: no outline for ${ch}`);
  const { yMin, yMax, xMin, xMax } = font.tables.head;
  writeFileSync(
    new URL(out, import.meta.url),
    JSON.stringify({
      familyName,
      resolution: font.unitsPerEm,
      ascender: font.ascender,
      descender: font.descender,
      boundingBox: { yMin, yMax, xMin, xMax },
      underlinePosition: font.tables.post.underlinePosition,
      underlineThickness: font.tables.post.underlineThickness,
      glyphs,
    }),
  );
  console.log(`${out}: ${Object.keys(glyphs).length} characters`);
}

const sans = load("./fonts/InstrumentSans.ttf");
sans.variation.set({ wght: WEIGHT });
// The weight moves the outlines (so the variation took).
assert.notEqual(sans.variation.getTransform(sans.charToGlyph("4")).path.commands[0].x, sans.charToGlyph("4").path.commands[0].x);
convert(sans, "Instrument Sans", "../public/fonts/query-font.json", (g) => sans.variation.getTransform(g));
convert(load("../public/fonts/gate-script.otf"), "Gate Script", "../public/fonts/query-gate.json");
