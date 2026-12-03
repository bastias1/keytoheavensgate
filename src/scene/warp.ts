import * as THREE from "three";

// The final pass. The scene arrives in two layers: the back (clouds and the far halves of the bands) and the
// front (the eye and the near halves, on transparent). The back is bent as a black hole bends the sky behind it:
// light is deflected toward the eye, so the background swells away from it, strongest close in and fading slowly
// with distance. The front is laid over it untouched, so the warp seems to sit on the eye.
const FRAGMENT = /* glsl */ `
uniform sampler2D tBack, tFront;
uniform float uAspect, uRadius, uTime, uStrength;
varying vec2 vUv;
// The back layer's colour as seen through the lens; \`fringe\` bends each colour a little differently.
vec3 lensed(vec2 uv, float fringe) {
  vec2 d = uv - 0.5;
  d.x *= uAspect;
  float x = length(d) / uRadius; // 1 at the edge of the eye
  // Deflection toward the eye, softened so it has no singularity: it peaks near the eye and tails off as 1/x.
  float pull = 0.25 * uStrength * (0.92 + 0.08 * sin(uTime * 0.9)) * x / (x * x + 0.64) * fringe;
  vec2 src = x > 0.0 ? uv - (d / (x * uRadius)) * pull * uRadius * vec2(1.0 / uAspect, 1.0) : uv;
  return texture2D(tBack, src).rgb;
}
void main() {
  vec3 back = vec3(lensed(vUv, 1.04).r, lensed(vUv, 1.0).g, lensed(vUv, 0.96).b);
  vec4 front = texture2D(tFront, vUv);
  gl_FragColor = vec4(front.rgb + back * (1.0 - front.a), 1.0); // the front is premultiplied
  #include <colorspace_fragment>
}`;

export function createWarp(back: THREE.WebGLRenderTarget, front: THREE.WebGLRenderTarget) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tBack: { value: back.texture },
      tFront: { value: front.texture },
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
