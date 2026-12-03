import * as THREE from "three";

const BEVEL = 0.2; // how far a fold's soft edge swells past its outline
const OPENING = { w: 1.58, h: 0.88 }; // the front fold's inner almond; the ball shows through it, less BEVEL

const BALL_VERTEX = /* glsl */ `
uniform mat4 uToEye;
varying vec3 vLocal;
varying vec3 vEye;
varying vec3 vNormalW;
varying vec3 vViewW;
varying vec3 vViewLocal;
varying vec3 vFrontW;
void main() {
  vLocal = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vEye = (uToEye * wp).xyz;
  mat3 m = mat3(modelMatrix);
  vNormalW = normalize(m * normal);
  vViewW = normalize(cameraPosition - wp.xyz);
  vViewLocal = normalize(transpose(m) * vViewW); // the ball only rotates and scales evenly
  vFrontW = normalize(m * vec3(0.0, 0.0, 1.0));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// The eyeball, iris toward +z: veined sclera, a fibrous blue iris seen through a clear cornea,
// a pupil the iris darkens into, lid shadow and wet reflections.
const BALL_FRAGMENT = /* glsl */ `
uniform vec3 uSun;
uniform vec2 uOpening;
varying vec3 vLocal;
varying vec3 vEye;
varying vec3 vNormalW;
varying vec3 vViewW;
varying vec3 vViewLocal;
varying vec3 vFrontW;

float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm3(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return v;
}
// Thin, branching lines: the ridges of domain-warped noise.
float veins(vec3 p) {
  vec3 q = p + 0.45 * vec3(fbm3(p * 1.6), fbm3(p * 1.6 + 5.2), fbm3(p * 1.6 + 9.7));
  float big = pow(1.0 - abs(noise3(q * 4.0) * 2.0 - 1.0), 26.0);
  float fine = pow(1.0 - abs(noise3(q * 10.0 + 3.0) * 2.0 - 1.0), 34.0);
  return big + 0.55 * fine;
}

