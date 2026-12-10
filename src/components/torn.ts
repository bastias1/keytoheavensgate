/** A clip-path with torn left and right ends, the same jags every time for one `seed`. */
export function torn(seed: number, maxJag = 9) {
  // The shaders' usual sin hash: a stable pseudo-random jag, 1–(1 + maxJag) px in, for each point.
  const jag = (k: number) => 1 + ((Math.abs(Math.sin(seed * 12.9898 + k * 78.233)) * 43758.5453) % 1) * maxJag;
  const ys = Array.from({ length: 9 }, (_, k) => (k / 8) * 100);
  const right = ys.map((y, k) => `calc(100% - ${jag(k).toFixed(1)}px) ${y}%`);
  const left = ys.map((y, k) => `${jag(k + 9).toFixed(1)}px ${100 - y}%`);
  return `polygon(${[...right, ...left].join(",")})`;
}
