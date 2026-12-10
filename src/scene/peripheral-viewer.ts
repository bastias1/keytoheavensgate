import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { type Box3Bounds, computeModelFraming, shouldAutoRotate } from "@/lib/peripherals";

const FOV = 36;
const TURNTABLE_RAD_PER_SEC = 0.32;

const TEXTURE_KEYS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
  "emissiveMap",
  "alphaMap",
  "bumpMap",
  "lightMap",
  "displacementMap",
  "clearcoatMap",
  "clearcoatRoughnessMap",
  "clearcoatNormalMap",
] as const;

function disposeMaterial(mat: THREE.Material) {
  const rec = mat as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const tex = rec[key];
    if (tex instanceof THREE.Texture) tex.dispose();
  }
  mat.dispose();
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        for (const mat of obj.material) disposeMaterial(mat);
      } else if (obj.material) {
        disposeMaterial(obj.material);
      }
    }
  });
}

export interface PeripheralViewerCallbacks {
  onReady(): void;
  onFallback(): void;
}

/**
 * Mounts an on-demand Three.js GLB stage on `canvas` with neutral studio lighting, soft ground shadow,
 * automatic bounding-box framing, damped 360° orbit, and reduced-motion-aware idle turntable rotation.
 * Falls back silently via `onFallback` if WebGL is unavailable/software-only or loading fails.
 */
export function startPeripheralViewer(
  canvas: HTMLCanvasElement,
  modelUrl: string,
  callbacks: PeripheralViewerCallbacks,
): () => void {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: true,
    });
  } catch {
    callbacks.onFallback();
    return () => {};
  }

  let disposed = false;
  let isReady = false;
  let isDragging = false;
  let hasInteracted = false;
  let modelBounds: Box3Bounds | null = null;
  let raf = 0;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.65;

  // Bright, neutral studio lighting matching Heavensgate's light sky/white palette.
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8e6f0, 1.35);
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
  keyLight.position.set(3.2, 5.4, 3.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  Object.assign(keyLight.shadow.camera, {
    left: -2.4,
    right: 2.4,
    top: 2.4,
    bottom: -2.4,
    near: 0.5,
    far: 16,
  });
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 5;

  const fillLight = new THREE.DirectionalLight(0xdcebf7, 0.85);
  fillLight.position.set(-3.4, 2.6, -3.0);
  scene.add(hemi, keyLight, fillLight);

  const shadowMat = new THREE.ShadowMaterial({ color: 0x1f2a33, opacity: 0.14 });
  const shadowGeo = new THREE.PlaneGeometry(8, 8);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.receiveShadow = true;
  shadowPlane.visible = false;
  scene.add(shadowPlane);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 50);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = Math.PI * 0.78;
  controls.target.set(0, 0, 0);

  const onControlStart = () => {
    isDragging = true;
    hasInteracted = true;
  };
  const onControlEnd = () => {
    isDragging = false;
  };
  controls.addEventListener("start", onControlStart);
  controls.addEventListener("end", onControlEnd);

  const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");

  const applyCameraFraming = (aspect: number, resetAngle: boolean) => {
    if (!modelBounds) return;
    const framing = computeModelFraming(modelBounds, FOV, aspect);
    if (resetAngle || !hasInteracted) {
      camera.position.set(framing.cameraPosition.x, framing.cameraPosition.y, framing.cameraPosition.z);
    } else {
      const dir = camera.position.clone().sub(controls.target);
      if (dir.lengthSq() > 1e-6) {
        dir.normalize().multiplyScalar(framing.cameraDistance);
        camera.position.copy(controls.target).add(dir);
      }
    }
    controls.minDistance = framing.cameraDistance * 0.99;
    controls.maxDistance = framing.cameraDistance * 1.01;
    controls.update();
  };

  const container = canvas.parentElement ?? canvas;
  const resize = () => {
    if (disposed) return;
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    applyCameraFraming(camera.aspect, false);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    canvas.removeEventListener("webglcontextlost", onContextLost);
    controls.removeEventListener("start", onControlStart);
    controls.removeEventListener("end", onControlEnd);
    controls.dispose();
    disposeObjectTree(pivot);
    shadowGeo.dispose();
    shadowMat.dispose();
    envTarget.dispose();
    pmrem.dispose();
    renderer.dispose();
  };

  const triggerFallback = () => {
    if (disposed) return;
    cleanup();
    callbacks.onFallback();
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    triggerFallback();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);

  const loader = new GLTFLoader();
  loader.load(
    modelUrl,
    (gltf) => {
      if (disposed) {
        disposeObjectTree(gltf.scene);
        return;
      }

      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

      const box = new THREE.Box3().setFromObject(gltf.scene);
      modelBounds = {
        min: { x: box.min.x, y: box.min.y, z: box.min.z },
        max: { x: box.max.x, y: box.max.y, z: box.max.z },
      };

      const framing = computeModelFraming(modelBounds, FOV, camera.aspect);
      gltf.scene.scale.setScalar(framing.scale);
      gltf.scene.position.set(framing.offset.x, framing.offset.y, framing.offset.z);
      pivot.add(gltf.scene);

      shadowPlane.position.y = framing.shadowY;
      shadowPlane.visible = true;

      applyCameraFraming(camera.aspect, true);
      renderer.render(scene, camera);

      raf = requestAnimationFrame(() => {
        if (disposed) return;
        isReady = true;
        callbacks.onReady();
        lastTime = performance.now();
        raf = requestAnimationFrame(tick);
      });
    },
    undefined,
    () => {
      triggerFallback();
    },
  );

  let lastTime = performance.now();
  const tick = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    if (document.hidden) {
      lastTime = now;
      return;
    }
    const dt = Math.max(0, Math.min(0.1, (now - lastTime) / 1000));
    lastTime = now;

    if (shouldAutoRotate({ isReady, isDragging, reducedMotion: reducedMq.matches })) {
      pivot.rotation.y += dt * TURNTABLE_RAD_PER_SEC;
    }

    controls.update();
    renderer.render(scene, camera);
  };

  return cleanup;
}
