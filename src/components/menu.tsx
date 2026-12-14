"use client";

import { usePathname, useRouter } from "next/navigation";
import { type CSSProperties, type ReactNode, createContext, useContext, useEffect, useMemo, useState } from "react";
import { WORDS, point } from "@/scene/echo";
import { STAR } from "@/scene/symbol";
import { tune, tuning } from "@/scene/tune";
import {
  HOLD,
  STAGGER_OFFSETS,
  arrive,
  coverArrival,
  easeInOut,
  easeOut,
  onWayChange,
  resetWay,
  span,
  startWay,
  way,
  wayEndColor,
  wayNow,
} from "@/scene/way";
import { stillGate } from "./reveal";
import { torn } from "./torn";

// One per word, in order. `pad` varies the Strips' lengths, `tilt` is in degrees.
const STRIPS = [
  { href: "/projects", tilt: -1.2, pad: 6 },
  { href: "/peripherals", tilt: 1.4, pad: 2.75 },
  { href: "/about", tilt: -0.6, pad: 3 },
  { href: "/contact", tilt: 1, pad: 7.5 },
].map((s, i) => ({ word: WORDS[i], ...s }));
const CLIENT_ROUTES = new Set(["/", "/projects", "/peripherals"]);
const STUCK = 8000; // ms the way waits, through, for the next page before it gives this one back
const REVEAL = 300; // ms for a pointed-at Strip's word to turn readable
export const WayFrame = createContext({ chosen: "", progress: 0 });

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

type StripProps = (typeof STRIPS)[number] & {
  seed: number;
  unChosenIndex: number;
  chosen: string;
  p: number;
  reduce: boolean;
  choose(): void;
};

function Strip({ word, href, tilt, pad, seed, unChosenIndex, chosen, p, reduce, choose }: StripProps) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const clipPath = useMemo(() => torn(seed), [seed]);
  const on = hover || focus || chosen === word;

  // The way through: chosen Strip snaps & clears (or recoils into H's slash); unchosen Strips peel off-left with non-uniform stagger.
  let transform: string;
  let opacity: number | undefined;
  if (!chosen) {
    transform = `translate3d(${on && !reduce ? 8 : 0}px, 0, 0) rotate(${tilt}deg)`;
  } else if (chosen === word) {
    if (way.kind === "H") {
      const recoil = easeOut(p, 0, 0.08);
      const launch = easeOut(p, 0.08, 0.14);
      transform = `translate3d(${8 * (1 - recoil) + 16 * launch}px, 0, 0) rotate(${tilt}deg) scale(${1 - 0.03 * recoil})`;
      opacity = 1 - launch;
    } else {
      const snap = easeOut(p, 0, 0.14);
      const leave = easeInOut(p, 0.28, 0.56);
      transform = `translate3d(calc(${8 + 16 * snap}px - ${leave} * (100% + 5rem)), 0, 0) rotate(${tilt * (1 - snap) - 8 * leave}deg) scale(${1 + 0.12 * snap - 0.15 * leave})`;
      opacity = 1 - easeOut(p, 0.46, 0.56);
    }
  } else {
    const delay = STAGGER_OFFSETS[unChosenIndex] ?? 0.12;
    const peel = easeInOut(p, delay, delay + 0.32);
    transform = `translate3d(calc(${peel} * (-100% - 3rem)), 0, 0) rotate(${tilt - 10 * peel}deg)`;
  }

  // Its Band levels out while it is pointed at.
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
        // Under reduced motion, or opened in a new tab or window, the link goes straight to its page.
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        e.preventDefault();
        choose();
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHover(false);
      }}
      onFocus={(e) => setFocus(e.currentTarget.matches(":focus-visible"))} // keyboard focus only: a click's focus would outlast the hover
      onBlur={() => setFocus(false)}
      className={`relative origin-left bg-black py-1.5 pl-5 text-xl font-semibold tracking-[0.14em] text-white uppercase outline-none ${chosen ? "" : "transition-[transform,scale] duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"}`}
      style={{ clipPath, paddingRight: `${pad}rem`, transform, opacity }}
    >
      <span aria-hidden>
        <Word key={String(on)} word={word} on={on} />
      </span>
      <svg
        aria-hidden
        viewBox="-29 -51.1 58 88"
        className={`absolute top-1/2 right-4 h-4 -translate-y-1/2 fill-current transition-[transform,opacity] duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:scale-100 motion-reduce:transition-none ${on ? "scale-100 opacity-100" : "scale-95 opacity-0"}`}
      >
        <path d={STAR} />
      </svg>
    </a>
  );
}

