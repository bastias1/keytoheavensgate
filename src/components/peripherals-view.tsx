"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Peripheral } from "@/lib/peripherals";
import { STAR } from "@/scene/symbol";
import { arrive } from "@/scene/way";
import { torn } from "./torn";
import { PeripheralDetail } from "./peripheral-detail";
import { Title } from "./title";

interface PeripheralsViewProps {
  readonly peripherals: readonly Peripheral[];
}

/**
 * Interactive client shell for the Peripherals Page: fires the Arrival handoff once fonts settle,
 * renders the manually ordered 2D hardware grid, and opens the single detail modal / bottom sheet on demand.
 */
export function PeripheralsView({ peripherals }: PeripheralsViewProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const triggerIndexRef = useRef<number | null>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Uncover the Arrival tapes promptly once the page is mounted and brand fonts are ready.
  useEffect(() => {
    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    const sans = getComputedStyle(document.documentElement).getPropertyValue("--font-instrument").split(",")[0];
    Promise.allSettled([
      document.fonts.load('64px "Gate Script"'),
      sans ? document.fonts.load(`400 16px ${sans}`) : Promise.resolve(),
    ]).then(() => {
      if (cancelled) return;
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(arrive);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, []);

  const openPeripheral = useCallback((index: number) => {
    triggerIndexRef.current = index;
    setActiveIndex(index);
  }, []);

  const handleCloseComplete = useCallback(() => {
    setActiveIndex(null);
    const returnTo = triggerIndexRef.current;
    triggerIndexRef.current = null;
    if (returnTo !== null) {
      requestAnimationFrame(() => {
        cardRefs.current[returnTo]?.focus();
      });
    }
  }, []);

  const headingTapeClip = useMemo(() => torn(2, 6), []);
  const badgeClips = useMemo(() => peripherals.map((_, i) => torn(i + 31, 3.5)), [peripherals]);

  return (
    <div data-peripherals className="min-h-dvh w-full text-[#1f2a33]">
      <header className="px-4 pt-2 sm:px-8 sm:pt-3">
        <Title home flow as="div" />
      </header>

      <main className="mx-auto max-w-6xl px-5 pt-6 pb-20 sm:px-8 sm:pt-10 sm:pb-24">
        <section aria-labelledby="peripherals-heading" className="mb-8 sm:mb-10">
          <div className="flex flex-wrap items-center gap-3.5">
            <h1
              id="peripherals-heading"
              className="inline-flex items-center gap-2.5 bg-black px-5 py-1.5 text-lg font-semibold tracking-[0.14em] text-white uppercase sm:text-xl"
              style={{ clipPath: headingTapeClip, transform: "rotate(-0.6deg)" }}
            >
              <span>Peripherals</span>
              <svg aria-hidden viewBox="-29 -51.1 58 88" className="h-3.5 shrink-0 fill-current sm:h-4">
                <path d={STAR} />
              </svg>
            </h1>
            <span aria-hidden className="font-gate text-sm tracking-[0.12em] text-[#1f2a33]/40 select-none sm:text-base">
              peripherals
            </span>
          </div>
        </section>

        <section aria-label="Hardware showcase">
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {peripherals.map((peripheral, index) => {
              const has3D = Boolean(peripheral.model);
              return (
                <li key={peripheral.name}>
                  <button
                    ref={(el) => {
                      cardRefs.current[index] = el;
                    }}
                    type="button"
                    onClick={() => openPeripheral(index)}
                    className="peripheral-card group flex w-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[rgba(31,42,51,0.1)] bg-white/82 text-left shadow-[0_8px_28px_-16px_rgba(31,42,51,0.18)] backdrop-blur-md focus-visible:ring-2 focus-visible:ring-[#1f2a33] focus-visible:ring-offset-2 focus-visible:ring-offset-[#dfeef8] focus-visible:outline-none"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f2f6fa]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={peripheral.image}
                        alt=""
                        width={1200}
                        height={900}
                        loading={index < 6 ? "eager" : "lazy"}
                        decoding="async"
                        draggable={false}
                        className="peripheral-card-img size-full object-contain"
                      />
                      {has3D && (
                        <span
                          className="pointer-events-none absolute top-3 right-3 inline-flex items-center gap-1 bg-black/88 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-white uppercase"
                          style={{ clipPath: badgeClips[index] }}
                        >
                          <span>3D</span>
                          <span className="sr-only"> model available</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col px-5 py-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-[0.14em] text-[#1f2a33]/55 uppercase">
                          {peripheral.category}
                        </span>
                        <svg
                          aria-hidden
                          viewBox="-29 -51.1 58 88"
                          className="peripheral-card-star h-3.5 shrink-0 fill-[#1f2a33]"
                        >
                          <path d={STAR} />
                        </svg>
                      </div>
                      <span className="mt-1 text-base font-semibold tracking-[-0.01em] text-[#1f2a33]">
                        {peripheral.name}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      {activeIndex !== null && (
        <PeripheralDetail
          peripherals={peripherals}
          activeIndex={activeIndex}
          onSelectIndex={setActiveIndex}
          onCloseComplete={handleCloseComplete}
        />
      )}
    </div>
  );
}
