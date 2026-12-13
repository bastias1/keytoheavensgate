"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { arrive } from "@/scene/way";
import { Title } from "../title";
import { BandStudy } from "./band-study";
import type { Inspect } from "./collection";
import { Inspection } from "./inspection";
import { Orbit } from "./orbit";
import styles from "./studio.module.css";

export default function PeripheralsView() {
  if (process.env.NODE_ENV === "development") {
    return <Suspense fallback={<Studio />}><Preview /></Suspense>;
  }
  return <Studio />;
}

function Preview() {
  const params = useSearchParams();
  const bands = !params.has("orbit");
  return <Studio key={String(bands)} bands={bands} tuning={params.has("tune")} />;
}

function Studio({ bands = true, tuning = false }: { bands?: boolean; tuning?: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [selection, setSelection] = useState<{ index: number; from: DOMRect } | null>(null);

  useEffect(() => {
    const root = scene.current!;
    const settings = { bands, orbit: 1, scale: 1 };
    let stop: (() => void) | undefined;
    let panel: { destroy(): void } | undefined;
    let cancelled = false;
    let frame = 0;
    const reveal = () => {
      if (!cancelled && !frame) frame = requestAnimationFrame(arrive);
    };
    const font = document.fonts.load('64px "Gate Script"').catch(() => undefined);
    const images = Array.from(root.querySelectorAll<HTMLImageElement>("[data-satellite] img"));
    const decoded = Promise.allSettled(images.map((image) => image.decode()));
    Promise.all([import("@/scene/peripheral-orbit"), font, decoded]).then(([{ startOrbit }]) => {
      if (cancelled) return;
      stop = startOrbit(root, settings, reveal);
      if (!stop) reveal();
    }).catch(reveal);
    if (process.env.NODE_ENV === "development" && tuning) {
      import("./settings").then(({ openPanel }) => {
        if (!cancelled) panel = openPanel(root.parentElement!, settings);
      });
    }
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      panel?.destroy();
      stop?.();
    };
  }, [bands, tuning]);

  const inspect: Inspect = (index, event) => {
    trigger.current = event.currentTarget;
    const source = scene.current!.querySelectorAll("[data-satellite] img")[index];
    setSelection({ index, from: source.getBoundingClientRect() });
  };

  function close() {
    setSelection(null);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }

  return (
    <main className={styles.studio} data-bands={bands || undefined} aria-label="Peripherals">
      <Title home />
      <div ref={scene} className={styles.scene} inert={!!selection}>
        {process.env.NODE_ENV === "development" && !bands ? <Orbit inspect={inspect} /> : <BandStudy inspect={inspect} />}
      </div>
      {selection && <Inspection initial={selection} close={close} />}
    </main>
  );
}
