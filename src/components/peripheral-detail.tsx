"use client";

import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import {
  type Peripheral,
  type PointerSample,
  computeSwipeVelocity,
  dampSheetDrag,
  shouldDismissSheet,
  stepPeripheralIndex,
} from "@/lib/peripherals";
import { torn } from "./torn";
import { PeripheralStage3D } from "./peripheral-stage-3d";

interface PeripheralDetailProps {
  readonly peripherals: readonly Peripheral[];
  readonly activeIndex: number;
  readonly onSelectIndex: (index: number) => void;
  readonly onCloseComplete: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const MOBILE_MQ = "(max-width: 767px)";
const REDUCED_MQ = "(prefers-reduced-motion: reduce)";

/**
 * Focused detail surface for a selected Peripheral: centered modal on desktop (240ms ease-out enter,
 * 180ms exit) and swipe-to-dismiss bottom sheet on mobile (drawer curve, pointer capture, single-touch
 * lock, upward rubber-band resistance, and velocity/distance dismissal).
 */
export function PeripheralDetail({
  peripherals,
  activeIndex,
  onSelectIndex,
  onCloseComplete,
}: PeripheralDetailProps) {
  const peripheral = peripherals[activeIndex];
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<"opening" | "open" | "closing">("opening");
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Active single-touch pointer tracking for mobile bottom-sheet swipe-to-dismiss.
  const dragRef = useRef<{
    pointerId: number | null;
    startY: number;
    lastOffset: number;
    engaged: boolean;
    fromHandle: boolean;
    samples: PointerSample[];
  }>({
    pointerId: null,
    startY: 0,
    lastOffset: 0,
    engaged: false,
    fromHandle: false,
    samples: [],
  });

  // Trigger enter animation on the next animation frame after mount.
  useEffect(() => {
    const id = requestAnimationFrame(() => setPhase("open"));
    return () => cancelAnimationFrame(id);
  }, []);

  // Lock background scroll while detail view is mounted.
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  // Move keyboard focus into the dialog on open.
  useEffect(() => {
    dialogRef.current?.focus({ preventScroll: true });
  }, []);

  const requestClose = useCallback(() => {
    if (phase === "closing") return;
    setIsDragging(false);
    setDragY(0);
    setPhase("closing");
    const reduced = window.matchMedia(REDUCED_MQ).matches;
    const mobile = window.matchMedia(MOBILE_MQ).matches;
    const delay = reduced ? 160 : mobile ? 240 : 180;
    closeTimerRef.current = window.setTimeout(onCloseComplete, delay);
  }, [phase, onCloseComplete]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const step = useCallback(
    (delta: -1 | 1) => {
      const next = stepPeripheralIndex(activeIndex, delta, peripherals.length);
      if (next >= 0 && next !== activeIndex) {
        onSelectIndex(next);
        if (scrollBodyRef.current) scrollBodyRef.current.scrollTop = 0;
      }
    },
    [activeIndex, peripherals.length, onSelectIndex],
  );

  // Keyboard navigation (Escape to close, Left/Right to step instantaneously, Tab focus trap).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (phase === "closing" || e.metaKey || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        step(e.key === "ArrowLeft" ? -1 : 1);
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
        if (focusables.length === 0) {
          e.preventDefault();
          dialogRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || active === dialogRef.current || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, requestClose, step]);

  // Mobile bottom-sheet swipe handlers with pointer capture and single-touch lock.
  const onSheetPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phase !== "open" || !window.matchMedia(MOBILE_MQ).matches) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Never hijack pointer gestures intended for the interactive 3D orbit canvas or buttons.
    const target = e.target as HTMLElement | null;
    if (target?.closest("canvas, button, a")) return;
    // Single-touch lock: ignore secondary pointers while one drag is active.
    if (dragRef.current.pointerId !== null) return;

