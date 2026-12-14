import Image from "next/image";
import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { stepScreen, type Project, type ProjectScreen } from "@/lib/projects";
import styles from "./project-screens.module.css";

type InputMode = "pointer" | "keyboard";

function Screenshot({ screen }: { screen: ProjectScreen }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={styles.screen} data-active="">
      {failed ? (
        <span className={styles.fallback}>Preview unavailable. {screen.alt}</span>
      ) : (
        <Image
          src={screen.src}
          width={screen.width}
          height={screen.height}
          alt={screen.alt}
          unoptimized
          draggable={false}
          loading="eager"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

function LightboxControls({ current, total, step }: {
  current: number;
  total: number;
  step: (direction: number, mode: InputMode) => void;
}) {
  return (
    <div className={styles.controls}>
      <span className={styles.counter}>{current + 1} / {total}</span>
      {total > 1 && ([-1, 1] as const).map((direction) => (
        <button
          key={direction}
          type="button"
          className={direction < 0 ? styles.previous : styles.next}
          aria-label={direction < 0 ? "Previous screen" : "Next screen"}
          onClick={(event) => step(direction, event.detail === 0 ? "keyboard" : "pointer")}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
            <path d={direction < 0 ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7"} />
          </svg>
        </button>
      ))}
    </div>
  );
}

export function ProjectScreens({
  project,
  inputMode = "pointer",
  onInputMode,
}: {
  project: Project;
  inputMode?: InputMode;
  onInputMode?: (mode: InputMode) => void;
}) {
  const [selection, setSelection] = useState({ index: 0, direction: 0, inDialog: false });
  const trigger = useRef<HTMLButtonElement | null>(null);
  const lightbox = useRef<HTMLDialogElement>(null);
  const { screens } = project;
  const current = screens[selection.index] ? selection.index : 0;
  const screen = screens[current];

  useLayoutEffect(() => {
    const dialog = lightbox.current;
    return () => {
      trigger.current = null;
      dialog?.close();
    };
  }, []);

  if (!screen) return null;

  function step(direction: number, mode: InputMode, inDialog: boolean) {
    onInputMode?.(mode);
    if (direction === 0) return;
    setSelection({
      index: stepScreen(project, current, direction),
      direction: Math.sign(direction),
      inDialog,
    });
  }

  function handleArrowKeys(event: KeyboardEvent) {
    if (event.metaKey || event.altKey || event.ctrlKey || screens.length < 2) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowRight" ? 1 : -1, "keyboard", !!lightbox.current?.open);
  }

  function expand(event: MouseEvent<HTMLButtonElement>) {
    const mode = event.detail === 0 ? "keyboard" : "pointer";
    trigger.current = event.currentTarget;
    onInputMode?.(mode);
    const dialog = lightbox.current;
    if (dialog) {
      dialog.dataset.input = mode;
      dialog.showModal();
    }
  }

  const image = <Screenshot key={screen.id} screen={screen} />;
  return (
    <figure
      className={styles.gallery}
      data-input={inputMode}
      data-stepped={selection.direction ? (selection.inDialog ? "lightbox" : "preview") : undefined}
      style={{ "--ratio": screen.width / screen.height, "--slide": `${selection.direction * 16}px` } as CSSProperties}
      onKeyDown={handleArrowKeys}
    >
      <div className={styles.frame}>
        <button
          type="button"
          className={styles.preview}
          data-preview=""
          aria-label={`Zoom in on ${screen.label}`}
          aria-haspopup="dialog"
          onClick={expand}
        >
          {image}
        </button>
        {screens.length > 1 && ([-1, 1] as const).map((direction) => (
          <button
            key={direction}
            type="button"
            className={direction < 0 ? styles.edgePrev : styles.edgeNext}
            aria-label={direction < 0 ? "Previous screen" : "Next screen"}
            onClick={(event) => step(direction, event.detail === 0 ? "keyboard" : "pointer", false)}
          >
            <span className={styles.edgeBadge} aria-hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d={direction < 0 ? "m15 5-7 7 7 7" : "m9 5 7 7-7 7"} />
              </svg>
            </span>
          </button>
        ))}
      </div>
      <dialog
        className={styles.lightbox}
        ref={lightbox}
        aria-modal="true"
        aria-label={`${project.name} screens`}
        data-input={inputMode}
        onClose={() => {
          if (!trigger.current) return;
          setSelection({ index: current, direction: 0, inDialog: false });
          trigger.current.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <button
          type="button"
          className={styles.close}
          aria-label="Close"
          onClick={() => lightbox.current?.close()}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
            <path d="m4 4 16 16M4 20 20 4" />
          </svg>
        </button>
        <div className={styles.enlarged}>{image}</div>
        <div className={styles.legend}>
          <div aria-live="polite" aria-atomic="true">
            <h2>{screen.label}</h2>
            <p>{screen.caption}</p>
          </div>
          <LightboxControls current={current} total={screens.length} step={(dir, mode) => step(dir, mode, true)} />
        </div>
      </dialog>
      <figcaption className={styles.caption}>
        <span className={styles.counter}>{current + 1} / {screens.length}</span>
        <p aria-live="polite" aria-atomic="true">
          <span className="sr-only">{screen.label}, {current + 1} of {screens.length}. </span>
          <strong>{screen.label}</strong> — {screen.caption}
        </p>
        <button type="button" className={styles.expand} aria-haspopup="dialog" onClick={expand}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
            <path d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7" />
          </svg>
          Expand
        </button>
      </figcaption>
    </figure>
  );
}
