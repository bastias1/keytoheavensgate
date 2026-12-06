import * as THREE from "three";

// Inside the clouds: layers of soft cumulus that swell past the viewer, the site's blue in the gaps.
// Drawn small into the sky's own target, which the scene shows as its background (frame.ts).
const FRAGMENT = /* glsl */ `
uniform vec2 uRes;
uniform float uTime, uDensity, uSurge, uSurgeTime;
uniform int uOctaves; // the device's budget for noise layers (quality.ts)

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 8; i++) { // 8: the most octaves the ?tune slider offers
    if (i >= uOctaves) break;
    v += a * noise(p);
    p = r * p * 2.03 + 11.0;
    a *= 0.5;
  }
  return v;
}

const int LAYERS = 5;

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  // The site's sky, deep blue above to pale at the bottom, seen through the gaps.
  vec3 col = mix(vec3(0.96, 0.975, 0.985), mix(vec3(0.66, 0.82, 0.92), vec3(0.45, 0.70, 0.86), smoothstep(0.0, 0.5, p.y)), smoothstep(-0.5, 0.2, p.y));
  float surge = clamp(uSurge, 0.0, 2.0);
  float surge01 = clamp(uSurge, 0.0, 1.0);
  // As the cloud surge builds (way L), blue sky gaps wash toward radiant cloud-white.
  col = mix(col, vec3(1.0), surge01 * 0.85);
  float t = uTime * 0.018 + uSurgeTime;
  float density = uDensity + surge * 1.1;
  for (int i = 0; i < LAYERS; i++) {
    float fi = float(i);
    // Each layer starts far and small, swells toward the viewer, and fades before it would fill the screen.
    float f = fract(t + fi / float(LAYERS));
    vec2 q = p * mix(3.2, 0.55, f) + vec2(fi * 7.3, fi * 3.1) + vec2(uTime * 0.01, 0.0);
    float d = fbm(q);
    float cover = smoothstep(0.36, 0.62, d + (density - 1.0) * 0.12);
    // Light from above-left: a cloud is brighter where its density falls away toward the light.
    float lit = clamp(0.55 + (d - fbm(q + vec2(-0.06, 0.09))) * 6.0, 0.0, 1.0);
    vec3 cloud = mix(vec3(0.70, 0.76, 0.84), vec3(1.0), mix(lit, 1.0, surge01 * 0.55));
    cloud = mix(cloud, vec3(0.97, 0.98, 1.0), 1.0 - f); // far layers wash into haze
    float a = cover * smoothstep(0.0, 0.25, f) * smoothstep(1.0, 0.7, f);
    col = mix(col, cloud, a);
  }
  col = mix(col, vec3(1.0), surge01 * surge01 * 0.5);
  gl_FragColor = vec4(pow(col, vec3(2.2)), 1.0); // the scene renders in linear light
}`;

export function createClouds() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uRes: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uDensity: { value: 1 },
      uOctaves: { value: 5 },
      uSurge: { value: 0 },
      uSurgeTime: { value: 0 },
    },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: FRAGMENT,
    depthWrite: false,
    depthTest: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, uniforms: material.uniforms };
}
