import * as THREE from "three";

// Each band carries one phrase in Gate Script, carved into the white and filled with near-black ink.
export const PHRASES = [
  "the wheels were full of eyes round about",
  "a wheel within a wheel",
  "whither the spirit was to go they went",
  "nothing passes the gate unseen",
  "key to heavens gate",
];

/** radius, width, spin (rad/s; the sign is the direction), tilt of the band's axis */
const BANDS: [number, number, number, [number, number, number]][] = [
  [3.25, 0.42, 0.22, [1.25, 0.2, 0.1]],
  [3.7, 0.5, -0.16, [0.35, 0.1, 1.1]],
  [4.15, 0.38, 0.12, [1.7, 0.9, 0.0]],
  [4.6, 0.56, -0.09, [0.9, -0.7, 0.4]],
  [5.05, 0.46, 0.07, [1.45, 0.0, -0.8]],
];
const THICK = 0.09;

/** The phrase repeated round the band: ink for the colour map, a softened copy for the carving's depth. */
function carving(text: string, radius: number, width: number) {
  const H = 160;
  const W = Math.min(8192, Math.round((H * (2 * Math.PI * radius)) / width));
  const draw = (blur: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.font = `${H * 0.5}px "Gate Script"`;
    ctx.textBaseline = "middle";
    const unit = `${text} - `;
    const step = ctx.measureText(unit).width;
    const copies = Math.max(1, Math.round(W / step));
    ctx.save();
    ctx.scale(W / (copies * step), 1); // a whole number of copies, so the seam doesn't show
    ctx.filter = blur ? `blur(${blur}px)` : "none";
    ctx.fillStyle = blur ? "#000" : "#17191c";
    for (let i = 0; i < copies; i++) ctx.fillText(unit, i * step, H / 2 + H * 0.06);
    ctx.restore();
    return canvas;
  };
  const map = new THREE.CanvasTexture(draw(0));
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(draw(2));
  for (const t of [map, bump]) {
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 8;
  }
  return { map, bump };
}

function band(text: string, radius: number, width: number) {
  const { map, bump } = carving(text, radius, width);
  const face = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 3, roughness: 0.5 });
  const plain = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.55, side: THREE.DoubleSide });
  const g = new THREE.Group();
  const seg = 256;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, seg, 1, true), face));
  const inside = new THREE.CylinderGeometry(radius - THICK, radius - THICK, width, seg, 1, true);
  g.add(new THREE.Mesh(inside, plain));
  for (const y of [-width / 2, width / 2]) {
    const rim = new THREE.Mesh(new THREE.RingGeometry(radius - THICK, radius, seg), plain);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = y;
    g.add(rim);
  }
  return g;
}

export function createBands() {
  const group = new THREE.Group();
  const spinners = BANDS.map(([radius, width, speed, tilt], i) => {
    const pivot = new THREE.Group(); // holds the tilt and drifts it slowly
    pivot.rotation.set(...tilt);
    const ring = band(PHRASES[i], radius, width);
    pivot.add(ring);
    group.add(pivot);
    return { pivot, ring, speed, tilt };
  });
  return {
    group,
    update(time: number) {
      for (const { pivot, ring, speed, tilt } of spinners) {
        ring.rotation.y = time * speed;
        pivot.rotation.x = tilt[0] + Math.sin(time * 0.05 + tilt[1]) * 0.15;
        pivot.rotation.z = tilt[2] + time * speed * 0.15;
      }
    },
  };
}