// The slash's three tapes, which cover the screen between them.
const TAPES = {
  upper: "absolute -top-[6vh] -left-[17.5vw] h-[44vh] w-[135vw] bg-black",
  lower: "absolute -bottom-[6vh] -left-[17.5vw] h-[44vh] w-[135vw] bg-black",
  center: "absolute top-[30vh] -left-[17.5vw] h-[40vh] w-[135vw] bg-black",
};

/** Candidate H: interlocking ragged black tapes carrying the chosen Menu word, finishing on #000 (dark) or ripping open to #fff (light). */
function TornSlash({ word, seed, nativeTilt, p }: { word: string; seed: number; nativeTilt: number; p: number }) {
  const clips = useMemo(
    () => ({
      center: torn(seed + 5),
      upper: torn(seed + 11),
      lower: torn(seed + 23),
    }),
    [seed],
  );

  const tilt = Math.max(-3.5, Math.min(3.5, nativeTilt * tune.wayStrength));
  const dark = way.polarity === "dark";
  const slash = easeOut(p, 0.08, 0.38);
  const upper = easeOut(p, 0.18, 0.5);
  const lower = easeOut(p, 0.24, 0.56);
  const rip = dark ? 0 : easeInOut(p, 0.68, 0.97);
  const backingOpacity = dark ? 0 : easeOut(p, 0.56, 0.66);
  const centralOpacity = dark ? 1 : 1 - easeOut(p, 0.76, 0.96);
  const wordFade = dark ? easeOut(p, 0.82, 0.96) : 0;

  // Drive letters from Gate Script -> readable over 0.14..0.44; in dark polarity flicker back to Gate Script over 0.74..0.88.
  const revealMs = 360;
  const gateMs = dark && p >= 0.74 ? (1 - span(p, 0.74, 0.88)) * revealMs : span(p, 0.14, 0.44) * revealMs;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {!dark && <div className="absolute inset-0 bg-white" style={{ opacity: backingOpacity }} />}
      <div
        className={TAPES.upper}
        style={{
          clipPath: clips.upper,
          transform: `translate3d(${(1 - upper) * 115}%, ${-rip * 120}%, 0) rotate(-2.1deg)`,
        }}
      />
      <div
        className={TAPES.lower}
        style={{
          clipPath: clips.lower,
          transform: `translate3d(${(lower - 1) * 115}%, ${rip * 120}%, 0) rotate(1.8deg)`,
        }}
      />
      <div
        className={`${TAPES.center} flex items-center justify-center text-white`}
        style={{
          clipPath: clips.center,
          opacity: centralOpacity,
          transform: `translate3d(${(slash - 1) * 115}%, 0, 0) rotate(${tilt}deg) scaleY(${1 - 0.94 * rip})`,
        }}
      >
        <span
          className="inline-flex items-center gap-5 sm:gap-7"
          style={{
            opacity: 1 - wordFade,
            transform: `scale(${1 - 0.04 * wordFade})`,
          }}
        >
          <span className="text-5xl font-semibold tracking-[0.16em] uppercase sm:text-7xl">
            {[...word].map((c, i) => {
              const gate = stillGate(gateMs, i, word.length, revealMs);
              return (
                <span key={i} className="inline-grid justify-items-center">
                  <span className={`font-gate [grid-area:1/1] ${gate ? "" : "invisible"}`}>{c}</span>
                  <span className={`[grid-area:1/1] ${gate ? "invisible" : ""}`}>{c}</span>
                </span>
              );
            })}
          </span>
          <svg aria-hidden viewBox="-29 -51.1 58 88" className="h-9 shrink-0 fill-current sm:h-12">
            <path d={STAR} />
          </svg>
        </span>
      </div>
    </div>
  );
}