void main() {
  const float IRIS = 0.45, PUPIL = 0.13;
  vec3 n = normalize(vLocal);
  vec3 vl = normalize(vViewLocal);
  float a = acos(clamp(n.z, -1.0, 1.0)); // angle from the front
  float irisZone = smoothstep(IRIS + 0.08, IRIS - 0.04, a);

  // The iris lies behind the cornea, so it shifts against the view (parallax).
  vec3 ni = normalize(n - vec3(vl.xy, 0.0) * 0.07 * irisZone);
  float ang = atan(ni.y, ni.x);
  float r = acos(clamp(ni.z, -1.0, 1.0)) / IRIS; // 0 at the centre, 1 at the limbus
  vec2 cs = vec2(cos(ang), sin(ang));

  // Sclera: off-white, warmer and pinker toward the lids, veins growing in from the edge.
  vec3 sclera = vec3(0.95, 0.93, 0.90) * (0.95 + 0.07 * fbm3(n * 6.0));
  sclera = mix(sclera, vec3(0.93, 0.79, 0.75), smoothstep(0.65, 1.5, a) * 0.6);
  float v = veins(n * 1.4) * smoothstep(IRIS + 0.1, 1.15, a);
  sclera = mix(sclera, vec3(0.66, 0.13, 0.13), clamp(v, 0.0, 1.0) * 0.85);
  sclera = mix(sclera, vec3(0.86, 0.58, 0.56), smoothstep(0.9, 1.6, a) * 0.3 * fbm3(n * 3.0 + 4.0));

  // Iris: radial fibres, dark crypts, a wavy collarette, a soft dark limbal ring.
  float fibres = noise3(vec3(cs * 26.0, r * 2.6)) * 0.55 + noise3(vec3(cs * 72.0, r * 5.5)) * 0.45;
  float crypts = smoothstep(0.6, 0.82, noise3(vec3(cs * 9.0, r * 6.0)));
  vec3 iris = mix(vec3(0.05, 0.17, 0.25), vec3(0.22, 0.47, 0.58), fibres);
  iris = mix(iris, vec3(0.58, 0.77, 0.82), smoothstep(0.55, 0.9, fibres) * 0.55);
  iris *= 1.0 - crypts * 0.45;
  float collarette = 0.42 + 0.035 * sin(ang * 13.0) + 0.02 * sin(ang * 29.0);
  iris = mix(iris, vec3(0.64, 0.72, 0.66), smoothstep(0.07, 0.0, abs(r - collarette)) * 0.35);
  iris = mix(iris, iris * vec3(1.12, 1.04, 0.86), smoothstep(0.45, 0.2, r) * 0.5); // a warmer centre
  iris *= mix(1.0, 0.22, smoothstep(0.7, 1.0, r));
  // The pupil: the iris darkens toward it over a wide band and fades into black, no hard edge.
  float p = PUPIL / IRIS;
  iris *= mix(0.12, 1.0, smoothstep(p * 0.95, p * 2.4, r));
  iris = mix(iris, vec3(0.004, 0.005, 0.006), smoothstep(p * 1.35, p * 0.75, r));

  vec3 col = mix(sclera, iris, smoothstep(1.07, 0.95, r)); // a soft limbus

  // Light: soft, since an eye scatters light inside it.
  vec3 N = normalize(vNormalW), V = normalize(vViewW), L = normalize(uSun);
  col *= 0.7 + 0.34 * max(dot(N, L), 0.0);

  // The lids: a shadow where they meet the ball, pink caruncle in the corners.
  float lid = uOpening.y * (1.0 - (vEye.x * vEye.x) / (uOpening.x * uOpening.x)) - abs(vEye.y);
  col *= mix(0.28, 1.0, smoothstep(-0.02, 0.3, lid));
  col = mix(col, vec3(0.85, 0.52, 0.52), smoothstep(0.6, 0.95, abs(vEye.x) / uOpening.x) * 0.55);

  // Wet surface. Over the iris the cornea bulges, so its normals curve more sharply.
  vec3 Nc = normalize(N + (N - vFrontW) * 0.9);
  vec3 Nr = normalize(mix(N, Nc, irisZone));
  vec3 R = reflect(-V, Nr);
  vec3 sky = mix(vec3(0.5, 0.57, 0.64), mix(vec3(0.62, 0.8, 0.92), vec3(1.0), smoothstep(0.35, 0.9, R.y)), smoothstep(-0.25, 0.25, R.y));
  float F = 0.03 + 0.97 * pow(1.0 - max(dot(Nr, V), 0.0), 5.0);
  col = mix(col, sky, F * 0.85 + irisZone * 0.06);
  float wet = smoothstep(0.02, 0.16, lid); // no highlights under the lids
  float hs = max(dot(Nr, normalize(L + V)), 0.0);
  float spec = pow(hs, 900.0) * 3.0 + pow(hs, 70.0) * 0.12;
  spec += pow(max(dot(Nr, normalize(normalize(vec3(0.6, 0.25, 1.0)) + V)), 0.0), 1400.0) * 1.6; // a second, smaller light
  col += spec * wet;
  // The tear line: a thin bright rim of moisture along the lid edge.
  col += smoothstep(0.05, 0.0, abs(lid - 0.03)) * 0.12;

  gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
}`;

/** Fine Gate Script scribbles at all angles, for the lids. */
function scribbles(lines: string[]) {
  const S = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = "rgba(40, 44, 52, 0.5)";
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 22; i++) {
    ctx.save();
    ctx.translate(rand() * S, rand() * S);
    ctx.rotate((rand() - 0.5) * 1.6);
    ctx.font = `${14 + rand() * 18}px "Gate Script"`;
    ctx.fillText(lines[i % lines.length], 0, 0);
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** [inner w, inner h, outer w, outer h, z, bend] for each fold, front to back. */
const FOLDS: [number, number, number, number, number, number][] = [
  [OPENING.w, OPENING.h, 1.95, 1.2, 1.3, 0.45],
  [1.8, 1.05, 2.4, 1.55, 1.08, 0.6],
  [2.2, 1.4, 2.8, 1.9, 0.86, 0.8],
];

/**
 * One fold of a lid: a thick, soft-edged crescent between two pointed arcs, joined by flat edges
 * along y = 0 where the upper and lower lid meet. Bent back to wrap the ball, with faint creases.
 */
function fold(w: number, h: number, W: number, H: number, bend: number, seed: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-W, 0);
  shape.quadraticCurveTo(0, 2 * H, W, 0);
  shape.lineTo(w, 0);
  shape.quadraticCurveTo(0, 2 * h, -w, 0);
  shape.lineTo(-W, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.26,
    bevelSize: BEVEL,
    bevelSegments: 8,
    curveSegments: 72,
  });
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const wrap = bend * ((x / W) ** 2 * 0.9 + (y / (2.2 * H)) ** 2);
    const crease = 0.05 * Math.sin(x * 3.1 + seed) * Math.cos(y * 2.6 + seed * 2);
    pos.setZ(i, pos.getZ(i) - wrap + crease);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createEye(lines: string[], sun: THREE.Vector3) {
  const group = new THREE.Group(); // turns a little toward the cursor
  const uniforms = {
    uToEye: { value: new THREE.Matrix4() },
    uSun: { value: sun.clone().normalize() },
    uOpening: { value: new THREE.Vector2(OPENING.w - BEVEL, OPENING.h - BEVEL) },
  };
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 96),
    new THREE.ShaderMaterial({ uniforms, vertexShader: BALL_VERTEX, fragmentShader: BALL_FRAGMENT }),
  );
  ball.scale.setScalar(1.45); // wider than the opening, so no gap shows at its corners
  ball.position.z = -0.35;
  ball.onBeforeRender = () => uniforms.uToEye.value.copy(group.matrixWorld).invert();
  group.add(ball);

  const map = scribbles(lines);
  map.repeat.set(0.22, 0.22);
  const material = new THREE.MeshPhysicalMaterial({
    map,
    roughness: 0.72,
    sheen: 0.6,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xffffff),
  });
  // Upper and lower lids, each a stack of folds stepping back and out, every fold turned slightly.
  // All sit in front of the ball, so it never cuts through a fold's inner wall.
  FOLDS.forEach(([w, h, W, H, z, bend], i) => {
    for (const side of [1, -1]) {
      const lower = side < 0;
      const k = lower ? 0.85 : 1; // the lower lid is a little shallower
      const mesh = new THREE.Mesh(fold(w, h, W, H * k, bend, i * 1.7 + (lower ? 4 : 0)), material);
      mesh.scale.y = side;
      mesh.position.z = z - (lower ? 0.03 : 0);
      mesh.rotation.z = (i % 2 ? -1 : 1) * 0.025 * i * side;
      group.add(mesh);
    }
  });
  return { group, ball };
}
