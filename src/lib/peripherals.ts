// Pure Peripherals Page domain logic: manifest validation, detail navigation, bottom-sheet gesture physics,
// and 3D bounding-box auto-framing. Free of React, DOM, and WebGL so `npm test` runs it in bare Node.

export interface PeripheralSpec {
  readonly label: string;
  readonly value: string;
}

export interface Peripheral {
  readonly name: string;
  readonly category: string;
  readonly image: string;
  readonly model?: string;
  readonly notes?: string;
  readonly specs?: readonly PeripheralSpec[];
}

const ALLOWED_KEYS = new Set(["name", "category", "image", "model", "notes", "specs"]);
const IMAGE_PATH_RE = /^\/peripherals\/[a-z0-9][a-z0-9._/-]*\.(webp|png|jpe?g|avif)$/i;
const MODEL_PATH_RE = /^\/peripherals\/[a-z0-9][a-z0-9._/-]*\.glb$/i;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/** Validates a single Peripheral manifest entry, returning human-readable error strings (empty when valid). */
export function validatePeripheral(entry: unknown, index: number): string[] {
  const prefix = `peripheral[${index}]`;
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    return [`${prefix}: must be an object`];
  }

  const record = entry as Record<string, unknown>;
  const errors: string[] = [];

  for (const key of Object.keys(record)) {
    if (!ALLOWED_KEYS.has(key)) {
      errors.push(`${prefix}: unexpected field "${key}"`);
    }
  }

  if (!isNonEmptyString(record.name)) {
    errors.push(`${prefix}: "name" must be a non-empty string`);
  }

  if (!isNonEmptyString(record.category)) {
    errors.push(`${prefix}: "category" must be a non-empty string`);
  }

  if (typeof record.image !== "string" || !IMAGE_PATH_RE.test(record.image)) {
    errors.push(`${prefix}: "image" must be a local /peripherals/*.webp|png|jpg|avif path`);
  }

  if (record.model !== undefined) {
    if (typeof record.model !== "string" || !MODEL_PATH_RE.test(record.model)) {
      errors.push(`${prefix}: "model" must be a local /peripherals/*.glb path`);
    }
  }

  if (record.notes !== undefined && !isNonEmptyString(record.notes)) {
    errors.push(`${prefix}: "notes" must be a non-empty string when provided`);
  }

  if (record.specs !== undefined) {
    if (!Array.isArray(record.specs)) {
      errors.push(`${prefix}: "specs" must be an array of { label, value }`);
    } else {
      record.specs.forEach((spec, specIndex) => {
        if (!spec || typeof spec !== "object" || Array.isArray(spec)) {
          errors.push(`${prefix}: "specs[${specIndex}]" must be an object`);
          return;
        }
        const pair = spec as Record<string, unknown>;
        if (!isNonEmptyString(pair.label) || !isNonEmptyString(pair.value)) {
          errors.push(`${prefix}: "specs[${specIndex}]" requires non-empty "label" and "value"`);
        }
      });
    }
  }

  return errors;
}

/** Validates the full Peripheral manifest array, including uniqueness and non-empty checks. */
export function validatePeripherals(entries: readonly unknown[]): string[] {
  if (!Array.isArray(entries) || entries.length === 0) {
    return ["manifest must contain at least one peripheral"];
  }

  const errors: string[] = [];
  const seenNames = new Set<string>();

  entries.forEach((entry, index) => {
    errors.push(...validatePeripheral(entry, index));
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const name = (entry as Record<string, unknown>).name;
      if (isNonEmptyString(name)) {
        const key = name.trim().toLowerCase();
        if (seenNames.has(key)) {
          errors.push(`peripheral[${index}]: duplicate name "${name}"`);
        } else {
          seenNames.add(key);
        }
      }
    }
  });

  return errors;
}

/** Advances the active peripheral index by `delta` (-1 or +1) with wrap-around; returns -1 when `total <= 0`. */
export function stepPeripheralIndex(current: number, delta: -1 | 1, total: number): number {
  if (total <= 0) return -1;
  return (((current + delta) % total) + total) % total;
}

export interface PointerSample {
  readonly y: number;
  readonly t: number;
}

const SHEET_UPWARD_LIMIT_PX = 36;
const SHEET_UPWARD_RESISTANCE_PX = 110;
const SWIPE_VELOCITY_WINDOW_MS = 100;
export const SHEET_DISMISS_VELOCITY = 0.11; // px/ms downward flick threshold
const SHEET_DISMISS_RATIO = 0.3;
const SHEET_DISMISS_MAX_PX = 140;

