import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { parsePeripheralNotes, stepPeripheralIndex } from "@/lib/peripherals";
import { torn } from "../torn";
import { collection, Cutout } from "./collection";
import styles from "./studio.module.css";

interface InspectionProps {
  initial: { index: number; from?: DOMRect };
  close: () => void;
}

export function Inspection({ initial, close }: InspectionProps) {
  const [index, setIndex] = useState(initial.index);
  const peripheral = collection[index];
  const stage = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);

  function step(delta: -1 | 1) {
    setIndex((current) => stepPeripheralIndex(current, delta, collection.length));
  }

  useLayoutEffect(() => {
    back.current?.focus({ preventScroll: true });
    const { from } = initial;
    const target = stage.current;
    if (!from || !target || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = (target.querySelector("img") ?? target).getBoundingClientRect();
    const left = from.left + from.width / 2 - to.left - to.width / 2;
    const top = from.top + from.height / 2 - to.top - to.height / 2;
    const scale = Math.min(from.width / to.width, from.height / to.height);
    const animation = target.animate([
      { transform: `translate(${left}px, ${top}px) scale(${scale})` },
      { transform: "none" },
    ], { duration: 280, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    return () => animation.cancel();
  }, [initial]);

  useEffect(() => {
    function navigate(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof Element && event.target.closest(".lil-gui")) return;
      if (event.key === "Escape") close();
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, [close]);

  return (
    <section
      className={styles.inspection}
      aria-label="Peripheral inspection"
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}
    >
      <div key={index} ref={stage} className={styles.stage} data-inspect={index}>
        <Cutout peripheral={peripheral} sheet />
      </div>
      <div className={styles.sheet}>
        <button ref={back} type="button" onClick={close} className={styles.back}>← Peripherals</button>
        <div aria-live="polite" aria-atomic="true">
          <div key={index} className={styles.copy}>
            <span className={styles.brand} style={{ clipPath: torn(3, 5) }}>{peripheral.brand}</span>
            <h2>{peripheral.modelName}</h2>
            {peripheral.notes && parsePeripheralNotes(peripheral.notes).map((block, blockIndex) => (
              typeof block === "string" ? <p key={blockIndex}>{block}</p> : (
                <ul key={blockIndex}>
                  {block.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}
                </ul>
              )
            ))}
          </div>
        </div>
        <nav aria-label="Browse Peripherals">
          <button type="button" onClick={() => step(-1)}>← Previous</button>
          <button type="button" onClick={() => step(1)}>Next →</button>
        </nav>
      </div>
    </section>
  );
}
