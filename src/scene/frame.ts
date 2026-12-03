import * as THREE from "three";
import { createClouds } from "./clouds";
import { quality } from "./quality";
import { tune } from "./tune";
import { createWarp, lens } from "./warp";

/**
 * How a frame is put together: the sky drawn small into its own target (soft clouds need neither full resolution nor
 * MSAA), the scene laid over it, then the warp to the screen. Adds the sky to `scene` as its background quad, so light
 * added onto the sky (the Halo) still lands on it. `eyeSize` is the Eye's half-width, where the lens starts.
 */
export function createFrame(renderer: THREE.WebGLRenderer, scene: THREE.Scene, eyeSize: number) {
  const clouds = createClouds();
  const sky = new THREE.Scene().add(clouds.mesh);
  const skyTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.msaa });
  const warp = createWarp(sceneTarget);
  const flat = new THREE.Camera();

  const background = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { tSky: { value: skyTarget.texture } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }",
      fragmentShader: "uniform sampler2D tSky; varying vec2 vUv; void main() { gl_FragColor = texture2D(tSky, vUv); }",
      depthWrite: false,
      depthTest: false,
    }),
  );
  background.frustumCulled = false;
  background.renderOrder = -1;
  scene.add(background);

  const size = new THREE.Vector2(), skySize = new THREE.Vector2();
  return {
    /** Draws one frame of `scene` seen by `camera`, `time` seconds in. */
    render(camera: THREE.PerspectiveCamera, time: number) {
      renderer.getDrawingBufferSize(size);
      sceneTarget.setSize(size.x, size.y); // no-op unless the canvas changed
      skySize.set(Math.max(1, Math.round(size.x * quality.skyScale)), Math.max(1, Math.round(size.y * quality.skyScale)));
      skyTarget.setSize(skySize.x, skySize.y);

      lens.uLensAspect.value = camera.aspect;
      lens.uLensRadius.value = eyeSize / (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      lens.uLensTime.value = time;
      lens.uLensStrength.value = tune.warp;
      clouds.uniforms.uRes.value.copy(skySize);
      clouds.uniforms.uTime.value = time;
      clouds.uniforms.uDensity.value = tune.clouds;
      clouds.uniforms.uOctaves.value = quality.cloudOctaves;
      warp.uniforms.uFringe.value = tune.fringeOn ? tune.fringe : 0;

      renderer.setRenderTarget(skyTarget);
      renderer.render(sky, flat);
      renderer.setRenderTarget(sceneTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(warp.scene, warp.camera);
    },
    dispose() {
      skyTarget.dispose();
      sceneTarget.dispose();
    },
  };
}
