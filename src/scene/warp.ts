import * as THREE from "three";

// The warp: lensing like a black hole's. What lies behind the eye is deflected toward it, so the sky behind swells
// away from the eye, strongest close in and fading slowly with distance. Nothing in front of the eye is touched.
// The bands bend in their vertices (by how far behind the eye each vertex lies), the clouds by looking up where
// pushed content lands; both use `lensPush`, so they agree. The eye is never moved.
export const lens = {
  uLensAspect: { value: 1 },
  uLensRadius: { value: 0.2 }, // the eye's half-width, in screen heights
  uLensTime: { value: 0 },
  uLensStrength: { value: 1 },
};

/** `lensPush(p)`: where content at `p` (screen heights from the centre, x scaled by the aspect) is pushed to. */
export const LENS_GLSL = /* glsl */ `
uniform float uLensAspect, uLensRadius, uLensTime, uLensStrength;
vec2 lensPush(vec2 p) {
  float r = length(p);
  float x = r / uLensRadius; // 1 at the edge of the eye
  // A softened point lens: no singularity, a peak near the eye, a 1/x tail, and a slow pulse.
  float pull = 0.25 * uLensStrength * (0.92 + 0.08 * sin(uLensTime * 0.9)) * x / (x * x + 0.64);
  return r > 0.0 ? p / r * pull * uLensRadius : vec2(0.0);
}`;

/** The final pass: the rendered scene to the screen, in sRGB. */
export function createWarp(target: THREE.WebGLRenderTarget) {
  const material = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: target.texture } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D tScene; varying vec2 vUv;
void main() {
  gl_FragColor = vec4(texture2D(tScene, vUv).rgb, 1.0);
  #include <colorspace_fragment>
}`,
    depthTest: false,
    depthWrite: false,
  });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  return { scene, camera: new THREE.Camera() };
}
