export type ProjectSlug = string;

export interface ProjectLink {
  readonly kind: "live" | "download" | "source";
  readonly label: string;
  readonly href: string;
  readonly note?: string;
}

export interface ProjectScreen {
  readonly id: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly label: string;
  readonly caption: string;
  readonly alt: string;
}

export interface Project {
  readonly slug: ProjectSlug;
  readonly order: string;
  readonly name: string;
  readonly category: string;
  readonly status: string;
  readonly summary: string;
  readonly companionNote?: {
    readonly text: string;
    readonly targetSlug: ProjectSlug;
    readonly targetName: string;
  };
  readonly highlights: readonly string[];
  readonly stack: readonly string[];
  readonly links: readonly ProjectLink[];
  readonly screens: readonly ProjectScreen[];
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validateLink(link: unknown, prefix: string, errors: string[]) {
  if (!isRecord(link)) {
    errors.push(`${prefix}: expected a link`);
    return;
  }
  const { kind, label, href, note } = link;
  if (kind !== "live" && kind !== "download" && kind !== "source") errors.push(`${prefix}: invalid kind`);
  if (!hasText(label)) errors.push(`${prefix}: missing label`);
  if (note !== undefined && !hasText(note)) errors.push(`${prefix}: empty note`);
  if (!hasText(href) || !href.startsWith("https://") || !URL.canParse(href)) {
    errors.push(`${prefix}: expected an HTTPS URL`);
  }
}

const SCREEN_PATH = /^\/projects\/(?:[\w-]+\/)*[\w-][\w.-]*\.(webp|png|jpe?g|avif)$/;

function validateScreens(screens: readonly unknown[], prefix: string, errors: string[]) {
  const ids = new Set<string>();
  screens.forEach((screen, i) => {
    const path = `${prefix}.screens[${i}]`;
    if (!isRecord(screen)) {
      errors.push(`${path}: expected a screen`);
      return;
    }
    for (const key of ["id", "label", "caption", "alt"]) {
      if (!hasText(screen[key])) errors.push(`${path}: missing ${key}`);
    }
    for (const key of ["width", "height"]) {
      const value = screen[key];
      if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
        errors.push(`${path}: ${key} must be a positive integer`);
      }
    }
    if (hasText(screen.id)) {
      if (ids.has(screen.id)) errors.push(`${path}: duplicate screen id "${screen.id}"`);
      ids.add(screen.id);
    }
    if (!hasText(screen.src) || !SCREEN_PATH.test(screen.src)) {
      errors.push(`${path}: src must be a local image under /projects/`);
    }
  });
}

export function validateProjects(entries: readonly unknown[]): string[] {
  if (!Array.isArray(entries) || !entries.length) return ["The Projects Page requires at least one Project."];
  const errors: string[] = [];
  const names = new Map<string, unknown>();
  entries.forEach((entry, index) => {
    const prefix = `project[${index}]`;
    if (!isRecord(entry)) {
      errors.push(`${prefix}: expected a Project`);
      return;
    }
    for (const key of ["order", "name", "category", "status", "summary"]) {
      if (!hasText(entry[key])) errors.push(`${prefix}: missing ${key}`);
    }
    for (const key of ["highlights", "stack", "links", "screens"]) {
      const values = entry[key];
      if (!Array.isArray(values) || !values.length) {
        errors.push(`${prefix}: expected non-empty ${key}`);
      } else if (key === "links") {
        values.forEach((link, i) => validateLink(link, `${prefix}.links[${i}]`, errors));
      } else if (key === "screens") {
        validateScreens(values, prefix, errors);
      } else if (!values.every(hasText)) {
        errors.push(`${prefix}: invalid ${key}`);
      }
    }
    const { slug } = entry;
    if (typeof slug !== "string" || !SLUG.test(slug)) {
      errors.push(`${prefix}: invalid lowercase slug`);
    } else if (names.has(slug)) {
      errors.push(`${prefix}: duplicate slug "${slug}"`);
    } else {
      names.set(slug, entry.name);
    }
  });

  entries.forEach((entry, index) => {
    if (!isRecord(entry) || entry.companionNote === undefined) return;
    const prefix = `project[${index}].companionNote`;
    const note = entry.companionNote;
    if (!isRecord(note) || !hasText(note.text)) {
      errors.push(`${prefix}: missing text`);
    } else if (!hasText(note.targetSlug) || note.targetSlug === entry.slug || !names.has(note.targetSlug)) {
      errors.push(`${prefix}: targetSlug must refer to another Project`);
    } else if (names.get(note.targetSlug) !== note.targetName) {
      errors.push(`${prefix}: targetName must match the linked Project`);
    }
  });
  return errors;
}

export function defineProjects(entries: readonly Project[]): readonly Project[] {
  const errors = validateProjects(entries);
  if (errors.length) throw new Error(errors.join("\n"));
  return entries;
}

function projectIndex(projects: readonly Project[], slug: string | null | undefined): number {
  if (!projects.length) throw new Error("The Projects Page requires at least one Project.");
  return Math.max(0, projects.findIndex((project) => project.slug === slug));
}

function stepIndex(current: number, delta: number, total: number): number {
  if (!Number.isSafeInteger(current) || !Number.isSafeInteger(delta)) {
    throw new RangeError("The index and step must be integers.");
  }
  return ((current % total) + (delta % total) + 2 * total) % total;
}

export function resolveProject(projects: readonly Project[], slug: string | null | undefined): Project {
  return projects[projectIndex(projects, slug)];
}

export function stepProject(projects: readonly Project[], currentSlug: string, delta: number): Project {
  const current = projectIndex(projects, currentSlug);
  return projects[stepIndex(current, delta, projects.length)];
}

export function stepScreen(project: Project, currentIndex: number, delta: number): number {
  if (!project.screens.length) throw new Error("A Project requires at least one screen.");
  return stepIndex(currentIndex, delta, project.screens.length);
}

/** Match URLSearchParams.get when Next.js supplies repeated values as an array. */
export function readProjectSlugFromSearch(
  search: string | URLSearchParams | Record<string, string | string[] | undefined>,
): ProjectSlug | null {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const value = params instanceof URLSearchParams ? params.get("project") : params.project;
  const slug = Array.isArray(value) ? value[0] : value;
  return slug && SLUG.test(slug) ? slug : null;
}

export function buildProjectSearch(slug: ProjectSlug): string {
  return `?${new URLSearchParams({ project: slug })}`;
}