/** Tracks downward drags 1:1 while rubber-banding upward drags past the top of the bottom sheet. */
export function dampSheetDrag(rawDeltaY: number): number {
  if (rawDeltaY >= 0) return rawDeltaY;
  return -SHEET_UPWARD_LIMIT_PX * (1 - Math.exp(rawDeltaY / SHEET_UPWARD_RESISTANCE_PX));
}

/** Computes recent vertical drag velocity in px/ms (positive downward) over the trailing gesture window. */
export function computeSwipeVelocity(samples: readonly PointerSample[]): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  const cutoff = last.t - SWIPE_VELOCITY_WINDOW_MS;
  let anchor = samples[samples.length - 2];
  for (let i = samples.length - 3; i >= 0; i--) {
    if (samples[i].t < cutoff) break;
    anchor = samples[i];
  }
  const dt = last.t - anchor.t;
  if (dt <= 0) return 0;
  return (last.y - anchor.y) / dt;
}

/** Decides whether releasing the bottom sheet at `offsetY` with `velocityPxPerMs` should dismiss it. */
export function shouldDismissSheet(offsetY: number, velocityPxPerMs: number, sheetHeight: number): boolean {
  if (offsetY <= 0) return false;
  if (velocityPxPerMs > SHEET_DISMISS_VELOCITY) return true;
  const threshold = sheetHeight > 0 ? Math.min(sheetHeight * SHEET_DISMISS_RATIO, SHEET_DISMISS_MAX_PX) : SHEET_DISMISS_MAX_PX;
  return offsetY >= threshold;
}

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Box3Bounds {
  readonly min: Vec3;
  readonly max: Vec3;
}

export interface ModelFraming {
  readonly scale: number;
  readonly offset: Vec3;
  readonly shadowY: number;
  readonly cameraDistance: number;
  readonly cameraPosition: Vec3;
}

const DEFAULT_TARGET_SIZE = 2.0;
const DEFAULT_FILL_FACTOR = 0.78;
const CAMERA_YAW_RAD = (28 * Math.PI) / 180;
const CAMERA_PITCH_RAD = (20 * Math.PI) / 180;

/**
 * Normalizes an arbitrary 3D bounding box to fit a unit stage centered at the origin and computes a
 * framing camera distance/position that prevents clipping across both wide and tall aspect ratios.
 */
export function computeModelFraming(
  bounds: Box3Bounds,
  fovDeg: number,
  aspect: number,
  fillFactor = DEFAULT_FILL_FACTOR,
): ModelFraming {
  const sizeX = Math.max(0, bounds.max.x - bounds.min.x);
  const sizeY = Math.max(0, bounds.max.y - bounds.min.y);
  const sizeZ = Math.max(0, bounds.max.z - bounds.min.z);
  const maxDim = Math.max(sizeX, sizeY, sizeZ);
  const scale = maxDim > 1e-6 ? DEFAULT_TARGET_SIZE / maxDim : 1;

  const centerX = (bounds.min.x + bounds.max.x) / 2;
  const centerY = (bounds.min.y + bounds.max.y) / 2;
  const centerZ = (bounds.min.z + bounds.max.z) / 2;

  const offset: Vec3 = {
    x: -centerX * scale,
    y: -centerY * scale,
    z: -centerZ * scale,
  };

  const scaledY = sizeY * scale;
  const shadowY = -scaledY / 2 - 0.015;

  const rawRadius = 0.5 * Math.hypot(sizeX, sizeY, sizeZ) * scale;
  const radius = rawRadius > 1e-6 ? rawRadius : DEFAULT_TARGET_SIZE * 0.5;
  const safeAspect = Number.isFinite(aspect) && aspect > 0.25 ? aspect : 1;
  const vFov = (Math.max(10, Math.min(120, fovDeg)) * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * safeAspect);
  const limitingHalfFov = Math.min(vFov, hFov) / 2;
  const safeFill = Math.max(0.25, Math.min(0.95, fillFactor));
  const cameraDistance = radius / Math.sin(limitingHalfFov) / safeFill;

  const cosPitch = Math.cos(CAMERA_PITCH_RAD);
  const cameraPosition: Vec3 = {
    x: cameraDistance * cosPitch * Math.sin(CAMERA_YAW_RAD),
    y: cameraDistance * Math.sin(CAMERA_PITCH_RAD),
    z: cameraDistance * cosPitch * Math.cos(CAMERA_YAW_RAD),
  };

  return { scale, offset, shadowY, cameraDistance, cameraPosition };
}

/** Whether the 3D peripheral stage should gently spin on its turntable. */
export function shouldAutoRotate(opts: {
  readonly isReady: boolean;
  readonly isDragging: boolean;
  readonly reducedMotion: boolean;
}): boolean {
  return opts.isReady && !opts.isDragging && !opts.reducedMotion;
}
