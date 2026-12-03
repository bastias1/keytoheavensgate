// The device's budget: how much the scene may ask of the GPU. Free of three, so `npm test` runs it in bare Node.

export type Tier = "full" | "light";

/** What each tier may ask of the GPU. Phones get `light`; `full` is the look the scene was tuned at. */
export const TIERS = {
  full: {
    pixelDensity: 1.5, // the most canvas pixels per CSS pixel
    msaa: 4, // samples per pixel in the scene's render target; 0 is off
    shadowSize: 2048, // the sun's shadow map, a side (the shadows' softness is scaled to keep them as soft)
    cloudOctaves: 5, // layers of noise in each cloud
    skyScale: 0.5, // the sky's resolution, as a share of the canvas's (the clouds are soft)
    bandSegments: 256, // segments round each Band
    ballSegments: 128, // segments round the eyeball (3/4 as many top to bottom)
    lidColumns: 192, // columns along each lid
    whisperWidth: 4096, // the widest a Whisper's texture gets (outer face; the inner face gets half)
    anisotropy: 8, // texture sharpness on the Bands seen edge-on
  },
  light: {
    pixelDensity: 1.25,
    msaa: 0,
    shadowSize: 1024,
    cloudOctaves: 4,
    skyScale: 0.5,
    bandSegments: 128,
    ballSegments: 64,
    lidColumns: 96,
    whisperWidth: 2048,
    anisotropy: 4,
  },
};

/**
 * The tier's values the scene builds with, set by `settleTier` before anything is built. `?tune` edits them: the pixel
 * density, the cloud octaves and the sky scale take effect at once, the rest when the scene restarts.
 */
export const quality = {
  tier: "" as Tier | "",
  ...TIERS.full,
  watchdog: true, // lower the pixel density while frames run slow
  density: 1, // the pixel density drawn at now (read-only, for `?tune`)
};

/** Puts `tier`'s values into `quality`. */
export function setTier(tier: Tier) {
  Object.assign(quality, TIERS[tier], { tier });
}

/** Picks the tier for this device, once per page; a restart from `?tune` keeps the values the panel set. */
export function settleTier() {
  if (!quality.tier) setTier(pickTier(location.search, matchMedia("(pointer: coarse)").matches));
}

/** A touch screen gets the light tier, a mouse the full one; `?tier=full|light` in `search` forces one. */
export function pickTier(search: string, coarse: boolean): Tier {
  const forced = new URLSearchParams(search).get("tier");
  return forced === "full" || forced === "light" ? forced : coarse ? "light" : "full";
}

const WARMUP = 2; // seconds the watchdog waits before it first looks, while the scene settles
const WINDOW = 2; // seconds of frames it averages
const SLOW = 0.025; // seconds a frame may take on average (40 fps) before it steps down
const STEPS = [1.5, 1.25, 1, 0.75]; // the pixel densities it steps down through; the last is the floor

/**
 * Watches frame times and lowers the pixel density, one step at a time, while frames run slow. It never steps back up,
 * so the picture never flickers between sharp and soft.
 */
export function createWatchdog() {
  let wait = WARMUP, spent = 0, frames = 0, limit = Infinity;
  return {
    /**
     * Counts one frame of `dt` seconds, drawn at pixel density `density`; returns the most density it allows from now
     * on, Infinity until frames have run slow.
     */
    step(dt: number, density: number) {
      if (wait > 0) {
        wait -= dt;
        return limit;
      }
      spent += dt;
      frames++;
      if (spent < WINDOW) return limit;
      if (spent / frames > SLOW) limit = STEPS.find((d) => d < density) ?? Math.min(density, STEPS.at(-1)!);
      spent = frames = 0;
      return limit;
    },
  };
}
