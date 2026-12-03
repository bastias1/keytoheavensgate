// Builds public/fonts/query-font.json: Instrument Sans (the title's font) at the title's weight, in three.js's font
// format, for the Lost Page's Query (three's TextGeometry extrudes it). The page itself only has the font as WOFF2,
// which neither opentype.js nor three can read, hence the TTF here (OFL, from github.com/google/fonts).
// Run: node scripts/build-query-font.mjs
import opentype from "opentype.js";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert";

const WEIGHT = 500; // the title's font-medium
const bytes = readFileSync(new URL("./fonts/InstrumentSans.ttf", import.meta.url));
const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
font.variation.set({ wght: WEIGHT });

const r = Math.round;
const glyphs = {};
for (let code = 32; code < 127; code++) {
  const ch = String.fromCharCode(code);
  const glyph = font.variation.getTransform(font.charToGlyph(ch));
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

// Every visible character has an outline, and it moved with the weight (so the variation took).
for (const ch of "0123456789?!ABCabc") assert.ok(glyphs[ch].o.length > 0, `no outline for ${ch}`);
assert.notEqual(font.variation.getTransform(font.charToGlyph("4")).path.commands[0].x, font.charToGlyph("4").path.commands[0].x);

const { yMin, yMax, xMin, xMax } = font.tables.head;
writeFileSync(
  new URL("../public/fonts/query-font.json", import.meta.url),
  JSON.stringify({
    familyName: "Instrument Sans",
    resolution: font.unitsPerEm,
    ascender: font.ascender,
    descender: font.descender,
    boundingBox: { yMin, yMax, xMin, xMax },
    underlinePosition: font.tables.post.underlinePosition,
    underlineThickness: font.tables.post.underlineThickness,
    glyphs,
  }),
);
console.log(`query-font.json: ${Object.keys(glyphs).length} characters, weight ${WEIGHT}`);