// Each tape goes on the way it came in; the middle one leaves last. `late` is when it starts, as a share of the arrival;
// each takes 0.8 of it (globals.css), so the last, at 0.2, ends it.
const LEAVING = [
  { tape: TAPES.upper, tilt: -2.1, to: "-115%", late: 0 },
  { tape: TAPES.lower, tilt: 1.8, to: "115%", late: 0.1 },
  { tape: TAPES.center, tilt: -1.2, to: "115%", late: 0.2 },
].map(({ tape, tilt, to, late }, i) => ({
  tape,
  style: { clipPath: torn(i + 5), transform: `rotate(${tilt}deg)`, "--to": to, "--late": late } as CSSProperties,
}));

/**
 * The arrival, the slash's other half: a page it led to opens under its black tapes, which pull away once the scene
 * draws. `data-arrival` on <html> runs it (set in `layout.tsx`, styled in `globals.css`), so it covers the first paint
 * and moves without React.
 */
function Arrival() {
  return (
    <div
      aria-hidden
      className="arrival pointer-events-none fixed inset-0 z-30 overflow-hidden"
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget.lastChild) delete document.documentElement.dataset.arrival;
      }}
    >
      {LEAVING.map(({ tape, style }) => (
        <div key={tape} className={tape} style={style} />
      ))}
    </div>
  );
}

/** The Menu: the column of Strips under the title, real links, read by their names. Desktop only: hidden on narrow and touch screens. */
export function Menu() {
  const router = useRouter();
  const { chosen, progress } = useContext(WayFrame);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  /** Plays the way through, then goes to `href`; while tuning it rewinds instead, unless `goAfter`. */
  const choose = (word: string, href: string) => {
    if (document.documentElement.dataset.arrival) return;
    if (CLIENT_ROUTES.has(href)) router.prefetch(href);
    playWay(word, href, { go: tune.goAfter || !tuning() });
  };

  const chosenIndex = STRIPS.findIndex((strip) => strip.word === chosen);
  return (
    <nav
      aria-label="Menu"
      className={`fixed top-36 left-8 z-10 flex flex-col items-start gap-2.5 max-md:hidden pointer-coarse:hidden ${chosen ? "pointer-events-none" : ""}`}
    >
      {STRIPS.map((strip, index) => (
        <Strip
          key={strip.word}
          {...strip}
          seed={index + 1}
          unChosenIndex={chosenIndex >= 0 && index > chosenIndex ? index - 1 : index}
          chosen={chosen}
          p={progress}
          reduce={reduce}
          choose={() => choose(strip.word, strip.href)}
        />
      ))}
    </nav>
  );
}

export function playWay(word: string, href: string, options: { go?: boolean; resumeTraversal?: () => void } = {}) {
  startWay({ word, href, kind: tune.way, polarity: tune.wayPolarity, d: tune.wayDuration, go: true, ...options });
}

type HistoryNavigation = Event & {
  navigationType: string;
  canIntercept: boolean;
  destination: { sameDocument: boolean; url: string };
  signal: AbortSignal;
  intercept(options: { precommitHandler(): Promise<void> }): void;
};

