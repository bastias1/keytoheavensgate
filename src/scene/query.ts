import * as THREE from "three";
import { tune } from "./tune";

const END = 2.8; // the hook's open end, in radians round its centre; at curve 1, the same "?" as the eye's pupil (`sdQuery` in eye.ts)

/** The "?" as a tube: the hook from its upper-left end, over the top and down to the middle, then the stem. */
function path(size: number, curve: number) {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const a = END - (i / 48) * (END + Math.PI / 2);
    points.push(new THREE.Vector3(Math.cos(a) * 0.4 * curve, 0.35 + Math.sin(a) * 0.4, 0));
  }
  for (let y = -0.1; y >= -0.35; y -= 0.05) points.push(new THREE.Vector3(0, y, 0));
  return new THREE.CatmullRomCurve3(points.map((p) => p.multiplyScalar(size)), false, "centripetal");
}

/** The Lost Page's solid Query: a white "?", matte like the Bands, with rounded ends and a dot. */
export function createQuery() {
  const group = new THREE.Group(); // turns toward the cursor, set by the scene
  const material = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.55 });
  const meshes = [0, 1, 2, 3].map(() => {
    const mesh = new THREE.Mesh(undefined, material);
    group.add(mesh);
    return mesh;
  });
  const [tube, start, end, dot] = meshes;
  let built = "";
  return {
    group,
    /** Rocks slowly, as if puzzled; `time` stands still under reduced motion. Rebuilt only when a slider moves. */
    update(time: number) {
      group.rotation.z = Math.sin(time * 0.7) * 0.12;
      material.color.set(tune.queryColor);
      const key = [tune.querySize, tune.queryThick, tune.queryCurve].join();
      if (key === built) return;
      built = key;
      const curve = path(tune.querySize, tune.queryCurve);
      const t = tune.queryThick;
      for (const m of meshes) m.geometry.dispose();
      tube.geometry = new THREE.TubeGeometry(curve, 200, t, 24);
      start.geometry = new THREE.SphereGeometry(t, 24, 16);
      end.geometry = start.geometry;
      start.position.copy(curve.getPoint(0));
      end.position.copy(curve.getPoint(1));
      dot.geometry = new THREE.SphereGeometry(t * 1.3, 32, 24);
      dot.position.set(0, -0.72 * tune.querySize, 0);
    },
  };
}
