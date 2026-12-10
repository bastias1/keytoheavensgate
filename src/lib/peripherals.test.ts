// Run with `npm test` (Node runs TypeScript itself; no test package).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { PERIPHERALS } from "../data/peripherals.ts";
import {
  computeModelFraming,
  computeSwipeVelocity,
  dampSheetDrag,
  shouldAutoRotate,
  shouldDismissSheet,
  stepPeripheralIndex,
  validatePeripheral,
  validatePeripherals,
} from "./peripherals.ts";

test("manifest validation accepts valid 2D-only and 3D-enabled peripherals", () => {
  const valid = [
    {
      name: "Logitech G Pro X Superlight 2",
      category: "Mouse",
      image: "/peripherals/mouse.webp",
      model: "/peripherals/mouse.glb",
      notes: "Light enough to disappear in the hand.",
      specs: [
        { label: "Weight", value: "60 g" },
        { label: "Sensor", value: "HERO 2" },
      ],
    },
    {
      name: "Artisan Zero Soft XL",
      category: "Mousepad",
      image: "/peripherals/mousepad.webp",
    },
  ];

  assert.deepEqual(validatePeripherals(valid), []);
});

test("manifest validation rejects missing required fields, bad paths, and out-of-scope keys", () => {
  const missingRequired = validatePeripheral({ name: " ", category: "", image: "" }, 0);
  assert.ok(missingRequired.some((e) => /name/i.test(e)));
  assert.ok(missingRequired.some((e) => /category/i.test(e)));
  assert.ok(missingRequired.some((e) => /image/i.test(e)));

  const badAssets = validatePeripheral(
    {
      name: "Board",
      category: "Keyboard",
      image: "https://example.com/board.webp",
      model: "/peripherals/board.obj",
    },
    0,
  );
  assert.ok(badAssets.some((e) => /image/i.test(e)));
  assert.ok(badAssets.some((e) => /model/i.test(e)));

  const outOfScope = validatePeripheral(
    {
      name: "Headset",
      category: "Audio",
      image: "/peripherals/headset.webp",
      brand: "Acme",
      status: "active",
      link: "https://example.com",
    },
    0,
  );
  assert.ok(outOfScope.some((e) => /brand/i.test(e)));
  assert.ok(outOfScope.some((e) => /status/i.test(e)));
  assert.ok(outOfScope.some((e) => /link/i.test(e)));

  const badOptionals = validatePeripheral(
    {
      name: "Pad",
      category: "Mousepad",
      image: "/peripherals/pad.webp",
      notes: "   ",
      specs: [{ label: "", value: "4 mm" }],
    },
    0,
  );
  assert.ok(badOptionals.some((e) => /notes/i.test(e)));
  assert.ok(badOptionals.some((e) => /specs/i.test(e)));
});

test("manifest validation rejects duplicate peripheral names and empty manifests", () => {
  assert.ok(validatePeripherals([]).length > 0);

  const dupes = validatePeripherals([
    { name: "Keychron Q2", category: "Keyboard", image: "/peripherals/kb.webp" },
    { name: "keychron q2", category: "Keyboard", image: "/peripherals/kb2.webp" },
  ]);
  assert.ok(dupes.some((e) => /duplicate/i.test(e)));
});

test("detail navigation steps forward and backward with wrap-around", () => {
  assert.equal(stepPeripheralIndex(0, 1, 4), 1);
  assert.equal(stepPeripheralIndex(3, 1, 4), 0);
  assert.equal(stepPeripheralIndex(0, -1, 4), 3);
  assert.equal(stepPeripheralIndex(2, -1, 4), 1);
  assert.equal(stepPeripheralIndex(0, 1, 1), 0);
  assert.equal(stepPeripheralIndex(0, -1, 1), 0);
  assert.equal(stepPeripheralIndex(0, 1, 0), -1);
});

test("bottom-sheet drag tracks 1:1 downward and applies soft resistance upward", () => {
  assert.equal(dampSheetDrag(0), 0);
  assert.equal(dampSheetDrag(48), 48);
  assert.equal(dampSheetDrag(160), 160);

  const smallUp = dampSheetDrag(-20);
  const mediumUp = dampSheetDrag(-80);
  const hugeUp = dampSheetDrag(-400);

  assert.ok(smallUp < 0 && smallUp > -20, "slight upward drag is already damped");
  assert.ok(mediumUp < smallUp, "upward drag stays monotonic");
  assert.ok(hugeUp < mediumUp && hugeUp > -48, "large upward drag saturates smoothly");
});

test("swipe velocity measures recent downward px/ms without being diluted by earlier pause", () => {
  assert.equal(computeSwipeVelocity([]), 0);
  assert.equal(computeSwipeVelocity([{ y: 10, t: 100 }]), 0);
  assert.equal(
    computeSwipeVelocity([
      { y: 10, t: 100 },
      { y: 30, t: 100 },
    ]),
    0,
  );

  // User paused 400ms, then flicked 60px downward in 80ms -> 0.75 px/ms.
  const flick = computeSwipeVelocity([
    { y: 0, t: 0 },
    { y: 0, t: 400 },
    { y: 30, t: 440 },
    { y: 60, t: 480 },
  ]);
  assert.ok(Math.abs(flick - 0.75) < 1e-6);

  // Upward movement yields negative velocity.
  const upward = computeSwipeVelocity([
    { y: 80, t: 100 },
    { y: 40, t: 180 },
  ]);
  assert.ok(upward < 0);
});

