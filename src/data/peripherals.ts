import type { Peripheral } from "../lib/peripherals.ts";

/**
 * Manually ordered Peripherals shown on the Peripherals Page (`/peripherals`).
 * Add, reorder, or remove entries here and place corresponding `.webp` images and optional `.glb`
 * models in `public/peripherals/`.
 */
export const PERIPHERALS: readonly Peripheral[] = [
  {
    name: "Razer Viper V3 Pro",
    category: "Mouse",
    image: "/peripherals/viper-v3-pro.webp",
    model: "/peripherals/viper-v3-pro.glb",
    notes:
      "Neutral symmetrical hump with crisp optical clicks and zero flex. Light enough that micro-adjustments feel effortless over long sessions.",
    specs: [
      { label: "Weight", value: "54 g" },
      { label: "Sensor", value: "Focus Pro 35K Gen-2" },
      { label: "Polling", value: "8000 Hz wireless" },
      { label: "Skates", value: "100% PTFE" },
    ],
  },
  {
    name: "Wooting 60HE+",
    category: "Keyboard",
    image: "/peripherals/wooting-60he.webp",
    model: "/peripherals/wooting-60he.glb",
    notes:
      "Housed in an anodized slate aluminum case with blank monochrome PBT caps. Rapid Trigger set low for movement keys and deeper on modifiers to avoid misfires.",
    specs: [
      { label: "Layout", value: "60% ANSI" },
      { label: "Switches", value: "Lekker L45 Hall-effect" },
      { label: "Actuation", value: "0.1–4.0 mm adjustable" },
      { label: "Case", value: "CNC aluminum, 6° angle" },
    ],
  },
  {
    name: "Artisan Ninja FX Zero Soft",
    category: "Mousepad",
    image: "/peripherals/artisan-zero.webp",
    notes:
      "Balanced woven cloth with consistent static and dynamic friction. Sits completely flat on the desk with stitched edges tucked just below the weave.",
  },
  {
    name: "Sennheiser HD 490 Pro",
    category: "Headphones",
    image: "/peripherals/hd-490-pro.webp",
    specs: [
      { label: "Design", value: "Open-back circumaural" },
      { label: "Impedance", value: "130 Ω" },
      { label: "Weight", value: "260 g (without cable)" },
      { label: "Pads", value: "Velour producing pads" },
    ],
  },
];
