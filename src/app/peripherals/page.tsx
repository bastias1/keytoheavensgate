import type { Metadata } from "next";
import PeripheralsView from "@/components/peripherals-studio/studio";

export const metadata: Metadata = {
  title: "Peripherals · keytoheavensgate",
  description: "Personal desk and gaming hardware.",
};

export default function PeripheralsPage() {
  return <PeripheralsView />;
}
