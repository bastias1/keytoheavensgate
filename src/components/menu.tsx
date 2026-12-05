"use client";

import { useEffect, useState } from "react";
import { point } from "@/scene/echo";
import { STAR } from "@/scene/symbol";
import { tune } from "@/scene/tune";
import { ramp, way, wayNow } from "@/scene/way";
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
  // Under reduced motion the reveal is already over: readable from the first paint. (`on` is never true on the server.)
  const [skip] = useState(() => on && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [ms, setMs] = useState(skip ? REVEAL : 0); // into the reveal

  useEffect(() => {
    if (!on || skip) return;
    const start = performance.now();
    let id = 0;
    const tick = () => {
      setMs(performance.now() - start);
      if (performance.now() - start < REVEAL) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [on, skip]);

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

type StripProps = (typeof STRIPS)[number] & { seed: number; chosen: string; p: number; choose(): void };

function Strip({ word, href, tilt, pad, seed, chosen, p, choose }: StripProps) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const on = hover || focus || chosen === word;
  // The way through: the chosen Strip snaps forward and the others peel off the edge, one after another.
  const snap = chosen === word ? ramp(p, 0, 0.12) : 0, peel = chosen && chosen !== word ? ramp(p, 0.04 * seed, 0.35 + 0.04 * seed) : 0;
  const transform = chosen
    ? `translateX(calc(${8 + 16 * snap}px - ${peel} * (100% + 3rem))) rotate(${tilt * (1 - snap) - 10 * peel}deg) scale(${1 + 0.15 * snap})`
    : `translateX(${on ? 8 : 0}px) rotate(${tilt}deg)`;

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
      onClick={(e) => {
        // shortcut: the way through is a prototype, played only with `?menu`; built for real in #15. Otherwise, and under
        // reduced motion, the Strip goes straight to its page.
        if (!new URLSearchParams(location.search).has("menu") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        e.preventDefault();
        choose();
      }}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => setFocus(e.currentTarget.matches(":focus-visible"))} // keyboard focus only: a click's focus would outlast the hover
      onBlur={() => setFocus(false)}
      className={`relative origin-left bg-black py-1.5 pl-5 text-xl font-semibold tracking-[0.14em] text-white uppercase outline-none ${chosen ? "" : "transition-transform duration-150 ease-out motion-reduce:transition-none"}`}
      style={{ clipPath: torn(seed), paddingRight: `${pad}rem`, transform }}
    >
      <span aria-hidden>
        <Word key={String(on)} word={word} on={on} />
      </span>
      <svg
        aria-hidden
        viewBox="-29 -51.1 58 88"
        className={`absolute top-1/2 right-4 h-4 -translate-y-1/2 fill-current transition duration-150 motion-reduce:transition-none ${on ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
      >
        <path d={STAR} />
      </svg>
    </a>
  );
}

/** The Menu: the column of Strips under the title, real links, read by their names. Desktop only: hidden on narrow and touch screens. */
export function Menu() {
  const [chosen, setChosen] = useState(""); // the Strip whose way through plays
  const [p, setP] = useState(0); // how far through it is

  /** Plays the way through to `href`, the `?tune` panel's way. */
  const choose = (word: string, href: string) => {
    if (way.word) return;
    const d = { A: tune.wayA, B: tune.wayB, D: tune.wayD }[tune.way] ?? tune.wayA;
    Object.assign(way, { word, href, kind: tune.way, d, start: Infinity, go: tune.goAfter }); // started by the effect below
    setChosen(word);
  };

  useEffect(() => {
    if (!chosen) return;
    way.start = performance.now();
    let id = 0;
    const tick = () => {
      const t = (performance.now() - way.start) / 1000, now = wayNow();
      setP(now);
      if (way.go && t >= way.d) return location.assign(way.href); // through: it stays so while the page goes
      if (now > 0 || t < way.d) id = requestAnimationFrame(tick);
      else {
        way.word = ""; // rewound: back on the page
        setChosen("");
      }
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [chosen]);

  // Back from a page it went to, the browser may restore this one still through: start it on the page again.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      way.word = "";
      setChosen("");
      setP(0);
    };
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, []);

  return (
    <>
      <nav
        aria-label="Menu"
        className={`fixed top-36 left-8 z-10 flex flex-col items-start gap-2.5 max-md:hidden pointer-coarse:hidden ${chosen ? "pointer-events-none" : ""}`}
      >
        {STRIPS.map((s, i) => (
          <Strip key={s.word} {...s} seed={i + 1} chosen={chosen} p={p} choose={() => choose(s.word, s.href)} />
        ))}
      </nav>
      {/* The way's end: white, or black when the Eye shuts. */}
      {chosen && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-20"
          style={{ background: way.kind === "B" ? "#000" : "#fff", opacity: ramp(p, 0.85, 1) }}
        />
      )}
    </>
  );
}