test("bottom-sheet dismissal responds to distance threshold or downward flick velocity > 0.11 px/ms", () => {
  // Dragging upward or stationary never dismisses, even with positive velocity.
  assert.equal(shouldDismissSheet(0, 0.5, 500), false);
  assert.equal(shouldDismissSheet(-20, 0.5, 500), false);

  // Small slow drag snaps back.
  assert.equal(shouldDismissSheet(40, 0.05, 500), false);

  // Fast downward flick (> 0.11 px/ms) dismisses even at short distance.
  assert.equal(shouldDismissSheet(24, 0.2, 500), true);

  // Boundary just below/above flick threshold with short drag.
  assert.equal(shouldDismissSheet(24, 0.1, 500), false);
  assert.equal(shouldDismissSheet(24, 0.12, 500), true);

  // Slow drag past distance threshold dismisses even at zero release velocity.
  assert.equal(shouldDismissSheet(180, 0, 500), true);
  assert.equal(shouldDismissSheet(95, 0, 280), true);
});

test("3D auto-framing centers and normalizes models regardless of export scale or origin", () => {
  // Exported in millimeters far from the origin: 64 × 38 × 120 mm.
  const bounds = {
    min: { x: 100, y: 200, z: -50 },
    max: { x: 164, y: 238, z: 70 },
  };
  const wide = computeModelFraming(bounds, 36, 1.5);
  const tall = computeModelFraming(bounds, 36, 0.7);

  // Largest dimension (120) normalizes to 2.0 -> scale = 1/60.
  assert.ok(Math.abs(wide.scale - 2 / 120) < 1e-6);

  // Applying scale + offset places the bounding box center at (0, 0, 0).
  const cx = ((bounds.min.x + bounds.max.x) / 2) * wide.scale + wide.offset.x;
  const cy = ((bounds.min.y + bounds.max.y) / 2) * wide.scale + wide.offset.y;
  const cz = ((bounds.min.z + bounds.max.z) / 2) * wide.scale + wide.offset.z;
  assert.ok(Math.abs(cx) < 1e-6 && Math.abs(cy) < 1e-6 && Math.abs(cz) < 1e-6);

  // Ground shadow sits at or just beneath the scaled bottom face (-(38 * 2/120) / 2 = -0.3167).
  const bottomY = -((38 * wide.scale) / 2);
  assert.ok(wide.shadowY <= bottomY && wide.shadowY > bottomY - 0.08);

  // Narrow portrait aspect needs a farther camera distance than a wider viewport to avoid horizontal clipping.
  const wideDist = Math.hypot(wide.cameraPosition.x, wide.cameraPosition.y, wide.cameraPosition.z);
  const tallDist = Math.hypot(tall.cameraPosition.x, tall.cameraPosition.y, tall.cameraPosition.z);
  assert.ok(Math.abs(wideDist - wide.cameraDistance) < 1e-6);
  assert.ok(tallDist > wideDist);

  // Degenerate zero-size bounds remain finite and safe.
  const empty = computeModelFraming({ min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } }, 36, 1);
  assert.ok(Number.isFinite(empty.scale) && empty.scale > 0);
  assert.ok(Number.isFinite(empty.cameraDistance) && empty.cameraDistance > 0);
});

test("3D turntable auto-rotation runs only when ready, not dragging, and motion is not reduced", () => {
  assert.equal(shouldAutoRotate({ isReady: true, isDragging: false, reducedMotion: false }), true);
  assert.equal(shouldAutoRotate({ isReady: false, isDragging: false, reducedMotion: false }), false);
  assert.equal(shouldAutoRotate({ isReady: true, isDragging: true, reducedMotion: false }), false);
  assert.equal(shouldAutoRotate({ isReady: true, isDragging: false, reducedMotion: true }), false);
});

test("committed peripherals manifest is valid, covers 2D and 3D paths, and every asset file exists", () => {
  assert.deepEqual(validatePeripherals(PERIPHERALS), []);
  assert.ok(PERIPHERALS.length >= 3 && PERIPHERALS.length <= 25);
  assert.ok(PERIPHERALS.some((p) => p.model !== undefined), "manifest includes at least one 3D peripheral");
  assert.ok(PERIPHERALS.some((p) => p.model === undefined), "manifest includes at least one 2D-only peripheral");

  const publicDir = path.resolve(import.meta.dirname, "../../public");
  for (const peripheral of PERIPHERALS) {
    const imgPath = path.join(publicDir, peripheral.image);
    assert.ok(fs.existsSync(imgPath), `missing image asset: ${peripheral.image}`);
    assert.ok(fs.statSync(imgPath).size > 0, `empty image asset: ${peripheral.image}`);

    if (peripheral.model) {
      const modelPath = path.join(publicDir, peripheral.model);
      assert.ok(fs.existsSync(modelPath), `missing model asset: ${peripheral.model}`);
      const header = Buffer.alloc(4);
      const fd = fs.openSync(modelPath, "r");
      try {
        fs.readSync(fd, header, 0, 4, 0);
      } finally {
        fs.closeSync(fd);
      }
      assert.equal(header.toString("ascii"), "glTF", `invalid GLB magic header: ${peripheral.model}`);
    }
  }
});