    const fromHandle = Boolean(target?.closest("[data-sheet-handle]"));
    const bodyScrollTop = scrollBodyRef.current?.scrollTop ?? 0;
    if (!fromHandle && bodyScrollTop > 0) return;

    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      lastOffset: 0,
      engaged: fromHandle,
      fromHandle,
      samples: [{ y: e.clientY, t: e.timeStamp }],
    };

    if (fromHandle) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDragging(true);
    }
  };

  const onSheetPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (state.pointerId !== e.pointerId) return;

    const rawDelta = e.clientY - state.startY;
    if (!state.engaged) {
      // Wait for clear downward intent before taking over from vertical scroll inside the sheet body.
      if (rawDelta < 6) {
        if (rawDelta < -6) state.pointerId = null;
        return;
      }
      if ((scrollBodyRef.current?.scrollTop ?? 0) > 0) {
        state.pointerId = null;
        return;
      }
      state.engaged = true;
      state.startY = e.clientY;
      state.samples = [{ y: e.clientY, t: e.timeStamp }];
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsDragging(true);
      return;
    }

    const damped = dampSheetDrag(e.clientY - state.startY);
    state.lastOffset = damped;
    state.samples.push({ y: e.clientY, t: e.timeStamp });
    if (state.samples.length > 16) state.samples.shift();
    setDragY(damped);
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const state = dragRef.current;
    if (state.pointerId !== e.pointerId) return;
    const wasEngaged = state.engaged;
    const offset = state.lastOffset;
    const samples = state.samples;
    state.pointerId = null;
    state.engaged = false;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!wasEngaged) return;

    const sheetHeight = dialogRef.current?.getBoundingClientRect().height ?? 0;
    const velocity = cancelled ? 0 : computeSwipeVelocity(samples);

    if (!cancelled && shouldDismissSheet(offset, velocity, sheetHeight)) {
      requestClose();
    } else {
      setIsDragging(false);
      setDragY(0);
    }
  };

  if (!peripheral) return null;

  const hasNotes = Boolean(peripheral.notes);
  const hasSpecs = Boolean(peripheral.specs && peripheral.specs.length > 0);
  const canStep = peripherals.length > 1;
  const tagClip = torn(activeIndex + 17, 4.5);

  const surfaceStyle =
    isDragging && dragY !== 0
      ? { transform: `translate3d(0, ${dragY.toFixed(1)}px, 0)` }
      : undefined;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center overscroll-contain md:items-center md:p-6">
      {/* Backdrop */}
      <div
        aria-hidden
        data-state={phase}
        onClick={requestClose}
        className="peripheral-backdrop fixed inset-0 bg-[#14202b]/40 backdrop-blur-[4px]"
      />

      {/* Centered Modal (desktop) / Swipeable Bottom Sheet (mobile) */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-state={phase}
        data-dragging={isDragging ? "true" : "false"}
        style={surfaceStyle}
        onPointerDown={onSheetPointerDown}
        onPointerMove={onSheetPointerMove}
        onPointerUp={(e) => finishDrag(e, false)}
        onPointerCancel={(e) => finishDrag(e, true)}
        className="peripheral-surface relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[rgba(31,42,51,0.12)] bg-white text-[#1f2a33] shadow-[0_28px_80px_-20px_rgba(20,32,43,0.38)] outline-none md:max-h-[min(86vh,700px)] md:max-w-4xl md:flex-row md:rounded-2xl"
      >
        {/* Mobile swipe handle */}
        <div
          data-sheet-handle
          className="flex shrink-0 cursor-grab items-center justify-center pt-3 pb-2 touch-none active:cursor-grabbing md:hidden"
        >
          <span aria-hidden className="h-1 w-10 rounded-full bg-[#1f2a33]/20" />
        </div>

        {/* Close button */}
        <button
          type="button"
          onClick={requestClose}
          aria-label="Close detail view"
          className="absolute top-3.5 right-3.5 z-30 flex size-9 cursor-pointer items-center justify-center rounded-full border border-[rgba(31,42,51,0.12)] bg-white/85 text-[#1f2a33] backdrop-blur-sm transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-white active:scale-95 focus-visible:ring-2 focus-visible:ring-[#1f2a33] focus-visible:outline-none motion-reduce:transition-none motion-reduce:active:scale-100"
        >
          <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 stroke-current" fill="none" strokeWidth="1.75">
            <path d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5" strokeLinecap="round" />
          </svg>
        </button>

        {/* Visual Stage: On-demand 3D viewer when `model` is present, crisp 2D showcase otherwise */}
        <div className="relative shrink-0 bg-[#f2f6fa] md:w-[54%] md:border-r md:border-[rgba(31,42,51,0.08)]">
          {peripheral.model ? (
            <PeripheralStage3D
              key={peripheral.name}
              name={peripheral.name}
              image={peripheral.image}
              model={peripheral.model}
            />
          ) : (
            <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-[#f2f6fa] md:aspect-auto md:h-full md:min-h-[420px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={peripheral.image}
                alt={peripheral.name}
                className="size-full object-contain"
                draggable={false}
              />
            </div>
          )}
        </div>

        {/* Details Panel */}
        <div
          ref={scrollBodyRef}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-6 pt-5 pb-6 md:px-7 md:pt-8 md:pb-6"
        >
          <div className="flex items-center gap-2.5 pr-9">
            <span
              className="inline-block bg-black px-3 py-0.5 text-[11px] font-semibold tracking-[0.14em] text-white uppercase"
              style={{ clipPath: tagClip }}
            >
              {peripheral.category}
            </span>
            <span aria-hidden className="font-gate text-xs tracking-[0.08em] text-[#1f2a33]/35 select-none">
              {peripheral.category.toLowerCase()}
            </span>
          </div>

          <h2 id={titleId} className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#1f2a33] md:text-[26px]">
            {peripheral.name}
          </h2>

          {hasNotes && (
            <p className="mt-4 text-[15px] leading-relaxed text-[#1f2a33]/80">{peripheral.notes}</p>
          )}

          {hasSpecs && (
            <dl className="mt-6 divide-y divide-[rgba(31,42,51,0.08)] border-y border-[rgba(31,42,51,0.08)]">
              {peripheral.specs!.map((spec) => (
                <div key={spec.label} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
                  <dt className="shrink-0 text-[#1f2a33]/55">{spec.label}</dt>
                  <dd className="text-right font-medium text-[#1f2a33]">{spec.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {/* Footer navigation bar */}
          {canStep && (
            <div className="mt-auto flex items-center justify-between gap-4 pt-6 text-xs text-[#1f2a33]/55">
              <span className="tabular-nums">
                {activeIndex + 1} / {peripherals.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Previous peripheral"
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[rgba(31,42,51,0.12)] bg-[#f6f9fb] px-2.5 text-xs font-medium text-[#1f2a33] transition-colors hover:bg-[#e9f1f7] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#1f2a33] focus-visible:outline-none motion-reduce:transition-none motion-reduce:active:scale-100"
                >
                  <span aria-hidden>←</span>
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Next peripheral"
                  className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[rgba(31,42,51,0.12)] bg-[#f6f9fb] px-2.5 text-xs font-medium text-[#1f2a33] transition-colors hover:bg-[#e9f1f7] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-[#1f2a33] focus-visible:outline-none motion-reduce:transition-none motion-reduce:active:scale-100"
                >
                  <span>Next</span>
                  <span aria-hidden>→</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
