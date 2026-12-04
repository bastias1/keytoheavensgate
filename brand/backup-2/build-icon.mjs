// Builds the Heavensgate symbol in one colour: an eye with a four-pointed star for a pupil, in front of three rings.
// Each ring is a whole loop, swelling to its widest at one point and thinning to a hairline round the back, so it
// reads as wrapping round the eye. Where rings overlap they cancel out (the overlap is the background); the eye cuts
// every ring with a thin gap round it; the pupil is a hole.
// Writes src/app/icon.svg (black, white in dark mode) and brand/icon-black.svg, brand/icon-white.svg.
// Run: node scripts/build-icon.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert";

const C = 256, W = 26, GAP = 9; // centre of the 512 box, a ring's widest, the gap round the eye
// A ring is a thin loop `HAIR` of its widest, with a blade along `SPAN` of it that swells outward and narrows to
// sharp points where it meets the loop again.
const HAIR = 0.26, SPAN = 0.52;
/** rx, ry, tilt (deg), where the ring is widest (deg round it; 90 is the front's middle) */
const RINGS = [
  [220, 94, 32, 168],
  [210, 104, -64, 44],
  [230, 84, -8, 108],
];

const f = (n) => +n.toFixed(1);

/** A ring as two closed outlines, its outer edge and its inner one (filled even-odd, the band between them). */
function ring([rx, ry, tilt, widest]) {
  const N = 480, a = (tilt * Math.PI) / 180, w0 = (widest * Math.PI) / 180;
  const outer = [], inner = [];
  for (let i = 0; i < N; i++) {
    const t = (2 * Math.PI * i) / N;
    const d = Math.atan2(Math.sin(t - w0), Math.cos(t - w0)); // how far round from the widest, -π..π
    const blade = Math.abs(d) < SPAN * Math.PI ? Math.cos(d / (2 * SPAN)) ** 0.7 : 0; // 1 at the widest, 0 at its points
    const hair = (W * HAIR) / 2, w = hair + W * (1 - HAIR) * blade; // `w` outward, `hair` inward
    const [x, y] = [rx * Math.cos(t), ry * Math.sin(t)];
    const n = Math.hypot(ry * Math.cos(t), rx * Math.sin(t));
    const [nx, ny] = [(ry * Math.cos(t)) / n, (rx * Math.sin(t)) / n]; // the outward normal
    const turn = ([px, py]) => `${f(px * Math.cos(a) - py * Math.sin(a))} ${f(px * Math.sin(a) + py * Math.cos(a))}`;
    outer.push(turn([x + nx * w, y + ny * w]));
    inner.push(turn([x - nx * hair, y - ny * hair]));
  }
  // The inner edge stays a clean loop only while the band is narrower than the ellipse's tightest curve.
  assert(W / 2 < Math.min(rx, ry) ** 2 / Math.max(rx, ry), "a ring's inner edge doesn't fold over itself");
  return `M${outer.join("L")}ZM${inner.join("L")}Z`;
}

// The eye: blunt corners, its top rising higher than its bottom falls.
const E = 172, TOP = 0.54, BOTTOM = 0.43;
const eye = `M${-E} 0C${f(-E * 0.55)} ${f(-E * TOP)} ${f(E * 0.55)} ${f(-E * TOP)} ${E} 0C${f(E * 0.55)} ${f(E * BOTTOM)} ${f(-E * 0.55)} ${f(E * BOTTOM)} ${-E} 0Z`;
const ROUND = 10; // a round-joined stroke of this width blunts the eye's corners
/** A four-pointed star, `v` tall and `h` wide from its centre, its sides bowed deep. */
const star = (v, h, cy) => {
  const arm = (x1, y1, x2, y2, x, y) => `C${f(x1)} ${f(cy + y1)} ${f(x2)} ${f(cy + y2)} ${f(x)} ${f(cy + y)}`;
  return (
    `M0 ${f(cy - v)}` +
    arm(h * 0.06, -v * 0.35, h * 0.3, -v * 0.06, h, 0) +
    arm(h * 0.3, v * 0.06, h * 0.06, v * 0.35, 0, v) +
    arm(-h * 0.06, v * 0.35, -h * 0.3, v * 0.06, -h, 0) +
    arm(-h * 0.3, -v * 0.06, -h * 0.06, -v * 0.35, 0, -v) +
    "Z"
  );
};
const CY = (-E * TOP + E * BOTTOM) * 0.375; // the eye's vertical middle (its curves reach 3/4 of their controls)
const V = 44, H = 29; // the pupil

// In the mask, white paints and black cuts. The rings are one even-odd path, so where two overlap they cut each other.
const mask = [
  `<rect x="${-C}" y="${-C}" width="512" height="512" fill="#000"/>`,
  `<path d="${RINGS.map(ring).join("")}" fill="#fff" fill-rule="evenodd"/>`,
  `<path d="${eye}" fill="#000" stroke="#000" stroke-width="${ROUND + 2 * GAP}" stroke-linejoin="round"/>`,
  `<path d="${eye}" fill="#fff" stroke="#fff" stroke-width="${ROUND}" stroke-linejoin="round"/>`,
  `<path d="${star(V, H, CY)}" fill="#000"/>`,
].join("\n");

const svg = (paint) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${paint.style ?? ""}
<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><g transform="translate(${C} ${C})">
${mask}
</g></mask>
<rect width="512" height="512" mask="url(#m)"${paint.fill ? ` fill="${paint.fill}"` : ` class="c"`}/>
</svg>
`;

const out = {
  "src/app/icon.svg": svg({ style: "<style>.c{fill:#000}@media (prefers-color-scheme:dark){.c{fill:#fff}}</style>" }),
  "brand/icon-black.svg": svg({ fill: "#000" }),
  "brand/icon-white.svg": svg({ fill: "#fff" }),
};
mkdirSync("brand", { recursive: true });
for (const [path, text] of Object.entries(out)) {
  writeFileSync(path, text);
  console.log(`${path}: ${text.length} bytes`);
}
