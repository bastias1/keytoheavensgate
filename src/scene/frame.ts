import * as THREE from "three";
import { createClouds } from "./clouds";
import { quality } from "./quality";
import { tune } from "./tune";

/**
 * How a frame is put together: the sky drawn small into its own target (soft clouds need neither full resolution nor
 * MSAA), the scene laid over it, then that to the screen in sRGB. Adds the sky to `scene` as its background quad, so
 * light added onto the sky (the Halo) still lands on it.
 */
export function createFrame(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  const clouds = createClouds();
  const sky = new THREE.Scene().add(clouds.mesh);
  const skyTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.msaa });
  const flat = new THREE.Camera();
  const quad = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }",
        fragmentShader,
        depthWrite: false,
        depthTest: false,
      }),
    );
    mesh.frustumCulled = false;
    return mesh;
  };
  // The custom shaders write linear light, so the last pass converts the whole frame to sRGB.
  const output = new THREE.Scene().add(
    quad("uniform sampler2D tScene; varying vec2 vUv;\nvoid main() { gl_FragColor = texture2D(tScene, vUv);\n#include <colorspace_fragment>\n}", {
      tScene: { value: sceneTarget.texture },
    }),
  );

  const background = quad("uniform sampler2D tSky; varying vec2 vUv; void main() { gl_FragColor = texture2D(tSky, vUv); }", {
    tSky: { value: skyTarget.texture },
  });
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

      clouds.uniforms.uRes.value.copy(skySize);
      clouds.uniforms.uTime.value = time;
      clouds.uniforms.uDensity.value = tune.clouds;
      clouds.uniforms.uOctaves.value = quality.cloudOctaves;

      // Without clouds the sky is the scene's own clear colour: no sky target to draw, and no quad to lay it in.
      renderer.setClearColor(tune.background);
      background.visible = tune.cloudsOn;
      if (tune.cloudsOn) {
        renderer.setRenderTarget(skyTarget);
        renderer.render(sky, flat);
      }
      renderer.setRenderTarget(sceneTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(output, flat);
    },
    dispose() {
      skyTarget.dispose();
      sceneTarget.dispose();
    },
  };
}
