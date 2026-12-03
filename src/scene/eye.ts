import * as THREE from "three";
import { tune } from "./tune";

const BEVEL = 0.04; // how far the lid's rounded edge swells past its outline
const OPENING = { w: 1.36, h: 0.78 }; // the lid's inner almond; the ball shows through it, less BEVEL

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
uniform float uShine;
uniform vec2 uOuter;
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
  // Only the almond between the lids shows; the rest of the ball is hidden behind them, and beyond them is sky.
  if (abs(vEye.x) > uOuter.x || abs(vEye.y) > uOuter.y * (1.0 - vEye.x * vEye.x / (uOuter.x * uOuter.x))) discard;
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
  col += spec * wet * uShine;
  // The tear line: a thin bright rim of moisture along the lid edge.
  col += smoothstep(0.05, 0.0, abs(lid - 0.03)) * 0.12;

  gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), 1.0);
}`;


/** Fine skin: soft pores and faint creases, as a bump map. */
function skin() {
  const S = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(S, S);
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < S * S; i++) {
    const v = 120 + rand() * 30 + Math.sin((i % S) * 0.35 + Math.floor(i / S) * 0.12) * 12;
    img.data.set([v, v, v, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 3);
  return texture;
}

/**
 * One lid: a thin crescent between two pointed arcs, joined by flat edges along y = 0 where the upper
 * and lower lid meet. It lies on the eyeball's own surface, so turning the eye never opens a gap. The rim
 * is pink and wet, and the upper lid's edge carries a dark lash line.
 */
function lid(t: number, upper: boolean) {
  const { w, h } = OPENING;
  const W = w + t * 1.3, H = h + t;
  const shape = new THREE.Shape();
  shape.moveTo(-W, 0);
  shape.quadraticCurveTo(0, 2 * H, W, 0);
  shape.lineTo(w, 0);
  shape.quadraticCurveTo(0, 2 * h, -w, 0);
  shape.lineTo(-W, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: BEVEL,
    bevelSize: BEVEL,
    bevelSegments: 6,
    curveSegments: 72,
  });
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const rho = Math.min(Math.hypot(x, y), BALL_R * 0.95);
    pos.setZ(i, pos.getZ(i) + BALL_Z + Math.sqrt(BALL_R * BALL_R - rho * rho) + LIFT);
    const e = Math.abs(y) - h * (1 - (x * x) / (w * w)) + BEVEL; // 0 at the lid's edge, growing outward
    c.set(0xf0d2c6).lerp(WET_PINK, THREE.MathUtils.smoothstep(0.09, 0.0, e));
    if (upper) c.lerp(LASH, 0.7 * THREE.MathUtils.smoothstep(0.035, 0.0, e));
    c.toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
const BALL_R = 1.45;
const BALL_Z = -0.35;
const LIFT = 0.08; // the lid rests this far above the ball's surface
const WET_PINK = new THREE.Color(0xd9867f);
const LASH = new THREE.Color(0x2a1a1a);

export function createEye(sun: THREE.Vector3) {
  const group = new THREE.Group(); // turns a little toward the cursor
  const uniforms = {
    uToEye: { value: new THREE.Matrix4() },
    uSun: { value: sun.clone().normalize() },
    uOpening: { value: new THREE.Vector2(OPENING.w - BEVEL, OPENING.h - BEVEL) },
    uShine: { value: 1 },
    uOuter: { value: new THREE.Vector2() },
  };
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 96),
    new THREE.ShaderMaterial({ uniforms, vertexShader: BALL_VERTEX, fragmentShader: BALL_FRAGMENT }),
  );
  ball.scale.setScalar(BALL_R);
  ball.position.z = BALL_Z;
  ball.onBeforeRender = () => uniforms.uToEye.value.copy(group.matrixWorld).invert();
  group.add(ball);

  const bump = skin();
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    bumpMap: bump,
    bumpScale: 0.6,
    roughness: 0.55,
    sheen: 0.5,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xffd9cc),
  });
  const lids = [1, -1].map((side) => {
    const mesh = new THREE.Mesh(undefined, material);
    mesh.scale.y = side; // the lower lid mirrors the upper
    group.add(mesh);
    return mesh;
  });
  let built = -1;
  /** Rebuilds the lids when their thickness changes. The lower lid is a little thinner. */
  const setLid = (t: number) => {
    if (t === built) return;
    built = t;
    lids.forEach((mesh, i) => {
      mesh.geometry.dispose();
      mesh.geometry = lid(i ? t * 0.8 : t, i === 0);
    });
  };
  setLid(tune.lid);
  return {
    group,
    ball,
    update() {
      setLid(tune.lid);
      uniforms.uShine.value = tune.shine;
      const t = tune.lid * 0.8 - 0.02; // inside the thinner (lower) lid's outer edge, so neither lid shows a gap
      uniforms.uOuter.value.set(OPENING.w + t * 1.3, OPENING.h + t);
    },
  };
}
