import GUI from "lil-gui";
import type { OrbitSettings } from "@/scene/peripheral-orbit";

export function openPanel(root: HTMLElement, settings: OrbitSettings) {
  const gui = new GUI({ title: "tune · peripherals", width: 270 });
  const values = { spacing: 1, movement: 1, clouds: settings.bands ? 0.9 : 0.68 };
  gui.add(settings, "bands", { "A · Celestial orbit": false, "B · Inlaid bands": true }).name("prototype").onChange((bands: boolean) => {
    const url = new URL(location.href);
    url.searchParams.delete("bands");
    if (bands) url.searchParams.delete("orbit");
    else url.searchParams.set("orbit", "");
    history.replaceState(null, "", url);
  });
  gui.add(settings, "orbit", 0, 2, 0.05).name(settings.bands ? "band speed" : "orbit speed").onChange((speed: number) => {
    root.style.setProperty("--speed", String(speed || 1));
    root.style.setProperty("--play", speed ? "running" : "paused");
  });
  gui.add(settings, "scale", 0.6, 1.4, 0.01).name("image size");
  if (!settings.bands) {
    gui.add(values, "spacing", 0.7, 1.12, 0.01);
    gui.add(values, "movement", 0, 2, 0.05);
  }
  gui.add(values, "clouds", 0, 1, 0.01);
  const copy = gui.add({
    async copy() {
      try {
        await navigator.clipboard.writeText(JSON.stringify({ ...values, ...settings }, null, 2));
        copy.name("copied settings");
      } catch {
        copy.name("clipboard unavailable");
      }
    },
  }, "copy").name("copy settings");
  gui.onChange(() => {
    copy.name("copy settings");
    root.style.setProperty("--scale", String(settings.scale));
    root.style.setProperty("--spread", String(values.spacing));
    root.style.setProperty("--movement", String(values.movement));
    root.style.setProperty("--clouds", String(values.clouds));
  });
  if (matchMedia("(max-width: 760px), (max-height: 620px)").matches) gui.close();
  return gui;
}
