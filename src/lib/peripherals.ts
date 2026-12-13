export interface PeripheralSpec {
  readonly label: string;
  readonly value: string;
}

export interface Peripheral {
  readonly name: string;
  readonly shortName?: string;
  readonly category: string;
  readonly image: string;
  readonly sheetImage?: string;
  readonly notes?: string;
  readonly specs?: readonly PeripheralSpec[];
}

const ALLOWED_KEYS = new Set(["name", "shortName", "category", "image", "sheetImage", "notes", "specs"]);
const IMAGE_PATH_RE = /^\/peripherals\/[a-z0-9][a-z0-9._/-]*\.(webp|png|jpe?g|avif)$/i;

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

  if (record.shortName !== undefined && !isNonEmptyString(record.shortName)) {
    errors.push(`${prefix}: "shortName" must be a non-empty string when provided`);
  }

  if (!isNonEmptyString(record.category)) {
    errors.push(`${prefix}: "category" must be a non-empty string`);
  }

  for (const key of ["image", "sheetImage"]) {
    const image = record[key];
    if (key === "sheetImage" && image === undefined) continue;
    if (typeof image !== "string" || !IMAGE_PATH_RE.test(image)) {
      errors.push(`${prefix}: "${key}" must be a local /peripherals/*.webp|png|jpg|avif path`);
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

export function parsePeripheralNotes(notes: string): (string | string[])[] {
  const blocks: (string | string[])[] = [];
  for (const line of notes.split("\n")) {
    const text = line.trim();
    if (!text) continue;
    if (!text.startsWith("*")) {
      blocks.push(text);
      continue;
    }

    const items = text.slice(1).split(/\s+\*(?=\s|$)/).map((item) => item.trim()).filter(Boolean);
    if (!items.length) continue;
    const previous = blocks.at(-1);
    if (Array.isArray(previous)) previous.push(...items);
    else blocks.push(items);
  }
  return blocks;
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
const SHEET_DISMISS_VELOCITY = 0.11; // px/ms downward flick threshold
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
