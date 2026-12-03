import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createBands } from "./bands";
import { createClouds } from "./clouds";
import { createEye } from "./eye";
import { openPanel } from "./panel";
import { tune } from "./tune";
import { createWarp } from "./warp";

const FOV = 40;
const EXTENT = 5.6; // half the ophanim's size with the outer band, kept on screen at any aspect
const EYE_SIZE = 2.4; // the eye's half-width, where the warp ring starts
const IDLE_MS = 3000;

/**
 * Starts the Front Page scene on `canvas`, once Gate Script has loaded (the carvings are drawn with it).
 * Returns a stop function, or null when WebGL is missing or software-only.
 */
export function startScene(canvas: HTMLCanvasElement) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, failIfMajorPerformanceCaveat: true });
  } catch {
    return null;
  }

  renderer.setClearAlpha(0); // the front layer must start transparent (the default is opaque without `alpha`)
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-4, 6, 5);
  // Soft shadows give the lids and the bands their depth.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 25 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xb8c8d8, 1.1));

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const clouds = createClouds();
  const eye = createEye(sun.position);
  const bands = createBands();
  scene.add(clouds.mesh, eye.group, bands.group);
  for (const g of [eye.group, bands.group])
    g.traverse((o) => {
      if (o instanceof THREE.Mesh && o !== eye.ball) o.castShadow = o.receiveShadow = true;
    });

  // Two layers, split at the eye: what lies behind it (to be warped) and what lies in front (left alone).
  const layer = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const back = layer(), front = layer();
  const warp = createWarp(back, front);
  renderer.localClippingEnabled = true;
  const split = 0.6; // world z of the cut; the lids and the ball sit behind it, but belong to the front layer
  const overlap = 1; // the back reaches this far past the cut, hidden under the front, so the bend never opens a gap
  const keepBack = [new THREE.Plane(new THREE.Vector3(0, 0, -1), split + overlap)];
  const keepFront = [new THREE.Plane(new THREE.Vector3(0, 0, 1), -split)];
  const bandMaterials = new Set<THREE.Material>();
  bands.group.traverse((o) => o instanceof THREE.Mesh && bandMaterials.add(o.material));
  const draw = (target: THREE.WebGLRenderTarget, planes: THREE.Plane[], eyeShown: boolean) => {
    for (const m of bandMaterials) m.clippingPlanes = planes;
    eye.group.visible = eyeShown;
    clouds.mesh.visible = !eyeShown;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  };

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = new THREE.Vector2(); // where the eye wants to look, -1..1 on each axis
  const look = new THREE.Vector2(); // where it looks now, eased toward `pointer`
  let lastMove = -Infinity;

  const resize = () => {
    const dpr = Math.min(devicePixelRatio, 1.5);
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    for (const t of [back, front]) t.setSize(Math.round(w * dpr), Math.round(h * dpr));
    camera.aspect = w / h;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.position.z = EXTENT / (half * Math.min(1, camera.aspect));
    camera.updateProjectionMatrix();
    clouds.uniforms.uRes.value.set(w * dpr, h * dpr);
    warp.uniforms.uAspect.value = camera.aspect;
    warp.uniforms.uRadius.value = EYE_SIZE / (2 * camera.position.z * half);
  };
  const onPointer = (e: PointerEvent) => {
    // A mouse is followed as it moves; on a touch screen the eye looks toward the last tap.
    if (e.pointerType !== "mouse" && e.type === "pointermove") return;
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    lastMove = performance.now();
  };

  let time = 0, last = performance.now(), frame = 0;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!still.matches) time += dt;

    // Idle: the eye drifts on its own. (It still follows the cursor under reduced motion; the visitor moves it.)
    const want = now - lastMove > IDLE_MS
      ? new THREE.Vector2(Math.sin(now * 0.0003) * 0.6, Math.sin(now * 0.00023 + 1) * 0.35)
      : pointer;
    look.lerp(want, 1 - Math.exp(-dt / 0.18));
    eye.ball.rotation.set(-look.y * 0.32, look.x * 0.5, 0);
    eye.group.rotation.set(-look.y * 0.12, look.x * 0.18, 0);

    eye.update();
    bands.update(still.matches ? 0 : dt);
    clouds.uniforms.uTime.value = time;
    clouds.uniforms.uDensity.value = tune.clouds;
    warp.uniforms.uTime.value = time;
    warp.uniforms.uStrength.value = tune.warp;

    draw(back, keepBack, false);
    draw(front, keepFront, true);
    renderer.setRenderTarget(null);
    renderer.render(warp.scene, warp.camera);
  };

  let panel: { destroy(): void } | null = null;
  let stopped = false;
  openPanel().then((p) => (stopped ? p?.destroy() : (panel = p)));
  resize();
  frame = requestAnimationFrame(tick);
  addEventListener("resize", resize);
  addEventListener("pointermove", onPointer, { passive: true });
  addEventListener("pointerdown", onPointer, { passive: true });
  return () => {
    stopped = true;
    panel?.destroy();
    cancelAnimationFrame(frame);
    removeEventListener("resize", resize);
    removeEventListener("pointermove", onPointer);
    removeEventListener("pointerdown", onPointer);
    back.dispose();
    front.dispose();
    pmrem.dispose();
    renderer.dispose();
  };
}
