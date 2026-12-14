"use client";

import Link from "next/link";
import { type CSSProperties, useContext, useEffect, useState } from "react";
import { tune } from "@/scene/tune";
import { easeInOut, easeOut, way } from "@/scene/way";
import { WayFrame, playWay } from "./menu";
import { stillGate } from "./reveal";

const WORD = "keytoheavensgate";
// One loop, in ms: type in Gate Script, turn readable left to right, hold, delete, pause.
const TYPE = 1000, REVEAL = 800, HOLD = 4000, DELETE = 600, PAUSE = 1500;
const LOOP = TYPE + REVEAL + HOLD + DELETE + PAUSE;

/** What the title shows `ms` into the loop: how many letters, and which of them are still Gate Script. */
function titleAt(ms: number) {
  const n = WORD.length;
  const t = ms % LOOP;
  if (t < TYPE) return { shown: Math.ceil((t / TYPE) * n), gate: () => true };
  if (t < TYPE + REVEAL) return { shown: n, gate: (i: number) => stillGate(t - TYPE, i, n, REVEAL) };
  if (t < TYPE + REVEAL + HOLD) return { shown: n, gate: () => false };
  const d = t - TYPE - REVEAL - HOLD;
  return { shown: d < DELETE ? Math.floor((1 - d / DELETE) * n) : 0, gate: () => false };
}

/**
 * The site's title: "keytoheavensgate", written in Gate Script, turning readable, then deleted, on a loop.
 * `home`: it links back to the Front Page (on the Lost Page and Peripherals Page).
 * `flow`: renders in document flow inside a scrollable page header instead of fixed to the viewport.
 */
export function Title({ home = false, flow = false, as = "h1" }: { home?: boolean; flow?: boolean; as?: "h1" | "div" }) {
  // null: the readable word, still. That is the first paint, and all that reduced motion ever shows.
  const [ms, setMs] = useState<number | null>(null);
  const { chosen, progress: p } = useContext(WayFrame);

  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    let id: ReturnType<typeof setInterval> | undefined;
    function sync() {
      if (query.matches) {
        if (id !== undefined) {
          clearInterval(id);
          id = undefined;
        }
        setMs(null);
      } else if (id === undefined) {
        const start = performance.now();
        id = setInterval(() => setMs(performance.now() - start), 40);
      }
    }
    sync();
    query.addEventListener("change", sync);
    return () => {
      if (id !== undefined) clearInterval(id);
      query.removeEventListener("change", sync);
    };
  }, []);

  let wayStyle: CSSProperties | undefined;
  if (p > 0) {
    if (way.kind === "K") {
      // Hold still through blink + hitstop (p < 0.34), slip right with the upper half-plane, then part upward.
      const slip = easeOut(p, 0.34, 0.54) * 48 * tune.wayStrength;
      const part = easeInOut(p, 0.48, 0.92) * -140;
      wayStyle = {
        transform: `translate3d(${slip}px, ${part}px, 0)`,
        opacity: 1 - easeOut(p, 0.52, 0.88),
      };
    } else if (way.kind === "H") {
      // Snappy fade + slide left as the upper torn tape slams across from the right.
      const out = easeOut(p, 0.12, 0.32);
      wayStyle = {
        transform: `translate3d(${-16 * out}px, 0, 0)`,
        opacity: 1 - out,
      };
    } else {
      const out = easeOut(p, 0, 0.28);
      wayStyle = {
        transform: `translate3d(0, ${-8 * out}px, 0)`,
        opacity: 1 - out,
      };
    }
  }

  const still = ms === null;
  const { shown, gate } = titleAt(ms ?? TYPE + REVEAL);
  const letters = (
    <>
      {/* The symbol, the site icon as a mask, so it takes the title's colour. */}
      <span aria-hidden className="mr-3 size-20 shrink-0 bg-current [mask:url(/icon.svg)_center/contain_no-repeat] sm:size-28" />
      {[...WORD.slice(0, shown)].map((c, i) => (
        <span key={i} aria-hidden className={gate(i) ? "font-gate" : undefined}>
          {c}
        </span>
      ))}
      {!still && <span aria-hidden className="ml-0.5 h-5 w-px bg-current [animation:caret_1s_steps(1)_infinite]" />}
    </>
  );
  // The letters are hidden from screen readers, so the name sits on the link when there is one, else on the heading.
  const Tag = as;
  const placement = flow
    ? "relative z-10 flex h-20 items-center text-lg font-medium tracking-[0.02em] sm:h-28"
    : "fixed top-2 left-4 z-10 flex h-20 items-center text-lg font-medium tracking-[0.02em] sm:top-3 sm:left-8 sm:h-28";
  return (
    <Tag
      aria-label={home ? undefined : WORD}
      className={`${placement} ${chosen ? "pointer-events-none" : ""}`}
      style={wayStyle}
    >
      {home ? (
        <Link
          href="/"
          aria-label={WORD}
          className="flex h-full items-center outline-none focus-visible:underline"
          onNavigate={(event) => {
            if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            event.preventDefault();
            if (!document.documentElement.dataset.arrival) playWay("home", "/");
          }}
        >
          {letters}
        </Link>
      ) : (
        letters
      )}
    </Tag>
  );
}
