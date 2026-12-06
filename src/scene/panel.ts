import { WORDS, echo } from "./echo";
import { TIERS, type Tier, quality, setTier } from "./quality";
import { tune } from "./tune";
import { WAY_DEFAULTS, WAY_OPTIONS, type WayKind, type WayPolarity, arrive, resetWay, startWay, way } from "./way";

/**
 * Dev-only sliders for the scene. Only `?tune` in `next dev` opens it; the import is dropped from production builds.
 * `restart` rebuilds the scene, for the values it is built with.
 */
export async function openPanel(lost: boolean, restart: () => void) {
  if (process.env.NODE_ENV === "production" || !location.search.includes("tune")) return null;
  const { default: GUI } = await import("lil-gui");
  const gui = new GUI({ title: "tune", width: 275 });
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
  bands.addColor(tune, "bandColor").name("colour");
  bands.addColor(tune, "inkColor").name("text colour");
  bands.add(tune, "glowOn").name("glow");
  bands.add(tune, "glow", 0, 6).name("glow strength");
  bands.add(tune, "glowTrail", 1, 20, 1).name("glow trail");
  bands.addColor(tune, "glowColor").name("glow colour");
  bands.add(tune, "echoOn").name("menu echo");
  bands.add(tune, "echoSpeed", 0.25, 6).name("echo sweep speed");
  bands.add(tune, "echoLevel", 0.1, 3).name("echo swing (s)");
  bands.add(tune, "echoBack", 0.05, 3).name("echo swing back (s)");
  bands.add(tune, "echoEase", 1, 6).name("echo ease");
  bands.add(tune, "echoWave", 0, 0.4).name("echo wave");
  bands.add(tune, "echoReturn", 0, 4).name("echo return (s)");
  const through = gui.addFolder("way through");
  const durationCtrl = through.add(tune, "wayDuration", 0.4, 6, 0.05).name("duration (s)");
  through
    .add(tune, "way", WAY_OPTIONS)
    .name("way")
    .onChange((k: WayKind) => {
      tune.wayDuration = WAY_DEFAULTS[k];
      durationCtrl.updateDisplay();
    });
  // Move `way` above `duration (s)` so the preset selector sits first in the folder.
  const wayCtrl = through.controllers[through.controllers.length - 1];
  through.$children.prepend(wayCtrl.domElement);
  through
    .add(tune, "wayPolarity", ["light", "dark"])
    .name("polarity (E/H/J/K)")
    .onChange((v: WayPolarity) => {
      way.polarity = v;
    });
  through.add(tune, "wayStrength", 0.25, 2.5, 0.05).name("intensity");
  through
    .add(
      {
        preview: () => {
          resetWay();
          const word = echo.word || WORDS[0];
          const href = word === "VIDEOS" ? "https://videos.keytoheavensgate.me" : `/${word.toLowerCase()}`;
          startWay({
            word,
            href,
            kind: tune.way,
            polarity: tune.wayPolarity,
            d: tune.wayDuration,
            go: false,
          });
        },
      },
      "preview",
    )
    .name("play preview");
  through.add(tune, "goAfter").name("go after");
  through.add(tune, "arrivalOn").name("arrival (with go after)");
  through.add(tune, "arrivalDuration", 0.2, 3, 0.05).name("arrival (s)");
  through
    .add(
      {
        arrival: () => {
          const root = document.documentElement;
          root.style.setProperty("--arrival", `${tune.arrivalDuration}s`);
          root.dataset.arrival = "wait";
          setTimeout(arrive, 300);
        },
      },
      "arrival",
    )
    .name("play arrival");
  const eye = gui.addFolder("eye");
  eye.add(tune, "haloOn").name("halo");
  eye.add(tune, "halo", 0, 3).name("halo strength");
  eye.add(tune, "haloSize", 0.3, 3).name("halo size");
  eye.addColor(tune, "eyeColor").name("colour");
  eye.addColor(tune, "pupilColor").name("pupil colour");
  eye.add(tune, "pupilSize", 0.3, 1.3).name("pupil size");
  eye.add(tune, "pupilTravel", 0, 1).name("pupil travel");
  eye.add(tune, "eyeTurn", 0, 4).name("eye turn");
  eye.add(tune, "blinkOn").name("blink");
  eye.add(tune, "blinkRate", 0, 60).name("blinks a minute");
  if (lost) {
    const query = gui.addFolder("query");
    query.add(tune, "queryText").name("text");
    query.add(tune, "querySize", 0.5, 4).name("size");
    query.add(tune, "queryDepth", 0.02, 1.5).name("depth");
    query.add(tune, "queryBevel", 0, 0.2).name("bevel");
    query.addColor(tune, "queryColor").name("colour");
    query.add(tune, "queryMetal", 0, 1).name("metal");
    query.add(tune, "queryRough", 0, 1).name("roughness");
    query.add(tune, "queryCoat", 0, 1).name("lacquer");
    query.add(tune, "glintOn").name("glint");
    query.add(tune, "glint", 0, 6).name("glint strength");
    query.add(tune, "glintEvery", 1, 12).name("glint every (s)");
  }
  const sky = gui.addFolder("sky");
  sky.add(tune, "cloudsOn").name("clouds");
  sky.addColor(tune, "background").name("background");
  sky.add(tune, "clouds", 0.4, 1.6).name("cloud cover");
  sky.add(tune, "shadowsOn").name("shadows");
  // The device's budget (quality.ts). Pixel density, octaves and sky scale act at once; the rest rebuild the scene on release.
  const q = gui.addFolder("quality");
  q.add(quality, "tier", Object.keys(TIERS)).onChange((t: Tier) => (setTier(t), restart()));
  q.add(quality, "watchdog").name("watchdog");
  q.add(quality, "density").name("density now").listen().disable();
  q.add(quality, "pixelDensity", 0.5, 3, 0.25).name("density cap");
  q.add(quality, "cloudOctaves", 1, 8, 1).name("cloud octaves");
  q.add(quality, "skyScale", 0.25, 1, 0.05).name("sky scale");
  const rebuild = [
    q.add(quality, "msaa", [0, 2, 4, 8]).name("msaa"),
    q.add(quality, "shadowSize", [512, 1024, 2048, 4096]).name("shadow map"),
    q.add(quality, "bandSegments", 32, 512, 16).name("band segments"),
    q.add(quality, "whisperWidth", [1024, 2048, 4096, 8192]).name("whisper width"),
    q.add(quality, "anisotropy", [1, 2, 4, 8, 16]).name("anisotropy"),
  ];
  for (const c of rebuild) c.onFinishChange(restart);
  gui.add({ copy: () => navigator.clipboard.writeText(JSON.stringify({ ...tune, quality }, null, 2)) }, "copy").name("copy settings");
  return gui;
}
