"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const WORD = "keytoheavensgate";
// One loop, in ms: type in Gate Script, turn readable left to right, hold, delete, pause.
const TYPE = 1000, REVEAL = 800, HOLD = 4000, DELETE = 600, PAUSE = 1500;
const LOOP = TYPE + REVEAL + HOLD + DELETE + PAUSE;
const FLICKER = 120; // each letter flickers between the two scripts this long before it settles

/** What the title shows `ms` into the loop: how many letters, and which of them are still Gate Script. */
export function titleAt(ms: number) {
  const n = WORD.length;
  const t = ms % LOOP;
  if (t < TYPE) return { shown: Math.ceil((t / TYPE) * n), gate: () => true };
  if (t < TYPE + REVEAL) {
    const r = t - TYPE;
    return {
      shown: n,
      gate: (i: number) => {
        const since = r - (i / n) * (REVEAL - FLICKER);
        return since < 0 || (since < FLICKER && Math.floor(since / 40) % 2 === 0);
      },
    };
  }
  if (t < TYPE + REVEAL + HOLD) return { shown: n, gate: () => false };
  const d = t - TYPE - REVEAL - HOLD;
  return { shown: d < DELETE ? Math.floor((1 - d / DELETE) * n) : 0, gate: () => false };
}

/**
 * The page's only words: "keytoheavensgate", written in Gate Script, turning readable, then deleted, on a loop.
 * `home`: it links back to the Front Page (on the Lost Page).
 */
export function Title({ home = false }: { home?: boolean }) {
  // null: the readable word, still. That is the first paint, and all that reduced motion ever shows.
  const [ms, setMs] = useState<number | null>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    const id = setInterval(() => setMs(performance.now() - start), 40);
    return () => clearInterval(id);
  }, []);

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
  // The letters are hidden from screen readers, so the name sits on the link when there is one, else on the h1.
  return (
    <h1 aria-label={home ? undefined : WORD} className="fixed top-2 left-4 z-10 flex h-20 items-center text-lg font-medium tracking-[0.02em] sm:top-3 sm:left-8 sm:h-28">
      {home ? (
        <Link href="/" aria-label={WORD} className="flex h-full items-center">
          {letters}
        </Link>
      ) : (
        letters
      )}
    </h1>
  );
}
