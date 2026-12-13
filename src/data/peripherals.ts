import type { Peripheral } from "../lib/peripherals.ts";

/**
 * Manually ordered Peripherals shown on the Peripherals Page (`/peripherals`).
 * Add, reorder, or remove entries here and place corresponding images in `public/peripherals/`.
 */
export const PERIPHERALS: readonly Peripheral[] = [
  {
    name: "G-Wolves HTX Ultra 8K",
    category: "Mouse",
    image: "/peripherals/htx-ultra-8k.webp",
    sheetImage: "/peripherals/htx-ultra-8k-angled.webp",
    notes: "* Westlab Oranges/ Cream skates * Westlab PU Griptape",
  },
  {
    name: "Everglide AE64 Max",
    category: "Keyboard",
    image: "/peripherals/ae64-max.webp",
    sheetImage: "/peripherals/ae64-max-angled.webp",
    notes: "*Chinese Holy60 Case * UR Ice Ultra switches * 12$ Chinese WOB Red Japanese Keycaps (They have a slight purple tint)",
  },
  {
    name: "MelGeek MADE68 Pro Elements Edition (Air)",
    shortName: "MADE68 Pro (Air)",
    category: "Keyboard",
    image: "/peripherals/made68-pro-air.webp",
    sheetImage: "/peripherals/made68-pro-air-views.webp",
    notes: "*Switches: Huano Glass Jade",
  },
  {
    name: "WALLHACK SP-005 Miku-OS Edition",
    shortName: "SP-005 Miku-OS",
    category: "Mousepad",
    image: "/peripherals/sp-005-miku-os.webp",
    notes: "*Glasspad",
  },
  {
    name: "Elite5 Noctis",
    category: "Mousepad",
    image: "/peripherals/elite5-noctis.webp",
    notes: "*Silicone Speed Pad",
  },
  {
    name: "TimeEar Blossoms",
    category: "IEMs",
    image: "/peripherals/timeear-blossoms.webp",
    notes: "*NICEHCK P03 Eartips * NICEHCK BlackDawn Cable",
  },
];
