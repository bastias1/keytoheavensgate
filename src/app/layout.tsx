import type { Metadata } from "next";
import { Instrument_Sans } from "next/font/google";
import type { CSSProperties } from "react";
import { PageTransition } from "@/components/menu";
import { tune } from "@/scene/tune";
import "./globals.css";

const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "keytoheavensgate",
  description: "keytoheavensgate.",
};

// Before the first paint: a page the way through led to starts covered. Should its scene never start, it uncovers anyway.
const ARRIVAL = `try {
  const to = sessionStorage.arrival, d = document.documentElement.dataset;
  delete sessionStorage.arrival;
  const back = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  if ((to === location.pathname || back) && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    d.arrival = "wait";
    setTimeout(() => { if (d.arrival) d.arrival = "go"; }, 3000);
  }
} catch {}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // `suppressHydrationWarning`: the script sets `data-arrival` on it before React starts.
    <html
      lang="en"
      className={`${instrument.variable} h-full antialiased`}
      style={{ "--arrival": `${tune.arrivalDuration}s` } as CSSProperties}
      suppressHydrationWarning
    >
      <body className="h-full overflow-hidden">
        <script dangerouslySetInnerHTML={{ __html: ARRIVAL }} />
        <PageTransition>{children}</PageTransition>
      </body>
    </html>
  );
}
