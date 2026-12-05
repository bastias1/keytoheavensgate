import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createBands } from "./bands";
import { WORDS } from "./echo";
import { createEye } from "./eye";
import { createFrame } from "./frame";
import { openPanel } from "./panel";
import { createQuery } from "./query";
import { TIERS, createWatchdog, quality, settleTier } from "./quality";
import { tune } from "./tune";
import { ramp, way, wayNow } from "./way";

const FOV = 40;
const EXTENT = 5.6; // half the ophanim's size with the outer band, kept on screen at any aspect
const IDLE_MS = 3000;
const FRAME_MS = 12; // the shortest gap between drawn frames: about 80 fps at most, so 120 and 144 Hz screens draw half as often

/**
 * Starts the scene on `canvas`, once Gate Script has loaded (the carvings are drawn with it): the Front Page's, or with
 * `lost` the Lost Page's, its Query in place of the Eye and its own lines on the Bands.
 * `restart` starts it again from scratch; the `?tune` panel calls it when a value the scene is built with changes.
 * Returns a stop function, or null when WebGL is missing or software-only.
 */
// The user's Lost Page look has no inner bands, so four outer ones carry the Menu's words. `front` keeps the Front
// Page's values while the Lost Page's stand in, for a trip back to `/` without a reload.
const LOST = { innerOn: false, bands: WORDS.length };
let front: typeof LOST | null = null;

export function startScene(canvas: HTMLCanvasElement, lost: boolean, restart: () => void) {
  settleTier();
  if (lost) {
    front ??= { innerOn: tune.innerOn, bands: tune.bands };
    Object.assign(tune, LOST);
  } else if (front) {
    Object.assign(tune, front);
    front = null;
  }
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
  // Soft shadows give the Eye and the bands their depth.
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
  const eye = createEye();
  const bands = createBands(lost);
  const query = lost ? createQuery() : null;
  scene.add(eye.group, eye.halo, bands.group);
  if (query) scene.add(query.group);
  eye.group.visible = !query; // on the Lost Page the Query stands in for the Eye; its Halo stays
  for (const g of [eye.group, bands.group, ...(query ? [query.group] : [])])
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });

  const frame = createFrame(renderer, scene);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = new THREE.Vector2(); // where the eye wants to look, -1..1 on each axis
  const look = new THREE.Vector2(); // where it looks now, eased toward `pointer`
  let lastMove = -Infinity;
  let far = 0; // the camera's distance, to keep the Ophanim on screen
  let watchdog = createWatchdog();
  let limit = Infinity; // the pixel density the watchdog allows
  const density = () => Math.min(devicePixelRatio, quality.pixelDensity, limit);

  const resize = () => {
    const dpr = (quality.density = density());
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    far = EXTENT / (half * Math.min(1, camera.aspect));
    camera.updateProjectionMatrix();
  };
  const lookAt = (x: number, y: number) => {
    pointer.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    lastMove = performance.now();
  };
  const onPointer = (e: PointerEvent) => {
    // A mouse is followed as it moves; on a touch screen the eye looks toward the last tap.
    if (e.pointerType !== "mouse" && e.type === "pointermove") return;
    lookAt(e.clientX, e.clientY);
  };
  // A Strip focused from the keyboard draws the eye's look, as the cursor does.
  const onFocus = (e: FocusEvent) => {
    if (!(e.target instanceof Element) || !e.target.matches('nav[aria-label="Menu"] :focus-visible')) return;
    const r = e.target.getBoundingClientRect();
    lookAt(r.x + r.width / 2, r.y + r.height / 2);
  };

  let time = 0, last = performance.now(), raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (document.hidden || now - last < FRAME_MS) return;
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
    // The almond (by `eyeTurn`) and the Query turn a little toward the cursor, while the Pupil slides further.
    const turnX = -look.y * 0.12, turnY = look.x * 0.18;
    eye.group.rotation.set(turnX * tune.eyeTurn, turnY * tune.eyeTurn, 0);
    eye.update(look, still.matches ? 0 : dt, time);
    sun.castShadow = tune.shadowsOn;
    if (query) {
      query.group.rotation.x = turnX;
      query.group.rotation.y = turnY;
      query.update(still.matches ? 0 : dt, time, still.matches);
    }
    bands.update(still.matches ? 0 : dt);
    // The way through A: the camera dives through the Eye, quickening.
    const dive = way.kind === "A" ? ramp(wayNow(), 0.45, 1) : 0;
    camera.position.z = THREE.MathUtils.lerp(far, 0.3, dive * dive);
    frame.render(camera, time);
  };

  let panel: { destroy(): void } | null = null;
  let stopped = false;
  openPanel(lost, restart).then((p) => (stopped ? p?.destroy() : (panel = p)));
  resize();
  raf = requestAnimationFrame(tick);
  addEventListener("resize", resize);
  addEventListener("pointermove", onPointer, { passive: true });
  addEventListener("pointerdown", onPointer, { passive: true });
  addEventListener("focusin", onFocus);
  return () => {
    stopped = true;
    panel?.destroy();
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    removeEventListener("pointermove", onPointer);
    removeEventListener("pointerdown", onPointer);
    removeEventListener("focusin", onFocus);
    frame.dispose();
    pmrem.dispose();
    renderer.dispose();
  };
}
