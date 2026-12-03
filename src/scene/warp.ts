import * as THREE from "three";

// The final pass: the rendered scene, bent in a ring round the eye as if space sagged there,
// with a slight colour fringe and a slow pulse running outward.
const FRAGMENT = /* glsl */ `
uniform sampler2D tScene;
uniform float uAspect, uRadius, uTime, uStrength;
varying vec2 vUv;
void main() {
  vec2 d = vUv - 0.5;
  d.x *= uAspect;
  float r = length(d);
  float x = r / uRadius; // 1 at the edge of the eye
  float ring = smoothstep(0.75, 1.15, x) * (1.0 - smoothstep(1.3, 2.9, x));
  float pulse = 0.7 + 0.3 * sin(uTime * 1.1 - x * 5.0);
  float k = ring * pulse * 0.045 * uStrength * uRadius;
  vec2 off = (r > 0.0 ? d / r : vec2(0.0)) * k;
  off.x /= uAspect;
  vec3 col = vec3(
    texture2D(tScene, vUv - off * 1.12).r,
    texture2D(tScene, vUv - off).g,
    texture2D(tScene, vUv - off * 0.88).b
  );
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createWarp(target: THREE.WebGLRenderTarget) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: target.texture },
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
