// Run with `npm test` (Node runs TypeScript itself; no test package).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { PERIPHERALS } from "../data/peripherals.ts";
import {
  computeSwipeVelocity,
  dampSheetDrag,
  parsePeripheralNotes,
  shouldDismissSheet,
  stepPeripheralIndex,
  validatePeripheral,
  validatePeripherals,
} from "./peripherals.ts";

test("notes support inline and multiline lists between plain paragraphs", () => {
  assert.deepEqual(parsePeripheralNotes("Setup:\r\n  * Case\r\n* Switches * Keycaps\n\nSpare parts: 2 * 3"), [
    "Setup:",
    ["Case", "Switches", "Keycaps"],
    "Spare parts: 2 * 3",
  ]);
});

test("notes skip empty bullets and keep unmarked text as prose", () => {
  assert.deepEqual(parsePeripheralNotes("*\n *   \n*Eartips\n* Cable *"), [["Eartips", "Cable"]]);
  assert.deepEqual(parsePeripheralNotes("Case, switches + keycaps"), ["Case, switches + keycaps"]);
});

test("manifest validation accepts image entries with or without notes", () => {
  const valid = [
    {
      name: "Logitech G Pro X Superlight 2",
      category: "Mouse",
      image: "/peripherals/mouse.webp",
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
    },
    0,
  );
  assert.ok(badAssets.some((e) => /image/i.test(e)));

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

test("manifest rejects model and scan fields even with a valid image", () => {
  const errors = validatePeripheral({
    name: "Keyboard",
    category: "Keyboard",
    image: "/peripherals/keyboard.webp",
    model: "/peripherals/keyboard.glb",
    scanUrl: "https://example.com/scan",
  }, 0);
  assert.ok(errors.some((error) => error.includes('unexpected field "model"')));
  assert.ok(errors.some((error) => error.includes('unexpected field "scanUrl"')));
});

test("a 3D asset cannot be used in place of a peripheral image", () => {
  const errors = validatePeripheral({ name: "Mouse", category: "Mouse", image: "/peripherals/mouse.glb" }, 0);
  assert.ok(errors.some((error) => error.includes('"image"')));
});

test("an optional short name cannot leave an index row blank", () => {
  const entry = { name: "Example Board", category: "Keyboard", image: "/peripherals/keys.webp" };
  assert.deepEqual(validatePeripheral({ ...entry, shortName: "Board" }, 0), []);
  assert.ok(validatePeripheral({ ...entry, shortName: "  " }, 0).some((error) => error.includes('"shortName"')));
});

test("optional spec sheet images must also be local images", () => {
  const keyboard = { name: "Keyboard", category: "Keyboard", image: "/peripherals/keys.webp" };
  for (const sheetImage of ["https://example.com/keys.webp", "/peripherals/keys.glb", null]) {
    const errors = validatePeripheral({ ...keyboard, sheetImage }, 0);
    assert.ok(errors.some((error) => error.includes('"sheetImage"')));
  }
});

test("every listed orbit and spec sheet image exists and is nonempty", () => {
  assert.deepEqual(validatePeripherals(PERIPHERALS), []);
  assert.ok(PERIPHERALS.length >= 3 && PERIPHERALS.length <= 25);

  const publicDir = path.resolve(import.meta.dirname, "../../public");
  for (const { image, sheetImage } of PERIPHERALS) {
    for (const asset of sheetImage ? [image, sheetImage] : [image]) {
      const imgPath = path.join(publicDir, asset);
      assert.ok(fs.existsSync(imgPath), `missing image asset: ${asset}`);
      assert.ok(fs.statSync(imgPath).size > 0, `empty image asset: ${asset}`);
    }
  }
});
