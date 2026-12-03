"use client";

import { useEffect, useRef, useState } from "react";
import { startScene } from "@/scene";

/** The Ophanim in the clouds; `lost` makes it the Lost Page's. Stays invisible, leaving the CSS sky, when WebGL is missing or software-only. */
export function Scene({ lost = false }: { lost?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0); // bumped by a `?tune` restart, for a fresh canvas and WebGL context

  useEffect(() => {
    let stop: (() => void) | null = null;
    let cancelled = false;
    // Start only once the fonts are in (the Lost Page's Bands also write in the page's sans), so a cancelled effect
    // (React's dev double run) never makes a renderer.
    const sans = getComputedStyle(document.documentElement).getPropertyValue("--font-instrument");
    Promise.all([document.fonts.load('64px "Gate Script"'), document.fonts.load(`64px ${sans}`)]).then(() => {
      if (cancelled) return;
      stop = startScene(ref.current!, lost, () => setRun((r) => r + 1));
      if (stop) ref.current!.style.opacity = "1";
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [lost, run]);

  return <canvas key={run} ref={ref} aria-hidden className="fixed inset-0 size-full opacity-0 transition-opacity duration-700" />;
}
