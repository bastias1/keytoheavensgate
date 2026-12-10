import type { Metadata } from "next";
import { PeripheralsView } from "@/components/peripherals-view";
import { PERIPHERALS } from "@/data/peripherals";

export const metadata: Metadata = {
  title: "Peripherals · keytoheavensgate",
  description: "Personal desk and gaming hardware.",
};

/** The Peripherals Page (`/peripherals`): responsive 2D hardware grid with on-demand 3D inspection. */
export default function PeripheralsPage() {
  return <PeripheralsView peripherals={PERIPHERALS} />;
}
