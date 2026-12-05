import type { Metadata } from "next";
import { Scene } from "@/components/scene";
import { Menu } from "@/components/menu";
import { Title } from "@/components/title";

export const metadata: Metadata = {
  title: "Not found · keytoheavensgate",
};

/** The Lost Page: every address but `/`. The Front Page's artwork with the Query in place of the Eye. */
export default function NotFound() {
  return (
    // `data-lost` gives the body the Lost Page's still (globals.css).
    <main data-lost>
      <Scene lost />
      <Title home />
      <Menu />
      <p className="sr-only">Page not found</p>
    </main>
  );
}
