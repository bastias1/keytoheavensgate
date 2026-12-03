import * as THREE from "three";
import { createBlink } from "./blink";
import { tune } from "./tune";

const OPENING = { w: 1.36, h: 0.78 }; // the lid's inner almond; the ball shows through it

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
uniform vec2 uLids; // the lids' edges at the centre: the upper one's height, the lower one's (they move as the eye blinks)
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
  float q = 1.0 - (vEye.x * vEye.x) / (uOpening.x * uOpening.x);
  float lid = min(uLids.x * q - vEye.y, vEye.y - uLids.y * q);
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

const BALL_R = 1.45;
const BALL_Z = -0.35;
const WET_PINK = new THREE.Color(0xd9867f);
const LASH = new THREE.Color(0x2a1a1a);
const { lerp, smoothstep } = THREE.MathUtils;

/**
 * A point on a lid `t` thick whose edge stands `e` above the centre (less while it blinks). `u` runs along the lid,
 * -1 to 1 corner to corner; `v` across it, 0 at the edge to 1 at the outer border. The lid lies on the eyeball's own
 * surface, so turning the eye never opens a gap, with a rounded edge that eases back out.
 */
function onLid(t: number, e: number, u: number, v: number): [number, number, number] {
  const { w, h } = OPENING;
  const q = 1 - u * u;
  const x = lerp(w, w + t * 1.3, v) * u;
  const y = lerp(e, h + t, v) * q;
  // Follow the ball, easing off just inside the corners so the lid flattens without a kink.
  const rho = Math.hypot(x, y);
  const rc = rho < 1.2 ? rho : 1.2 + 0.18 * Math.tanh((rho - 1.2) / 0.18);
  const swell = 0.015 + 0.06 * Math.sin(Math.min(v / 0.3, 1) * Math.PI / 2);
  return [x, y, BALL_Z + Math.sqrt(BALL_R * BALL_R - rc * rc) + swell * (1 - 0.6 * smoothstep(v, 0.7, 1))];
}

/**
 * One lid: a thin crescent between two pointed arcs, meeting the other lid at the corners. It is a fine grid
 * (columns along the lid, rows across it), so no long flat triangles show. The rim is pink and wet, and the upper
 * lid's edge carries a dark lash line.
 */
function lid(t: number, e: number, upper: boolean) {
  const COLS = 192, ROWS = 14;
  const positions: number[] = [], colors: number[] = [], index: number[] = [];
  const c = new THREE.Color();
  for (let j = 0; j <= ROWS; j++) {
    const v = j / ROWS;
    for (let i = 0; i <= COLS; i++) {
      positions.push(...onLid(t, e, (i / COLS) * 2 - 1, v));
      c.set(0xf0d2c6).lerp(WET_PINK, 1 - smoothstep(v, 0.02, 0.3));
      if (upper) c.lerp(LASH, 0.7 * (1 - smoothstep(v, 0.01, 0.14)));
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const a = j * (COLS + 1) + i, b = a + 1, d = a + COLS + 1, f = d + 1;
      index.push(a, b, f, a, f, d);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(positions.filter((_, k) => k % 3 < 2), 2)); // for the skin bump
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// The Halo, in two layers that share a colour and breathe with the warp. Behind the eye: soft light, wider than
// tall, a bright core and a long faint tail. In front (`uFront` 1): a band of light over the lids and a faint veil
// over the eye, so the light seems to wrap round it. 1 in `d` is about the lids' outer border.
const HALO_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength, uTime, uFront;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 4.0;
  float r = length(p);
  p.y *= 1.7;
  float d = length(p) / 0.79;
  float g = uFront > 0.5
    ? exp(-pow((d - 0.9) / 0.25, 2.0)) + 0.25 * smoothstep(1.0, 0.0, d)
    : exp(-d * d * 0.75) + 0.35 * exp(-d * 1.1);
  g *= (0.88 + 0.12 * sin(uTime * 0.9)) * smoothstep(2.0, 1.5, r);
  gl_FragColor = vec4(uColor * g * uStrength, 1.0);
}`;

/** One layer of the Halo: a square of additive light facing the viewer. */
function haloLayer(front: boolean) {
  const uniforms = { uColor: { value: new THREE.Color() }, uStrength: { value: 1 }, uTime: { value: 0 }, uFront: { value: front ? 1 : 0 } };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: HALO_FRAGMENT,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  mesh.position.z = front ? BALL_Z + BALL_R + 0.2 : BALL_Z - BALL_R - 0.1; // just in front of the lids, or just behind the ball
  return { mesh, uniforms };
}

export function createEye(sun: THREE.Vector3) {
  const group = new THREE.Group(); // turns a little toward the cursor
  const uniforms = {
    uToEye: { value: new THREE.Matrix4() },
    uSun: { value: sun.clone().normalize() },
    uOpening: { value: new THREE.Vector2(OPENING.w, OPENING.h) },
    uLids: { value: new THREE.Vector2(OPENING.h, -OPENING.h) },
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

  // Not in `group`: the Halo neither turns with the eye nor casts a shadow.
  const behind = haloLayer(false), over = haloLayer(true);
  const halo = new THREE.Group().add(behind.mesh, over.mesh);

  const blink = createBlink();
  let built = "";
  return {
    group,
    ball,
    halo,
    /** `dt` is zero under reduced motion, which stops the blinking. */
    update(dt: number, time: number) {
      // Blinking: the lids close toward a line just below the centre, overlapping a little there so no slit shows.
      const shutBy = tune.blinkOn && dt > 0 ? blink.step(dt, tune.blinkRate) : 0;
      const meet = -0.25 * OPENING.h;
      const top = lerp(OPENING.h, meet - 0.02, shutBy), bottom = lerp(-OPENING.h, meet + 0.02, shutBy);
      uniforms.uLids.value.set(top, bottom);
      // The lids are rebuilt only when their thickness or edges change. The lower lid is a little thinner.
      const key = [tune.lid, top, bottom].join();
      if (key !== built) {
        built = key;
        lids.forEach((mesh, i) => {
          mesh.geometry.dispose();
          mesh.geometry = lid(i ? tune.lid * 0.8 : tune.lid, i ? -bottom : top, i === 0);
        });
      }
      uniforms.uShine.value = tune.shine;
      const t = tune.lid * 0.8 - 0.02; // inside the thinner (lower) lid's outer edge, so neither lid shows a gap
      uniforms.uOuter.value.set(OPENING.w + t * 1.3, OPENING.h + t);
      behind.mesh.visible = tune.haloOn;
      over.mesh.visible = tune.haloOverOn;
      behind.mesh.scale.set(tune.haloSize, tune.haloSize, 1); // the layer over the eye keeps to the lids
      for (const [layer, strength] of [[behind, tune.halo], [over, tune.haloOver]] as const) {
        layer.uniforms.uColor.value.set(tune.glowColor);
        layer.uniforms.uStrength.value = strength;
        layer.uniforms.uTime.value = time;
      }
    },
  };
}
