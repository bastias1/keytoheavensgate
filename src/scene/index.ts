import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createBands } from "./bands";
import { createClouds } from "./clouds";
import { createEye } from "./eye";
import { openPanel } from "./panel";
import { createQuery } from "./query";
import { TIERS, createWatchdog, quality, settleTier } from "./quality";
import { tune } from "./tune";
import { createWarp, lens } from "./warp";

const FOV = 40;
const EXTENT = 5.6; // half the ophanim's size with the outer band, kept on screen at any aspect
const EYE_SIZE = 2.4; // the eye's half-width, where the warp ring starts
const IDLE_MS = 3000;

/**
 * Starts the scene on `canvas`, once Gate Script has loaded (the carvings are drawn with it): the Front Page's, or with
 * `lost` the Lost Page's, its Query in place of the Eye and its own lines on the Bands.
 * `restart` starts it again from scratch; the `?tune` panel calls it when a value the scene is built with changes.
 * Returns a stop function, or null when WebGL is missing or software-only.
 */
export function startScene(canvas: HTMLCanvasElement, lost: boolean, restart: () => void) {
  settleTier();
  if (lost) tune.innerOn = false; // the user's Lost Page look has no inner bands; the Front Page keeps them
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, failIfMajorPerformanceCaveat: true });
  } catch {
    return null;
  }

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-4, 6, 5);
  // Soft shadows give the lids and the bands their depth.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // three r187 dropped PCFSoftShadowMap; PCF with a radius is soft
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
  Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 25 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = (4 * quality.shadowSize) / TIERS.full.shadowSize; // in shadow-map texels, so a smaller map stays as soft
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xb8c8d8, 1.1));

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const clouds = createClouds();
  const eye = createEye(sun.position);
  const bands = createBands(lost);
  const query = lost ? createQuery() : null;
  scene.add(clouds.mesh, eye.group, eye.halo, bands.group);
  if (query) scene.add(query.group);
  eye.group.visible = !query; // on the Lost Page the Query stands in for the Eye; its Halo stays
  for (const g of [eye.group, bands.group, ...(query ? [query.group] : [])])
    g.traverse((o) => {
      if (o instanceof THREE.Mesh && o !== eye.ball) o.castShadow = o.receiveShadow = true;
    });

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.msaa });
  const warp = createWarp(target);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = new THREE.Vector2(); // where the eye wants to look, -1..1 on each axis
  const look = new THREE.Vector2(); // where it looks now, eased toward `pointer`
  let lastMove = -Infinity;
  let watchdog = createWatchdog();
  let limit = Infinity; // the pixel density the watchdog allows
  const density = () => Math.min(devicePixelRatio, quality.pixelDensity, limit);

  const resize = () => {
    const dpr = (quality.density = density());
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    target.setSize(Math.round(w * dpr), Math.round(h * dpr));
    camera.aspect = w / h;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.position.z = EXTENT / (half * Math.min(1, camera.aspect));
    camera.updateProjectionMatrix();
    clouds.uniforms.uRes.value.set(w * dpr, h * dpr);
    lens.uLensAspect.value = camera.aspect;
    lens.uLensRadius.value = EYE_SIZE / (2 * camera.position.z * half);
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
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); // the first frame's timestamp can predate `last`
    last = now;
    if (!still.matches) time += dt;
    if (quality.watchdog) limit = watchdog.step(dt, quality.density);
    else [limit, watchdog] = [Infinity, createWatchdog()]; // turned back on, it starts afresh
    if (density() !== quality.density) resize();

    // Idle: the eye drifts on its own, except under reduced motion. (It still follows the cursor then; the visitor moves it.)
    const want = !still.matches && now - lastMove > IDLE_MS
      ? new THREE.Vector2(Math.sin(now * 0.0003) * 0.6, Math.sin(now * 0.00023 + 1) * 0.35)
      : pointer;
    look.lerp(want, 1 - Math.exp(-dt / 0.18));
    eye.ball.rotation.set(-look.y * 0.32, look.x * 0.5, 0);
    eye.group.rotation.set(-look.y * 0.12, look.x * 0.18, 0);

    eye.update(still.matches ? 0 : dt, time);
    if (query) {
      // The Query turns toward the cursor as the lids do.
      query.group.rotation.x = eye.group.rotation.x;
      query.group.rotation.y = eye.group.rotation.y;
      query.update(still.matches ? 0 : dt, time, still.matches);
    }
    bands.update(still.matches ? 0 : dt);
    clouds.uniforms.uTime.value = time;
    clouds.uniforms.uDensity.value = tune.clouds;
    clouds.uniforms.uOctaves.value = quality.cloudOctaves;
    lens.uLensTime.value = time;
    lens.uLensStrength.value = tune.warp;
    warp.uniforms.uFringe.value = tune.fringeOn ? tune.fringe : 0;

    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(warp.scene, warp.camera);
  };

  let panel: { destroy(): void } | null = null;
  let stopped = false;
  openPanel(lost, restart).then((p) => (stopped ? p?.destroy() : (panel = p)));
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
    target.dispose();
    pmrem.dispose();
    renderer.dispose();
  };
}
