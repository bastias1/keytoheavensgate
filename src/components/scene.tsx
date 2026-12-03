"use client";

import { useEffect, useRef } from "react";
import { startScene } from "@/scene";

/** The Ophanim in the clouds; `lost` makes it the Lost Page's. Stays invisible, leaving the CSS sky, when WebGL is missing or software-only. */
export function Scene({ lost = false }: { lost?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stop: (() => void) | null = null;
    let cancelled = false;
    // Start only once the font is in, so a cancelled effect (React's dev double run) never makes a renderer.
    document.fonts.load('64px "Gate Script"').then(() => {
      if (cancelled) return;
      stop = startScene(ref.current!, lost);
      if (stop) ref.current!.style.opacity = "1";
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [lost]);

  return <canvas ref={ref} aria-hidden className="fixed inset-0 size-full opacity-0 transition-opacity duration-700" />;
}
