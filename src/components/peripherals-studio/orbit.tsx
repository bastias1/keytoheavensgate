import type { CSSProperties } from "react";
import { collection, FloatingPeripheral, type Inspect } from "./collection";
import styles from "./studio.module.css";

export function Orbit({ inspect }: { inspect: Inspect }) {
  return (
    <div className={styles.orbit}>
      <canvas className={styles.ophanim} data-ophanim aria-hidden />
      <div className={styles.track}>
        {collection.map((peripheral, index) => (
          <FloatingPeripheral
            key={peripheral.name}
            index={index}
            inspect={inspect}
            style={{ "--phase": `${(index + 0.32) * 100 / collection.length}%`, "--order": index } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
