"use client";

import { useEffect, useRef, useState } from "react";
import { startPeripheralViewer } from "@/scene/peripheral-viewer";

interface PeripheralStage3DProps {
  readonly name: string;
  readonly image: string;
  readonly model: string;
}

/**
 * On-demand single-canvas 3D viewer mounted exclusively inside the open detail view for 3D-enabled Peripherals.
 * Renders the crisp 2D image immediately as a poster, crossfades with a subtle blur(2px) mask once the .glb
 * renders its first frame, and falls back silently to the 2D image if WebGL is unavailable or loading fails.
 */
export function PeripheralStage3D({ name, image, model }: PeripheralStage3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return startPeripheralViewer(canvas, model, {
      onReady: () => setStatus("ready"),
      onFallback: () => setStatus("fallback"),
    });
  }, [model]);

  const ready = status === "ready";

  return (
    <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[#f2f6fa] select-none md:aspect-auto md:h-full md:min-h-[420px]">
      {status !== "fallback" && (
        <canvas
          ref={canvasRef}
          data-ready={ready ? "true" : "false"}
          aria-label={`Interactive 3D view of ${name}. Drag to rotate.`}
          className="peripheral-stage-canvas absolute inset-0 size-full cursor-grab touch-none active:cursor-grabbing"
        />
      )}

      {/* 2D image serves as instant poster while loading and silent fallback when WebGL is unavailable. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image}
        alt={name}
        data-ready={ready ? "true" : "false"}
        className="peripheral-stage-poster relative z-10 size-full object-contain"
        draggable={false}
      />

      {ready && (
        <span
          aria-hidden
          className="pointer-events-none absolute right-3.5 bottom-3.5 z-20 rounded-full border border-[rgba(31,42,51,0.12)] bg-white/80 px-2.5 py-1 text-[11px] font-medium tracking-[0.06em] text-[#1f2a33]/75 uppercase backdrop-blur-sm"
        >
          Drag to orbit
        </span>
      )}
    </div>
  );
}
