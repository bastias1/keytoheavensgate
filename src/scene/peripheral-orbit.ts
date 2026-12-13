import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createBands } from "./bands";
import { mountBands } from "./band-mounts";
import { createEye } from "./eye";
import { createWatchdog, quality, settleTier } from "./quality";
import { tune } from "./tune";

function disposeMeshes(root: THREE.Object3D) {
  root.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    part.geometry.dispose();
    const materials = Array.isArray(part.material) ? part.material : [part.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

export type OrbitSettings = { bands: boolean; orbit: number; scale: number };

export function startOrbit(
  root: HTMLElement,
  settings: OrbitSettings,
  onReady: () => void,
) {
  const canvas = root.querySelector<HTMLCanvasElement>("[data-ophanim]")!;
  const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-satellite]"));
  settleTier();
  let renderer: THREE.WebGLRenderer;
  try {
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: quality.msaa > 0,
      failIfMajorPerformanceCaveat: true,
    });
    if (!context) return;
    renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  } catch {
    return;
  }
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.68;
  const sun = new THREE.DirectionalLight(0xfff4eb, 2.45);
  sun.position.set(-4, 6, 4);
  const rim = new THREE.DirectionalLight(0xc7e6ff, 2.35);
  rim.position.set(3, 4, -5);
  scene.add(sun, rim, new THREE.HemisphereLight(0xffffff, 0x93abc2, 0.48));

  const context = renderer.getContext();
  const eye = createEye(context.getParameter(context.SAMPLES) > 0);
  const bands = createBands(false);
  const viewRadius = settings.bands ? 6.35 : 4.2;
  const mounts = settings.bands
    ? mountBands(bands.outer, targets, root, 2 * viewRadius / canvas.getBoundingClientRect().width)
    : null;
  const core = mounts ? new THREE.Group().add(eye.group, ...bands.innerPivots) : eye.group;
  scene.add(core, bands.group);
  if (mounts) scene.add(mounts.masks);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.z = viewRadius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let disposed = false;
  let awaitingFirstFrame = true;

  const pointer = new THREE.Vector2();
  const look = new THREE.Vector2();
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let lastMove = -Infinity;
  let time = 0;
  let last = performance.now();
  let frame = 0;
  const watchdog = createWatchdog();
  let densityLimit = quality.pixelDensity;

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, densityLimit));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  function follow(event: PointerEvent) {
    if (event.type === "pointermove" && event.pointerType !== "mouse") return;
    pointer.set(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2);
    lastMove = performance.now();
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (document.hidden || root.inert || now - last < 12) return;
    const delta = still.matches ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    time += delta;
    if (quality.watchdog && delta > 0) {
      const limit = watchdog.step(delta, renderer.getPixelRatio());
      if (limit < densityLimit) {
        densityLimit = limit;
        resize();
      }
    }
    if (!still.matches && now - lastMove > 3000) pointer.set(Math.sin(time * 0.3) * 0.6, Math.sin(time * 0.23 + 1) * 0.35);
    look.lerp(pointer, still.matches ? 1 : 1 - Math.exp(-delta / 0.18));
    eye.group.rotation.set(-look.y * 0.12 * tune.eyeTurn, look.x * 0.18 * tune.eyeTurn, 0);
    eye.update(look, delta, time);
    const focus = mounts?.advanceFocus(delta, still.matches) ?? 0;
    const travel = delta * (1 - 0.82 * focus);
    bands.update(travel * settings.orbit);
    if (mounts) {
      const coreScale = 1 - THREE.MathUtils.smoothstep(focus, 0, 0.92);
      core.visible = coreScale > 0;
      core.scale.setScalar(coreScale);
      mounts.update(camera, settings.scale);
    }
    renderer.render(scene, camera);
    if (awaitingFirstFrame) {
      awaitingFirstFrame = false;
      canvas.setAttribute("data-rendered", "");
      onReady();
    }
  }

  function stop() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("pointermove", follow);
    window.removeEventListener("pointerdown", follow);
    canvas.removeEventListener("webglcontextlost", stop);
    mounts?.dispose();
    canvas.removeAttribute("data-rendered");
    disposeMeshes(scene);
    environment.dispose();
    renderer.dispose();
    onReady();
  }
  window.addEventListener("pointermove", follow, { passive: true });
  window.addEventListener("pointerdown", follow, { passive: true });
  canvas.addEventListener("webglcontextlost", stop);
  frame = requestAnimationFrame(tick);
  return stop;
}
