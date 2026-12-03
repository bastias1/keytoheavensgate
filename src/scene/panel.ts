import { tune } from "./tune";

/** Dev-only sliders for the scene. Only `?tune` in `next dev` opens it; the import is dropped from production builds. */
export async function openPanel() {
  if (process.env.NODE_ENV === "production" || !location.search.includes("tune")) return null;
  const { default: GUI } = await import("lil-gui");
  const gui = new GUI({ title: "tune" });
  const bands = gui.addFolder("bands");
  bands.add(tune, "bands", 1, 5, 1).name("count");
  bands.add(tune, "bandSize", 0.4, 1.3).name("size");
  bands.add(tune, "bandWidth", 0.3, 2).name("width");
  bands.add(tune, "spin", 0, 4);
  bands.add(tune, "drift", 0, 20);
  bands.add(tune, "whisper", 0, 4).name("whisper speed");
  bands.add(tune, "glowOn").name("glow");
  bands.add(tune, "glow", 0, 6).name("glow strength");
  bands.add(tune, "glowTrail", 1, 20, 1).name("glow trail");
  bands.addColor(tune, "glowColor").name("glow colour");
  const eye = gui.addFolder("eye");
  eye.add(tune, "haloOn").name("halo");
  eye.add(tune, "halo", 0, 3).name("halo strength");
  eye.add(tune, "haloSize", 0.3, 3).name("halo size");
  eye.add(tune, "shine", 0, 3);
  eye.add(tune, "lid", 0.04, 0.4);
  eye.add(tune, "blinkOn").name("blink");
  eye.add(tune, "blinkRate", 0, 60).name("blinks a minute");
  eye.add(tune, "blinkMiddle").name("lids meet in the middle");
  eye.add(tune, "lashTop").name("upper lashes");
  eye.add(tune, "lashTopLength", 0.02, 0.6).name("upper lash length");
  eye.add(tune, "lashBottom").name("lower lashes");
  eye.add(tune, "lashBottomLength", 0.02, 0.6).name("lower lash length");
  eye.add(tune, "lashCurl", 0, 1.5).name("lash curl");
  const sky = gui.addFolder("sky");
  sky.add(tune, "warp", 0, 10);
  sky.add(tune, "fringeOn").name("fringe");
  sky.add(tune, "fringe", 0, 4).name("fringe strength");
  sky.add(tune, "clouds", 0.4, 1.6);
  gui.add({ copy: () => navigator.clipboard.writeText(JSON.stringify(tune, null, 2)) }, "copy").name("copy settings");
  return gui;
}