function useHistoryTransitions() {
  const pathname = usePathname();

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const navigation = "navigation" in window && window.navigation instanceof EventTarget ? window.navigation : null;

    function navigate(event: Event) {
      const traversal = event as HistoryNavigation;
      if (traversal.navigationType !== "traverse" || !traversal.destination.sameDocument) return;
      if (!traversal.canIntercept || !traversal.cancelable || !("NavigationPrecommitController" in window)) return;
      const href = new URL(traversal.destination.url).pathname;
      if (href === pathname || reduce.matches || document.documentElement.dataset.arrival) return;
      const word = href === "/" ? "home" : STRIPS.find((strip) => strip.href === href)?.word;
      if (!word) return;

      traversal.intercept({
        precommitHandler: () => new Promise<void>((resumeTraversal) => {
          resetWay();
          playWay(word, href, { resumeTraversal });
          traversal.signal.addEventListener("abort", () => {
            if (way.resumeTraversal === resumeTraversal) resetWay();
          }, { once: true });
        }),
      });
    }

    function pop() {
      if (location.pathname === pathname) return;
      resetWay();
      if (!reduce.matches && tune.arrivalOn) coverArrival();
    }

    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      resetWay();
      delete document.documentElement.dataset.arrival;
      if (!reduce.matches && tune.arrivalOn) {
        coverArrival();
        requestAnimationFrame(arrive);
      }
    }

    navigation?.addEventListener("navigate", navigate);
    window.addEventListener("popstate", pop);
    window.addEventListener("pageshow", restore);
    return () => {
      navigation?.removeEventListener("navigate", navigate);
      window.removeEventListener("popstate", pop);
      window.removeEventListener("pageshow", restore);
    };
  }, [pathname]);
}

export function PageTransition({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [run, setRun] = useState(() => ({ word: way.word, start: way.start }));
  const [progress, setProgress] = useState(0);
  const chosen = run.word;
  useHistoryTransitions();

  useEffect(() => onWayChange(() => {
    setRun({ word: way.word, start: way.start });
    setProgress(0);
  }), []);

  useEffect(() => {
    if (!run.word) return;
    let id = 0, stuck = 0;
    const tick = () => {
      if (!way.word || way.start !== run.start) return;
      const elapsed = (performance.now() - way.start) / 1000;
      setProgress(wayNow());
      if (way.go && elapsed >= way.d) {
        if (way.resumeTraversal) {
          resetWay();
          return;
        }
        if (CLIENT_ROUTES.has(way.href)) {
          if (tune.arrivalOn) coverArrival();
          router.push(way.href);
          resetWay();
          return;
        }
        try {
          if (tune.arrivalOn) sessionStorage.arrival = way.href; // the page at that path opens with the arrival
        } catch {} // storage blocked: it opens without
        location.assign(way.href); // through: it stays so while the page goes
        // A load the visitor stopped would leave the page black for good. Given back, it no longer leads to an arrival.
        stuck = window.setTimeout(() => {
          resetWay();
          try {
            delete sessionStorage.arrival;
          } catch {}
        }, STUCK);
        return;
      }
      if (!way.go && elapsed >= 2 * way.d + HOLD) {
        resetWay(); // rewound: back on the page
        return;
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(stuck);
    };
  }, [run.word, run.start, router]);

  const slashIndex = Math.max(0, STRIPS.findIndex((strip) => strip.word === chosen));
  const curtainColor = wayEndColor(way.kind, way.polarity);
  const curtainOpacity = way.kind === "B" ? easeInOut(progress, 0.78, 0.98) : easeOut(progress, 0.92, 1);

  return (
    <>
      <WayFrame value={{ chosen, progress }}>{children}</WayFrame>
      {/* Candidate H: full-screen torn-tape graphic slash takeover. */}
      {chosen && way.kind === "H" && (
        <TornSlash word={chosen} seed={slashIndex + 1} nativeTilt={STRIPS[slashIndex].tilt} p={progress} />
      )}
      {/* Terminal curtain handoff: latches cleanly at the end without washing out linear-HDR shader ways. */}
      {chosen && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-20"
          style={{ background: curtainColor, opacity: curtainOpacity }}
        />
      )}
      <Arrival />
    </>
  );
}
