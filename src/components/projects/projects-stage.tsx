"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { PROJECTS } from "@/data/projects";
import { buildProjectSearch, readProjectSlugFromSearch, resolveProject, stepProject, type Project } from "@/lib/projects";
import { arrive } from "@/scene/way";
import { Title } from "../title";
import { torn } from "../torn";
import { ProjectDetails, ProjectFooter } from "./project-details";
import { ProjectScreens } from "./project-screens";
import styles from "./projects-stage.module.css";

const KEYBOARD_KEYS = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " "]);

export function ProjectsStage({
  projects = PROJECTS,
  initialSlug,
}: {
  projects?: readonly Project[];
  initialSlug?: string | null;
}) {
  const [slug, setSlug] = useState<string | null | undefined>(initialSlug);
  const [inputMode, setInputMode] = useState<"pointer" | "keyboard">("pointer");
  const resolved = slug !== undefined;
  const project = resolved && projects.length ? resolveProject(projects, slug) : undefined;
  const stage = useRef<HTMLElement>(null);
  const index = useRef<HTMLDivElement>(null);
  const restoreHistoryFocus = useRef(false);

  useLayoutEffect(() => {
    function readLocation(fromPopstate: boolean) {
      if (fromPopstate && stage.current?.querySelector("dialog[open]")) {
        restoreHistoryFocus.current = true;
      }
      setSlug(readProjectSlugFromSearch(window.location.search) ?? projects[0]?.slug ?? null);
    }
    readLocation(false);
    const onPopstate = () => readLocation(true);
    window.addEventListener("popstate", onPopstate);
    return () => window.removeEventListener("popstate", onPopstate);
  }, [projects]);

  useEffect(() => {
    if (!restoreHistoryFocus.current || !project) return;
    restoreHistoryFocus.current = false;
    const position = projects.indexOf(project);
    if (position >= 0) index.current?.querySelectorAll("button")[position]?.focus();
  }, [project, projects]);

  // Wait for the deep-linked preview once selection is resolved. Scope the handoff
  // to each visible lifetime so returning through Arrival reveals cleanly.
  useEffect(() => {
    if (!resolved) return;
    let done = false;
    function reveal() {
      if (done) return;
      done = true;
      window.clearTimeout(timeout);
      arrive();
    }
    const timeout = window.setTimeout(reveal, 1800);
    const frame = requestAnimationFrame(() => {
      const image = stage.current?.querySelector<HTMLImageElement>("[data-preview] [data-active] img");
      if (image) image.decode().then(reveal, reveal);
      else reveal();
    });
    return () => {
      done = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, [resolved]);

  function select(next: Project, mode: "pointer" | "keyboard") {
    setInputMode(mode);
    if (next === project) return;
    window.history.pushState(null, "", buildProjectSearch(next.slug));
    setSlug(next.slug);
  }

  function focusProject(next: Project, mode: "pointer" | "keyboard") {
    select(next, mode);
    index.current?.querySelectorAll("button")[projects.indexOf(next)]?.focus();
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, from: Project) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key)) return;
    event.preventDefault();
    if (key === "Home") focusProject(projects[0], "keyboard");
    else if (key === "End") focusProject(projects[projects.length - 1], "keyboard");
    else focusProject(stepProject(projects, from.slug, key === "ArrowRight" || key === "ArrowDown" ? 1 : -1), "keyboard");
  }

  return (
    <main
      className={styles.stage}
      ref={stage}
      aria-label="Projects"
      data-input={inputMode}
      onPointerDown={() => setInputMode("pointer")}
      onKeyDownCapture={(event) => {
        if (!event.altKey && !event.ctrlKey && !event.metaKey && KEYBOARD_KEYS.has(event.key)) {
          setInputMode("keyboard");
        }
      }}
    >
      <div className={styles.scroll}>
        <div className={styles.layout}>
          <header className={styles.header}>
            <div className={styles.title}><Title home flow as="div" /></div>
            <div className={styles.index} ref={index} role="group" aria-label="Choose a project">
              {projects.map((entry, i) => (
                <button
                  type="button"
                  key={entry.slug}
                  aria-pressed={entry === project}
                  onClick={(event) => select(entry, event.detail === 0 ? "keyboard" : "pointer")}
                  onKeyDown={(event) => navigate(event, entry)}
                >
                  <span className={styles.number}>
                    <span className={styles.mark} style={{ clipPath: torn(i + 1, 4) }} />
                    <span className={styles.order}>{entry.order}</span>
                    <span className={styles.script} aria-hidden>{entry.slug.slice(0, 2)}</span>
                  </span>
                  {entry.name.replace(/^keytoheavensgate /, "")}
                </button>
              ))}
            </div>
          </header>
          <div className={styles.editorial}>
            <p className="sr-only" aria-live="polite" aria-atomic="true">{project?.name}</p>
            {!resolved && projects.length > 0 ? (
              <div className={styles.pending} aria-hidden="true" />
            ) : project ? (
              <article key={project.slug} aria-label={project.name}>
                <ProjectDetails
                  project={project}
                  onSelect={(target, mode) => focusProject(resolveProject(projects, target), mode)}
                />
                <div className={styles.showcase}>
                  <ProjectScreens project={project} inputMode={inputMode} onInputMode={setInputMode} />
                  <ProjectFooter project={project} />
                </div>
              </article>
            ) : <p>No projects available.</p>}
          </div>
        </div>
      </div>
    </main>
  );
}
