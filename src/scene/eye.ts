import * as THREE from "three";

// The eyeball: sclera, a blue iris of radial fibres, the pupil, a wet highlight. Iris faces +z.
const BALL_VERTEX = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewW;
void main() {
  vLocal = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewW = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const BALL_FRAGMENT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vViewW;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void main() {
  vec3 n = normalize(vLocal);
  float a = acos(clamp(n.z, -1.0, 1.0)); // angle from the front
  float ang = atan(n.y, n.x);
  const float IRIS = 0.45, PUPIL = 0.15;

  vec3 col = vec3(0.96, 0.95, 0.94);
  col = mix(col, vec3(0.93, 0.82, 0.80), smoothstep(0.9, 1.6, a) * 0.6); // pinker toward the lids

  float r = a / IRIS; // 0 at the pupil's centre, 1 at the iris edge
  float fibres = noise(vec2(ang * 38.0, r * 3.0)) * 0.6 + noise(vec2(ang * 90.0, r * 9.0)) * 0.4;
  vec3 iris = mix(vec3(0.10, 0.30, 0.40), vec3(0.42, 0.66, 0.74), fibres);
  iris = mix(iris, vec3(0.62, 0.78, 0.80), smoothstep(0.55, 0.25, r) * 0.5); // paler ring round the pupil
  iris *= mix(1.0, 0.35, smoothstep(0.75, 1.0, r)); // dark limbal ring
  col = mix(col, iris, smoothstep(IRIS + 0.015, IRIS - 0.015, a));
  col = mix(col, vec3(0.02, 0.025, 0.03), smoothstep(PUPIL + 0.012, PUPIL - 0.012, a));

  vec3 N = normalize(vNormalW), V = normalize(vViewW);
  vec3 L = normalize(vec3(-0.45, 0.65, 0.6));
  float diffuse = 0.78 + 0.3 * max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 220.0) * 1.4;
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0) * 0.25;
  col = col * diffuse + spec + fresnel;
  gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0);
}`;

/** A pointed almond: two arcs meeting at (±w, 0). */
function almond(w: number, h: number, path: THREE.Path = new THREE.Shape()) {
  path.moveTo(-w, 0);
  path.quadraticCurveTo(0, 2 * h, w, 0);
  path.quadraticCurveTo(0, -2 * h, -w, 0);
  return path;
}

/** Fine Gate Script scribbles at all angles, for the lids. */
function scribbles(lines: string[]) {
  const S = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = "rgba(40, 44, 52, 0.6)";
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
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

/** A lid layer: a thick almond frame with an almond hole, bent back so it hugs the eyeball. */
function lid(w: number, h: number, hw: number, hh: number, bend: number, material: THREE.Material) {
  const shape = almond(w, h) as THREE.Shape;
  shape.holes.push(almond(hw, hh, new THREE.Path()));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.14,
    bevelSegments: 6,
    curveSegments: 64,
  });
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / w, y = pos.getY(i) / (h * 1.6);
    pos.setZ(i, pos.getZ(i) - bend * (x * x + y * y));
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

export function createEye(lines: string[]) {
  const group = new THREE.Group(); // turns a little toward the cursor
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 64),
    new THREE.ShaderMaterial({ vertexShader: BALL_VERTEX, fragmentShader: BALL_FRAGMENT }),
  );
  ball.scale.setScalar(1.45); // wider than the lid opening, so no gap shows at its corners
  ball.position.z = -0.35;
  group.add(ball);

  const map = scribbles(lines);
  map.repeat.set(0.22, 0.22);
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, map, roughness: 0.62, metalness: 0 });
  // Inner lids frame the ball; the outer fold sits behind, larger and slightly turned.
  // Both sit in front of the ball, so it never cuts through a lid's inner wall (a ragged edge).
  const inner = lid(2.1, 1.15, 1.42, 0.74, 0.55, material);
  inner.position.z = 1.3;
  const outer = lid(2.9, 1.7, 2.0, 1.08, 0.8, material);
  outer.position.z = 0.95;
  outer.rotation.z = 0.06;
  group.add(inner, outer);
  return { group, ball };
}
