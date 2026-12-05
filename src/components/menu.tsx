"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { point } from "@/scene/echo";
import { STAR } from "@/scene/symbol";
import { stillGate } from "./reveal";

// Placeholder labels. `pad` varies the Strips' lengths, `tilt` is in degrees.
const STRIPS = [
  { word: "videos", href: "https://videos.keytoheavensgate.me", tilt: -1.2, pad: 6 },
  { word: "archive", href: "/archive", tilt: 1.4, pad: 2.25 },
  { word: "about", href: "/about", tilt: -0.6, pad: 3 },
  { word: "contact", href: "/contact", tilt: 1, pad: 7.5 },
];
const REVEAL = 300; // ms for a pointed-at Strip's word to turn readable

/** A clip-path with torn left and right ends, the same jags every time for one `seed`. */
function torn(seed: number) {
  // The shaders' usual sin hash: a stable pseudo-random jag, 1-10 px in, for each point.
  const jag = (k: number) => 1 + ((Math.abs(Math.sin(seed * 12.9898 + k * 78.233)) * 43758.5453) % 1) * 9;
  const ys = Array.from({ length: 9 }, (_, k) => (k / 8) * 100);
  const right = ys.map((y, k) => `calc(100% - ${jag(k).toFixed(1)}px) ${y}%`);
  const left = ys.map((y, k) => `${jag(k + 9).toFixed(1)}px ${100 - y}%`);
  return `polygon(${[...right, ...left].join(",")})`;
}

/** A Strip's word: Gate Script at rest; `on`, it turns readable with the title's flicker. Remount it to replay. */
function Word({ word, on }: { word: string; on: boolean }) {
  const [ms, setMs] = useState(0); // into the reveal

  useEffect(() => {
    if (!on) return;
    const start = performance.now();
    let id = 0;
    const tick = () => {
      setMs(performance.now() - start);
      if (performance.now() - start < REVEAL) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [on]);

  // Each letter stacks both scripts in one cell, so the Strip keeps its width while they swap.
  return [...word].map((c, i) => {
    const gate = !on || stillGate(ms, i, word.length, REVEAL);
    return (
      <span key={i} className="inline-grid justify-items-center">
        <span className={`font-gate [grid-area:1/1] ${gate ? "" : "invisible"}`}>{c}</span>
        <span className={`[grid-area:1/1] ${gate ? "invisible" : ""}`}>{c}</span>
      </span>
    );
  });
}

function Strip({ word, href, tilt, pad, seed }: (typeof STRIPS)[number] & { seed: number }) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const on = hover || focus;

  // The Bands take up the word while it is pointed at.
  useEffect(() => {
    if (!on) return;
    point(word, true);
    return () => point(word, false);
  }, [on, word]);

  return (
    <a
      href={href}
      aria-label={word}
      // Clicks are held until the way through is built (its own ticket).
      onClick={(e) => e.preventDefault()}
      onAuxClick={(e) => e.preventDefault()}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => setFocus(e.currentTarget.matches(":focus-visible"))} // keyboard focus only: a click's focus would outlast the hover
      onBlur={() => setFocus(false)}
      className="relative bg-black py-1.5 pl-5 text-xl font-semibold tracking-[0.14em] text-white uppercase outline-none transition-transform duration-150 ease-out"
      style={{ clipPath: torn(seed), paddingRight: `${pad}rem`, transform: `translateX(${on ? 8 : 0}px) rotate(${tilt}deg)` }}
    >
      <span aria-hidden>
        <Word key={String(on)} word={word} on={on} />
      </span>
      <svg
        aria-hidden
        viewBox="-29 -51.1 58 88"
        className={`absolute top-1/2 right-4 h-4 -translate-y-1/2 fill-current transition duration-150 ${on ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
      >
        <path d={STAR} />
      </svg>
    </a>
  );
}

const noSubscribe = () => () => {};

/** The Menu: the column of Strips under the title. A prototype, only with `?menu`, and only on a desktop. */
export function Menu() {
  const show = useSyncExternalStore(noSubscribe, () => new URLSearchParams(location.search).has("menu"), () => false);
  if (!show) return null;
  return (
    <nav aria-label="Menu" className="fixed top-36 left-8 z-10 flex flex-col items-start gap-2.5 max-md:hidden pointer-coarse:hidden">
      {STRIPS.map((s, i) => (
        <Strip key={s.word} {...s} seed={i + 1} />
      ))}
    </nav>
  );
}
