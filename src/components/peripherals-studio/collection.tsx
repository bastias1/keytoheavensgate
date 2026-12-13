import Image from "next/image";
import type { CSSProperties, MouseEvent } from "react";
import { PERIPHERALS } from "@/data/peripherals";
import type { Peripheral } from "@/lib/peripherals";
import { torn } from "../torn";
import styles from "./studio.module.css";

export const collection = PERIPHERALS.map((peripheral) => {
  const [brand, ...model] = peripheral.name.split(" ");
  return {
    ...peripheral,
    brand,
    modelName: model.join(" ") || peripheral.name,
  };
});

export type Inspect = (index: number, event: MouseEvent<HTMLButtonElement>) => void;

export function Cutout({ peripheral, sheet = false }: { peripheral: Peripheral; sheet?: boolean }) {
  const src = sheet && peripheral.sheetImage ? peripheral.sheetImage : peripheral.image;
  return <Image src={src} data-category={peripheral.category} alt="" fill unoptimized draggable={false} loading="eager" />;
}

export function Label({ index }: { index: number }) {
  const { modelName } = collection[index];
  return (
    <span aria-hidden className={styles.label} style={{ clipPath: torn(index + 2, 5) }}>
      <span className={styles.script}>{modelName}</span>
      <span className={styles.readable}>{modelName}</span>
    </span>
  );
}

function randomizeDrift(button: HTMLButtonElement | null) {
  if (!button || button.style.getPropertyValue("--sway-time")) return;
  button.style.setProperty("--sway-time", `${5 + Math.random() * 4}s`);
  button.style.setProperty("--drift-time", `${3 + Math.random() * 3}s`);
}

export function FloatingPeripheral({ index, inspect, style }: {
  index: number;
  inspect: Inspect;
  style: CSSProperties;
}) {
  return (
    <button
      ref={randomizeDrift}
      type="button"
      className={styles.peripheral}
      style={style}
      aria-label={collection[index].name}
      onClick={(event) => inspect(index, event)}
    >
      <span className={styles.art} data-satellite><Cutout peripheral={collection[index]} /></span>
      <Label index={index} />
    </button>
  );
}
