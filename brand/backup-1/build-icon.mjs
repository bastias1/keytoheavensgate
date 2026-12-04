// Builds the Heavensgate symbol in one colour: an eye with a four-pointed star for a pupil, in front of three rings.
// Each ring swells to its widest at one point and tapers to two sharp ends round the back. Where rings overlap they
// cancel out (the overlap is the background); the eye cuts every ring with a thin gap round it; the pupil is a hole.
// Writes src/app/icon.svg (black, white in dark mode) and brand/icon-black.svg, brand/icon-white.svg.
// Run: node scripts/build-icon.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert";

const C = 256, W = 26, GAP = 9; // centre of the 512 box, a ring's widest, the gap round the eye
/** rx, ry, tilt (deg), where the ring is widest (deg round it; 90 is the front's middle), how much of it is open */
const RINGS = [
  [214, 100, 58, 52, 0.22],
  [214, 100, -58, 128, 0.22],
  [228, 82, -6, 76, 0.16],
];

const f = (n) => +n.toFixed(1);

/**
 * A ring as one closed outline: along its outer edge from one sharp end to the other, back along its inner edge.
 * Its width is greatest at `widest` and falls to nothing over the `open` share of the ring opposite.
 */
function ring([rx, ry, tilt, widest, open]) {
  const N = 240, a = (tilt * Math.PI) / 180, w0 = (widest * Math.PI) / 180;
  const outer = [], inner = [];
  for (let i = 0; i <= N; i++) {
    // From the open gap's one edge, all the way round to its other.
    const t = w0 + Math.PI * (open + (2 - 2 * open) * (i / N)) - Math.PI;
    const w = (W / 2) * Math.sin((Math.PI * i) / N) ** 1.4; // widest halfway round, nothing at the ends
    const [x, y] = [rx * Math.cos(t), ry * Math.sin(t)];
    const n = Math.hypot(ry * Math.cos(t), rx * Math.sin(t));
    const [nx, ny] = [(ry * Math.cos(t)) / n, (rx * Math.sin(t)) / n]; // the outward normal
    const turn = ([px, py]) => `${f(px * Math.cos(a) - py * Math.sin(a))} ${f(px * Math.sin(a) + py * Math.cos(a))}`;
    outer.push(turn([x + nx * w, y + ny * w]));
    inner.push(turn([x - nx * w, y - ny * w]));
  }
  assert(outer[0] === inner[0] && outer[N] === inner[N], "a ring's ends come to points");
  return `M${outer.join("L")}L${inner.reverse().join("L")}Z`;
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
