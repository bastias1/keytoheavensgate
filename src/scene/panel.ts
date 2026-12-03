import { tune } from "./tune";

/** Dev-only sliders for the scene. Only `?tune` in `next dev` opens it; the import is dropped from production builds. */
export async function openPanel() {
  if (process.env.NODE_ENV === "production" || !location.search.includes("tune")) return null;
  const { default: GUI } = await import("lil-gui");
  const gui = new GUI({ title: "tune" });
  gui.add(tune, "bands", 1, 5, 1);
  gui.add(tune, "spin", 0, 4);
  gui.add(tune, "drift", 0, 20);
  gui.add(tune, "whisper", 0, 4);
  gui.add(tune, "shine", 0, 3);
  gui.add(tune, "lid", 0.04, 0.4);
  gui.add(tune, "warp", 0, 10);
  gui.add(tune, "fringeOn").name("fringe");
  gui.add(tune, "fringe", 0, 4).name("fringe strength");
  gui.add(tune, "clouds", 0.4, 1.6);
  gui.add({ copy: () => navigator.clipboard.writeText(JSON.stringify(tune, null, 2)) }, "copy").name("copy settings");
  return gui;
}
