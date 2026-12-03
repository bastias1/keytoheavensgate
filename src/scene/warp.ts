import * as THREE from "three";

// The final pass: the rendered scene, bent in a ring round the eye as if space sagged there,
// with a slight colour fringe and a slow pulse running outward. Only what lies behind the eye bends: anything
// in front of it (uPlane, a world z) stays straight, so the warp seems to sit on the eye itself.
const FRAGMENT = /* glsl */ `
#include <packing>
uniform sampler2D tScene, tDepth;
uniform float uNear, uFar, uCamZ, uPlane;
// 1 for what lies behind the eye, 0 well in front of it, easing between so a band crossing the plane bends gradually.
float behind(vec2 uv) {
  float z = uCamZ + perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar);
  return 1.0 - smoothstep(uPlane - 0.6, uPlane + 0.6, z);
}
uniform float uAspect, uRadius, uTime, uStrength;
varying vec2 vUv;
// How far the content at uv is pushed out of place: a ring round the eye, scaled by how far behind the eye it lies.
vec2 push(vec2 uv) {
  vec2 d = uv - 0.5;
  d.x *= uAspect;
  float r = length(d);
  float x = r / uRadius; // 1 at the edge of the eye
  float ring = smoothstep(0.75, 1.15, x) * (1.0 - smoothstep(1.3, 2.9, x));
  float pulse = 0.7 + 0.3 * sin(uTime * 1.1 - x * 5.0);
  vec2 o = (r > 0.0 ? d / r : vec2(0.0)) * ring * pulse * 0.045 * uStrength * uRadius;
  o.x /= uAspect;
  return o * behind(uv);
}
void main() {
  // Each pixel looks for the content that lands on it once pushed, not at the push at its own spot (that would
  // copy a band into the clear space beside it): a few rounds of guessing, each from the last.
  vec2 s = vUv;
  for (int i = 0; i < 4; i++) s = vUv - push(s);
  vec2 off = vUv - s;
  vec3 col = vec3(
    texture2D(tScene, vUv - off * 1.12).r,
    texture2D(tScene, s).g,
    texture2D(tScene, vUv - off * 0.88).b
  );
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createWarp(target: THREE.WebGLRenderTarget) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: target.texture },
      tDepth: { value: target.depthTexture },
      uNear: { value: 0.1 },
      uFar: { value: 100 },
      uCamZ: { value: 10 },
      uPlane: { value: 0.6 },
      uAspect: { value: 1 },
      uRadius: { value: 0.2 },
      uTime: { value: 0 },
      uStrength: { value: 1 },
    },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  return { scene, camera: new THREE.Camera(), uniforms: material.uniforms };
}
