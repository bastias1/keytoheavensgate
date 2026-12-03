import { tune } from "./tune";

/** Dev-only sliders for the scene. Only `?tune` in `next dev` opens it; the import is dropped from production builds. */
export async function openPanel(lost: boolean) {
  if (process.env.NODE_ENV === "production" || !location.search.includes("tune")) return null;
  const { default: GUI } = await import("lil-gui");
  const gui = new GUI({ title: "tune" });
  const bands = gui.addFolder("bands");
  bands.add(tune, "bands", 1, 5, 1).name("outer count");
  bands.add(tune, "bandSize", 0.4, 1.3).name("outer size");
  bands.add(tune, "bandWidth", 0.3, 2).name("outer width");
  bands.add(tune, "innerOn").name("inner group");
  bands.add(tune, "innerBands", 1, 3, 1).name("inner count");
  bands.add(tune, "innerSize", 0.3, 1).name("inner size");
  bands.add(tune, "innerWidth", 0.3, 2).name("inner width");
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
  eye.add(tune, "haloEdgeOn").name("halo blurs lid edge");
  eye.add(tune, "haloEdge", 0.05, 0.9).name("edge blur");
  eye.add(tune, "shine", 0, 3);
  eye.add(tune, "lid", 0.04, 0.4);
  eye.add(tune, "blinkOn").name("blink");
  eye.add(tune, "blinkRate", 0, 60).name("blinks a minute");
  if (lost) {
    const query = gui.addFolder("query");
    query.add(tune, "queryText", ["?", "404"]).name("text");
    query.add(tune, "querySize", 0.5, 3).name("size");
    query.add(tune, "queryThick", 0.05, 0.4).name("thickness");
    query.add(tune, "queryCurve", 0.5, 1.6).name("curve");
    query.addColor(tune, "queryColor").name("colour");
    query.add(tune, "queryMetal", 0, 1).name("metal");
    query.add(tune, "queryRough", 0, 1).name("roughness");
    query.add(tune, "queryCoat", 0, 1).name("lacquer");
    query.add(tune, "glintOn").name("glint");
    query.add(tune, "glint", 0, 6).name("glint strength");
    query.add(tune, "glintEvery", 1, 12).name("glint every (s)");
  }
  const sky = gui.addFolder("sky");
  sky.add(tune, "warp", 0, 10);
  sky.add(tune, "fringeOn").name("fringe");
  sky.add(tune, "fringe", 0, 4).name("fringe strength");
  sky.add(tune, "clouds", 0.4, 1.6);
  gui.add({ copy: () => navigator.clipboard.writeText(JSON.stringify(tune, null, 2)) }, "copy").name("copy settings");
  return gui;
}
