import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createBands } from "./bands";
import { WORDS } from "./echo";
import { createEye } from "./eye";
import { openPanel } from "./panel";
import { createQuery } from "./query";
import { TIERS, createWatchdog, quality, settleTier } from "./quality";
import { tune, tuning } from "./tune";
import { bellEase, contraZoomRatio, easeInOut, easeOut, way, wayNow } from "./way";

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
  way.lost = lost;
  const isDev = tuning();

  if (lost) {
    front ??= { innerOn: tune.innerOn, bands: tune.bands };
    Object.assign(tune, LOST);
  } else if (front) {
    Object.assign(tune, front);
    front = null;
  }

  // On the main page (`!isDev`), render directly to the hardware-MSAA canvas with zero offscreen HalfFloat targets.
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isDev && quality.msaa > 0,
      failIfMajorPerformanceCaveat: true,
    });
  } catch {
    return null;
  }
  renderer.setClearColor(tune.background);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-4, 6, 5);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xb8c8d8, 1.1));

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  // The canvas's MSAA is only a request, so ask what the browser granted; `frame.ts`'s target always gets its own.
  const gl = renderer.getContext();
  const eye = createEye(isDev ? quality.msaa > 0 : gl.getParameter(gl.SAMPLES) > 0, isDev);
  const bands = createBands(lost, isDev);
  const query = lost ? createQuery(isDev) : null;
  scene.add(eye.group, bands.group);
  if (eye.halo) scene.add(eye.halo);
  if (query) scene.add(query.group);
  eye.group.visible = !query; // on the Lost Page the Query stands in for the Eye

  // Shadows, clouds, offscreen post-processing (`frame.ts`), and `?tune` are loaded and enabled only in dev.
  let frame: { render(camera: THREE.PerspectiveCamera, time: number): void; dispose(): void } | null = null;
  let panel: { destroy(): void } | null = null;
  let stopped = false;

  if (process.env.NODE_ENV !== "production" && isDev) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 25 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = (4 * quality.shadowSize) / TIERS.full.shadowSize;
    for (const g of [eye.group, bands.group, ...(query ? [query.group] : [])])
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
      });
    import("./frame").then(({ createFrame }) => {
      if (stopped) return;
      frame = createFrame(renderer, scene);
    });
    openPanel(lost, restart).then((p) => (stopped ? p?.destroy() : (panel = p)));
  }

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = new THREE.Vector2(); // where the eye wants to look, -1..1 on each axis
  const look = new THREE.Vector2(); // where it looks now, eased toward `pointer`
  let lastMove = -Infinity;
  let far = 0; // the camera's distance, to keep the Ophanim on screen
  let prevFov = FOV;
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
    camera.position.z = far;
    camera.updateProjectionMatrix();
    prevFov = camera.fov;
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

  let time = 0, last = performance.now() - FRAME_MS, raf = 0; // so the second frame at the latest draws, on any screen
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
    const turnX = -look.y * 0.12, turnY = look.x * 0.18;

    if (process.env.NODE_ENV !== "production" && isDev) {
      const p = still.matches ? 0 : wayNow();
      const k = way.kind;
      const s = tune.wayStrength;
      const levelEye =
        p === 0 ? 1
        : k === "A" ? 1 - easeOut(p, 0, 0.35)
        : k === "E" ? 1 - easeOut(p, 0, 0.28)
        : k === "F" ? 1 - easeOut(p, 0, 0.45)
        : k === "G" ? 1 - easeOut(p, 0, 0.28)
        : k === "K" ? 1 - easeOut(p, 0, 0.22)
        : 1;
      eye.group.rotation.set(turnX * tune.eyeTurn * levelEye, turnY * tune.eyeTurn * levelEye, 0);
      eye.update(look, still.matches ? 0 : dt, time);
      sun.castShadow = tune.shadowsOn;
      if (query) {
        const levelQuery =
          p === 0 ? 1
          : k === "E" ? 1 - easeOut(p, 0, 0.28)
          : k === "F" ? 1 - bellEase(p, 0, 0.48, 3.5)
          : k === "G" ? 1 - easeOut(p, 0, 0.3)
          : k === "B" ? 1 - easeOut(p, 0.45, 0.75)
          : 1;
        query.group.rotation.x = turnX * levelQuery;
        query.group.rotation.y = turnY * levelQuery;
        query.update(still.matches ? 0 : dt, time, still.matches);
      }
      bands.update(still.matches ? 0 : dt);
      let camFov = FOV;
      let camZ = far;
      if (p > 0) {
        if (k === "A") {
          camZ = THREE.MathUtils.lerp(far, 0.3, easeInOut(p, 0.42, 1.0));
        } else if (k === "G") {
          const targetFov = Math.min(142, FOV + 82 * s);
          const zolly = easeInOut(p, 0, 0.66);
          camFov = THREE.MathUtils.lerp(FOV, targetFov, zolly);
          const zAt066 = far * contraZoomRatio(targetFov, FOV);
          camZ =
            p <= 0.66
              ? far * contraZoomRatio(camFov, FOV)
              : THREE.MathUtils.lerp(zAt066, -1.1, easeInOut(p, 0.66, 1.0));
        } else if (k === "I") {
          camZ = THREE.MathUtils.lerp(far, far * 0.38, easeInOut(p, 0.35, 1.0));
        }
      }
      camera.position.z = camZ;
      camera.fov = camFov;
      if (Math.abs(camera.fov - prevFov) > 1e-4) {
        camera.updateProjectionMatrix();
        prevFov = camera.fov;
      }
      if (frame) frame.render(camera, time);
      else renderer.render(scene, camera);
      return;
    }

    // Main-page fast path: direct hardware-MSAA render, zero post-pass targets, zero shadow maps.
    eye.group.rotation.set(turnX * tune.eyeTurn, turnY * tune.eyeTurn, 0);
    eye.update(look, still.matches ? 0 : dt, time);
    if (query) {
      query.group.rotation.x = turnX;
      query.group.rotation.y = turnY;
      query.update(still.matches ? 0 : dt, time, still.matches);
    }
    bands.update(still.matches ? 0 : dt);
    camera.position.z = far;
    renderer.render(scene, camera);
  };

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
    frame?.dispose();
    pmrem.dispose();
    renderer.dispose();
  };
}
