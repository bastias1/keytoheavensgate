import * as THREE from "three";
import { createBlink } from "./blink";
import { quality } from "./quality";
import { ALMOND, STAR } from "./symbol";
import { tune } from "./tune";
import { flareD, ramp, way, wayNow } from "./way";

const STAR_Y = -7.1; // the star's centre in the symbol
const SPAN = 360; // symbol units across the Eye's square plane
const STAR_SPAN = 120; // symbol units across the star's own texture
const TRAVEL = { x: 70, y: 18 }; // how far the Pupil may slide from its place, in symbol units, at travel 1
const SIZE = 3.8; // the plane's side in world units: the almond is about 1.9 either side of the centre

/** A white `path` on black, `span` symbol units across centred on (0, `y`), as a mask texture. */
function mask(span: number, px: number, y: number, path: string, stroke = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, px, px);
  ctx.setTransform(px / span, 0, 0, px / span, px / 2, px / 2 - (y * px) / span);
  const p = new Path2D(path);
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.fill(p);
  if (stroke) {
    ctx.lineWidth = stroke;
    ctx.lineJoin = "round";
    ctx.stroke(p);
  }
  return new THREE.CanvasTexture(canvas);
}

/** Paints the Pupil, a star sampled from `tPupil`, onto a material in `uPupilColor`. The material needs an `alphaMap` (its UVs place the star). */
function paint<T extends THREE.Material>(m: T, uniforms: object) {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D tPupil;\nuniform vec2 uPupilAt;\nuniform float uPupilScale;\nuniform vec3 uPupilColor;")
      .replace(
        "#include <alphamap_fragment>",
        `#include <alphamap_fragment>
  diffuseColor.rgb = mix(diffuseColor.rgb, uPupilColor, texture2D(tPupil, (vAlphaMapUv - uPupilAt) * uPupilScale + 0.5).g);`,
      );
  };
  return m;
}

// The Halo: soft light behind the almond, wider than tall, a bright core and a long faint tail, breathing slowly.
const HALO_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength, uTime;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 4.0;
  float r = length(p);
  p.y *= 1.7;
  float d = length(p);
  float g = exp(-d * d * 1.2) + 0.35 * exp(-d * 1.4);
  g *= (0.88 + 0.12 * sin(uTime * 0.9)) * smoothstep(2.0, 1.5, r);
  gl_FragColor = vec4(uColor * g * uStrength, 1.0);
}`;

/** The Eye: a flat almond in one colour, the symbol's, with the Pupil painted on it. */
export function createEye() {
  const group = new THREE.Group();
  const star = mask(STAR_SPAN, 256, STAR_Y, STAR);
  const uniforms = {
    tPupil: { value: star },
    uPupilAt: { value: new THREE.Vector2() },
    uPupilScale: { value: 1 },
    uPupilColor: { value: new THREE.Color() },
  };
  const alphaMap = mask(SPAN, 1024, 0, ALMOND, 10);
  // With MSAA, alpha to coverage smooths the almond's edge; without it, a hard cut.
  const edge = quality.msaa > 0 ? { alphaToCoverage: true } : { alphaTest: 0.5 };
  const material = paint(new THREE.MeshStandardMaterial({ alphaMap, ...edge, roughness: 0.9, shadowSide: THREE.DoubleSide }), uniforms);
  const almond = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), material);
  group.add(almond);

  // Not in `group`: the Halo casts no shadow.
  const haloUniforms = { uColor: { value: new THREE.Color() }, uStrength: { value: 1 }, uTime: { value: 0 } };
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.ShaderMaterial({
      uniforms: haloUniforms,
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: HALO_FRAGMENT,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.position.z = -1.9; // well behind the almond, so Bands passing between them still catch its light

  const blink = createBlink();
  const meet = (-15 / SPAN) * SIZE; // where the almond closes: 15 symbol units below its centre, about a quarter of its lower half
  const glow = new THREE.Color(), to = new THREE.Vector2();
  return {
    group,
    halo,
    /** `look` is where the Eye looks, -1..1 on each axis; `dt` is zero under reduced motion, which stops the blinking. */
    update(look: THREE.Vector2, dt: number, time: number) {
      // The way through: A flares the Pupil from the centre till it fills the almond; B shuts the Eye; D flares it with the Bands.
      const p = wayNow();
      const flare = way.kind === "A" ? ramp(p, 0.3, 0.7) : 0, shut = way.kind === "B" ? ramp(p, 0.65, 0.85) : 0;
      const lit = way.kind === "D" ? flareD(p) : 0;
      // The Pupil slides toward `look`, kept within an ellipse so it stays inside the almond (up to travel 1 and size 1).
      const l = to.copy(look).clampLength(0, 1).multiplyScalar(1 - flare);
      const at = uniforms.uPupilAt.value;
      at.set(0.5 + (l.x * TRAVEL.x * tune.pupilTravel) / SPAN, 0.5 + (-STAR_Y + l.y * TRAVEL.y * tune.pupilTravel) / SPAN);
      uniforms.uPupilScale.value = SPAN / STAR_SPAN / (tune.pupilSize * (1 + 8 * flare));
      material.color.set(tune.eyeColor).lerp(glow.set(tune.glowColor), lit);
      uniforms.uPupilColor.value.set(tune.pupilColor);

      // Blinking: the almond's top and bottom close to a thin line just below the centre.
      const shutBy = Math.max(shut, tune.blinkOn && dt > 0 ? blink.step(dt, tune.blinkRate) : 0);
      const sy = 1 - 0.96 * shutBy;
      almond.scale.y = sy;
      almond.position.y = meet * (1 - sy);

      halo.visible = tune.haloOn;
      halo.scale.set(tune.haloSize, tune.haloSize, 1);
      haloUniforms.uColor.value.set(tune.glowColor);
      haloUniforms.uStrength.value = tune.halo;
      haloUniforms.uTime.value = time;
    },
  };
}
