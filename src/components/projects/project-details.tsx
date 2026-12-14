import type { Project } from "@/lib/projects";
import { torn } from "../torn";
import styles from "./projects-stage.module.css";

export function ProjectDetails({
  project,
  onSelect,
}: {
  project: Project;
  onSelect: (slug: string, mode: "pointer" | "keyboard") => void;
}) {
  const { companionNote } = project;
  return (
    <header className={styles.details}>
      <div>
        <div className={styles.category}>
          <span>{project.category} · {project.status}</span>
          {companionNote && (
            <button
              className={styles.companion}
              type="button"
              onClick={(event) => onSelect(companionNote.targetSlug, event.detail === 0 ? "keyboard" : "pointer")}
            >
              {companionNote.text} <span>{companionNote.targetName}</span>
            </button>
          )}
        </div>
        <h1>{project.name}</h1>
        <p className={styles.summary}>{project.summary}</p>
      </div>
      <div className={styles.actions}>
        {project.links.map(({ href, kind, label, note }) => (
          <div key={href}>
            <a href={href} target="_blank" rel="noopener noreferrer">
              {kind !== "source" && <span className={styles.tape} style={{ clipPath: torn(5, 6) }} />}
              {label}
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <path d={kind === "download" ? "M10 1v12m-5-5 5 5 5-5M3 15v3h14v-3" : "M3 17 17 3M4 3h13v13"} />
              </svg>
            </a>
            {note && <small>{note}</small>}
          </div>
        ))}
      </div>
    </header>
  );
}

export function ProjectFooter({ project }: { project: Project }) {
  return (
    <aside className={styles.notes} aria-label="Highlights and stack">
      <ul className={styles.highlights} aria-label="Highlights">
        {project.highlights.map((text) => <li key={text}>{text}</li>)}
      </ul>
      <p className={styles.stack}><strong>Stack</strong><span>{project.stack.join(" · ")}</span></p>
    </aside>
  );
}
