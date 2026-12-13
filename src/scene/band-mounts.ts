import * as THREE from "three";
import type { createBands } from "./bands";

type Wheel = ReturnType<typeof createBands>["outer"][number];
const turn = Math.PI * 2;

function openWheel({ ring, radius, plain }: Wheel, count: number) {
  const pitch = turn / count;
  const gap = Math.min(pitch * 0.7, 2.6 / (radius * ring.scale.x));
  const start = gap / 2;
  const length = pitch - gap;
  for (const part of [...ring.children]) {
    if (!(part instanceof THREE.Mesh)) continue;
    const geometry = part.geometry;
    const params = geometry.parameters;
    const segments = Math.ceil((params.radialSegments ?? params.thetaSegments) / count);
    if (geometry instanceof THREE.CylinderGeometry) {
      part.geometry = new THREE.CylinderGeometry(params.radiusTop, params.radiusBottom, params.height, segments, 1, true, start, length);
    } else if (geometry instanceof THREE.RingGeometry) {
      part.geometry = new THREE.RingGeometry(params.innerRadius, params.outerRadius, segments, 1, start - Math.PI / 2, length);
      if (part.position.y > 0) {
        const middle = (params.outerRadius + params.innerRadius) / 2;
        const cap = new THREE.PlaneGeometry(params.outerRadius - params.innerRadius, part.position.y * 2);
        for (let slot = 0; slot < count; slot++) {
          for (const angle of [slot * pitch - start, slot * pitch + start]) {
            const end = new THREE.Mesh(cap, plain);
            end.position.set(Math.sin(angle) * middle, 0, Math.cos(angle) * middle);
            end.rotation.y = angle - Math.PI / 2;
            ring.add(end);
          }
        }
      }
    } else continue;
    geometry.dispose();
    for (let slot = 1; slot < count; slot++) {
      const arc = part.clone();
      arc.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), pitch * slot);
      ring.add(arc);
    }
  }
}

function cutoutDepthMask(image: HTMLImageElement, unitsPerPixel: number) {
  const { naturalWidth, naturalHeight } = image;
  const side = image.getBoundingClientRect().width * unitsPerPixel;
  const fit = side / Math.max(naturalWidth, naturalHeight);
  const map = new THREE.Texture(image);
  map.needsUpdate = true;
  const mask = new THREE.Mesh(
    new THREE.PlaneGeometry(naturalWidth * fit, naturalHeight * fit),
    new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, colorWrite: false }),
  );
  mask.renderOrder = -1;
  return mask;
}

export function mountBands(wheels: Wheel[], targets: HTMLElement[], root: HTMLElement, unitsPerPixel: number) {
  const rows = root.querySelectorAll<HTMLElement>("[data-entry]");
  const masks = new THREE.Group();
  const slots = targets.map((target, index) => {
    const wheel = wheels[index % wheels.length];
    const count = Math.ceil((targets.length - wheel.nth) / wheels.length);
    const angle = turn * Math.floor(index / wheels.length) / count;
    const anchor = new THREE.Object3D();
    anchor.position.set(Math.sin(angle) * wheel.radius, 0, Math.cos(angle) * wheel.radius);
    if (index < wheels.length) {
      wheel.ring.scale.x = wheel.ring.scale.z = 1.26 + wheel.nth * 0.06;
      openWheel(wheel, count);
    }
    wheel.ring.add(anchor);
    const image = target.querySelector("img");
    const mask = image?.naturalWidth ? cutoutDepthMask(image, unitsPerPixel) : null;
    if (mask) masks.add(mask);
    return { anchor, mask, button: target, screen: new THREE.Vector3(0, 0, 1), focus: 0, velocity: 0 };
  });
  const position = new THREE.Vector3();
  const showcase = new THREE.Vector3(0, 0, 4.2);
  const origin = new THREE.Vector3();
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  let active = -1;
  let keyboard = -1;
  let held: HTMLElement | null = null;

  return {
    masks,
    advanceFocus(delta: number, reduced: boolean) {
      const over = mouse.matches ? root.querySelector<HTMLElement>("[data-item]:hover") : null;
      const focused = root.querySelector<HTMLElement>("[data-item]:focus-visible");
      const focusedIndex = focused ? Number(focused.dataset.item) : -1;
      if (keyboard !== focusedIndex) {
        rows[keyboard]?.removeAttribute("data-keyboard");
        rows[focusedIndex]?.setAttribute("data-keyboard", "");
        keyboard = focusedIndex;
      }
      const index = over ? Number(over.dataset.item) : keyboard;
      if (active !== index) {
        rows[active]?.removeAttribute("data-active");
        rows[index]?.setAttribute("data-active", "");
        targets[active]?.removeAttribute("data-active");
        targets[index]?.setAttribute("data-active", "");
        active = index;
      }
      const direct = over?.hasAttribute("data-satellite") ? over : null;
      if (held !== direct) {
        held?.removeAttribute("data-held");
        held = direct;
        if (held) {
          origin.copy(slots[index].screen);
          held.setAttribute("data-held", "");
        }
      }
      const rate = 15;
      const decay = reduced ? 0 : Math.exp(-rate * delta);
      let emphasis = 0;
      slots.forEach((slot, slotIndex) => {
        const target = Number(slotIndex === active);
        const distance = slot.focus - target;
        const slope = slot.velocity + rate * distance;
        slot.focus = target + (distance + slope * delta) * decay;
        slot.velocity = (slot.velocity - rate * slope * delta) * decay;
        emphasis += slot.focus;
      });
      return Math.min(emphasis, 1);
    },
    update(camera: THREE.PerspectiveCamera, scale: number) {
      for (const { pivot, ring, nth, tilt } of wheels) {
        const direction = nth === 0 ? 1 : -1;
        const pitch = 0.86 + (pivot.rotation.x - tilt[0]) * 0.52;
        const roll = direction * 0.78 + Math.sin(pivot.rotation.z) * 0.35;
        pivot.rotation.set(pitch, 0, roll, "ZXY");
        ring.rotation.y += nth === 0 ? 1.4 : 1.68;
      }
      camera.updateMatrixWorld();
      slots.forEach(({ anchor, mask, button, screen, focus }) => {
        anchor.getWorldPosition(position).lerp(showcase, focus);
        const distance = camera.position.z - position.z;
        const depth = camera.position.z / distance;
        const size = scale * (1 + 0.85 * focus);
        if (mask) {
          mask.position.copy(position);
          mask.scale.setScalar(size);
        }
        screen.copy(position).project(camera);
        screen.set(screen.x * 50, -screen.y * 50, depth * size);
        button.style.transform = `translate(-50%, -50%) translate(${screen.x}cqmin, ${screen.y}cqmin) scale(${screen.z})`;
        button.style.zIndex = String(Math.round(-distance * 1000));
        if (button === held) {
          const across = origin.x - screen.x;
          const down = origin.y - screen.y;
          button.style.setProperty("--reach", `${Math.hypot(across, down) / origin.z}cqmin`);
          button.style.setProperty("--bearing", `${Math.atan2(down, across)}rad`);
          button.style.setProperty("--grip", String(origin.z / screen.z));
        }
      });
    },
    dispose() {
      for (const { button } of slots) {
        button.style.removeProperty("transform");
        button.style.removeProperty("z-index");
        button.removeAttribute("data-held");
        button.style.removeProperty("--reach");
        button.style.removeProperty("--bearing");
        button.style.removeProperty("--grip");
      }
      rows[active]?.removeAttribute("data-active");
      targets[active]?.removeAttribute("data-active");
      rows[keyboard]?.removeAttribute("data-keyboard");
    },
  };
}
