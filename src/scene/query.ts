import * as THREE from "three";
import { tune } from "./tune";

const V = (x: number, y: number) => new THREE.Vector3(x, y, 0);
const END = 2.8; // the "?"'s hook's open end, in radians round its centre

/**
 * The Query's strokes, about 1.7 tall and centred on 0, as curves and dots: "?" (a hook from its upper-left end, over
 * the top and down to the middle, then a stem and a dot) or "404" (straight-stroked fours round an oval nought).
 * `curve` widens the "?"'s hook. Both Queries draw from these: the solid one as tubes, the eye's pupil as a mask.
 */
export function glyph(text: string, curve: number): { curves: THREE.Curve<THREE.Vector3>[]; dots: THREE.Vector3[] } {
  if (text === "404") {
    const four = (x: number) => [
      new THREE.LineCurve3(V(x + 0.2, 0.8), V(x - 0.4, -0.25)),
      new THREE.LineCurve3(V(x - 0.4, -0.25), V(x + 0.4, -0.25)),
      new THREE.LineCurve3(V(x + 0.2, 0.8), V(x + 0.2, -0.8)),
    ];
    const nought = Array.from({ length: 32 }, (_, i) => V(Math.cos((i / 32) * 2 * Math.PI) * 0.38, Math.sin((i / 32) * 2 * Math.PI) * 0.8));
    return { curves: [...four(-1.05), new THREE.CatmullRomCurve3(nought, true), ...four(1.05)], dots: [] };
  }
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = END - (i / 48) * (END + Math.PI / 2);
    points.push(V(Math.cos(a) * 0.4 * curve, 0.35 + Math.sin(a) * 0.4));
  }
  for (let y = -0.1; y >= -0.35; y -= 0.05) points.push(V(0, y));
  return { curves: [new THREE.CatmullRomCurve3(points, false, "centripetal")], dots: [V(0, -0.72)] };
}

const closed = (c: THREE.Curve<THREE.Vector3>) => c instanceof THREE.CatmullRomCurve3 && c.closed;

/** The Lost Page's solid Query: the strokes as tubes, matte like the Bands, with rounded ends and round dots. */
export function createQuery() {
  const group = new THREE.Group(); // turns toward the cursor, set by the scene
  const strokes = new THREE.Group(); // in the strokes' own units, scaled to `tune.querySize`
  group.add(strokes);
  const material = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.55 });
  let built = "";
  return {
    group,
    /** Rocks slowly, as if puzzled; `time` stands still under reduced motion. Rebuilt only when a slider moves. */
    update(time: number) {
      group.rotation.z = Math.sin(time * 0.7) * 0.12;
      material.color.set(tune.queryColor);
      strokes.scale.setScalar(tune.querySize);
      const key = [tune.queryText, tune.querySize, tune.queryThick, tune.queryCurve].join();
      if (key === built) return;
      built = key;
      for (const m of [...strokes.children] as THREE.Mesh[]) {
        m.geometry.dispose();
        strokes.remove(m);
      }
      const r = tune.queryThick / tune.querySize; // the thickness stays in world units whatever the size
      const add = (geometry: THREE.BufferGeometry, at?: THREE.Vector3) => {
        const m = new THREE.Mesh(geometry, material);
        m.castShadow = m.receiveShadow = true;
        if (at) m.position.copy(at);
        strokes.add(m);
      };
      const { curves, dots } = glyph(tune.queryText, tune.queryCurve);
      for (const c of curves) {
        add(new THREE.TubeGeometry(c, closed(c) ? 128 : 96, r, 24, closed(c)));
        if (!closed(c)) for (const end of [0, 1]) add(new THREE.SphereGeometry(r, 24, 16), c.getPoint(end));
      }
      for (const d of dots) add(new THREE.SphereGeometry(r * 1.3, 32, 24), d);
    },
  };
}
