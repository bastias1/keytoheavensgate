import type { CSSProperties } from "react";
import { collection, Cutout, type Inspect } from "./collection";
import styles from "./band-study.module.css";

export function BandStudy({ inspect }: { inspect: Inspect }) {
  return (
    <div className={styles.study}>
      <section className={styles.index} aria-label="Equipment index">
        <h2>Peripherals</h2>
        {collection.map((peripheral, index) => (
          <button
            type="button"
            key={peripheral.name}
            aria-label={`${peripheral.category}: ${peripheral.name}`}
            data-entry=""
            data-item={index}
            onClick={(event) => inspect(index, event)}
          >
            {peripheral.category !== collection[index - 1]?.category && <small>{peripheral.category}</small>}
            <span>{peripheral.shortName ?? peripheral.modelName}</span>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
              <path d="M3 17 17 3M4 3h13v13" />
            </svg>
          </button>
        ))}
      </section>
      <div className={styles.field}>
        <div className={styles.wheel}>
          <canvas className={styles.center} data-ophanim aria-hidden />
          {collection.map((peripheral, index) => (
            <button
              type="button"
              key={peripheral.name}
              aria-label={peripheral.name}
              className={styles.mount}
              style={{ "--angle": `${index * 360 / collection.length - 30}deg` } as CSSProperties}
              data-item={index}
              data-satellite
              onClick={(event) => inspect(index, event)}
            >
              <Cutout peripheral={peripheral} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
