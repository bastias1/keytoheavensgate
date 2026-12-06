import * as THREE from "three";
import { createBlink } from "./blink";
import { ALMOND, STAR } from "./symbol";
import { tune } from "./tune";
import { easeInOut, easeOut, flareD, span, way, wayNow } from "./way";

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

/** The Eye: a flat almond in one colour, the symbol's, with the Pupil painted on it. `msaa`: whether what it is drawn to has MSAA. `dev` enables Halo & prototype ways. */
export function createEye(msaa: boolean, dev = false) {
  const isDev = process.env.NODE_ENV !== "production" && dev;
  const group = new THREE.Group();
  const star = mask(STAR_SPAN, 256, STAR_Y, STAR);
  const uniforms = {
    tPupil: { value: star },
    uPupilAt: { value: new THREE.Vector2() },
    uPupilScale: { value: SPAN / STAR_SPAN / tune.pupilSize },
    uPupilColor: { value: new THREE.Color(tune.pupilColor) },
  };
  const alphaMap = mask(SPAN, 1024, 0, ALMOND, 10);
  // With MSAA, alpha to coverage smooths the almond's edge; without it, a hard cut.
  const edge = msaa ? { alphaToCoverage: true } : { alphaTest: 0.5 };
  const material = paint(
    new THREE.MeshStandardMaterial({
      color: tune.eyeColor,
      alphaMap,
      ...edge,
      roughness: 0.9,
      shadowSide: THREE.DoubleSide,
    }),
    uniforms,
  );
  const almond = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), material);
  group.add(almond);

  // Halo is off in the chosen settings (`haloOn: false`); only allocate its mesh and shader in dev (`?tune`).
  let halo: THREE.Mesh | null = null;
  let haloUniforms: { uColor: { value: THREE.Color }; uStrength: { value: number }; uTime: { value: number } } | null = null;
  if (isDev) {
    haloUniforms = { uColor: { value: new THREE.Color() }, uStrength: { value: 1 }, uTime: { value: 0 } };
    halo = new THREE.Mesh(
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
    halo.position.z = -1.9;
  }

  const blink = createBlink();
  const meet = (-15 / SPAN) * SIZE; // where the almond closes: 15 symbol units below its centre, about a quarter of its lower half
  const glow = new THREE.Color(), to = new THREE.Vector2(), slashTo = new THREE.Vector2(0.85, 0);
  return {
    group,
    halo,
    /** `look` is where the Eye looks, -1..1 on each axis; `dt` is zero under reduced motion, which stops the blinking. */
    update(look: THREE.Vector2, dt: number, time: number) {
      const p = dt > 0 ? wayNow() : 0;

      if (!isDev) {
        // Lean main-page path: only Way H's slash look sweep + normal cursor tracking & blinking.
        const l = to.copy(look).clampLength(0, 1);
        if (p > 0) l.lerp(slashTo, easeOut(p, 0.06, 0.34));
        uniforms.uPupilAt.value.set(
          0.5 + (l.x * TRAVEL.x * tune.pupilTravel) / SPAN,
          0.5 + (-STAR_Y + l.y * TRAVEL.y * tune.pupilTravel) / SPAN,
        );
        const shutBy = tune.blinkOn && dt > 0 ? blink.step(dt, tune.blinkRate) : 0;
        const sy = 1 - 0.96 * shutBy;
        almond.scale.y = sy;
        almond.position.y = meet * (1 - sy);
        return;
      }

      // Dev (`?tune` / `?menu`) path: full choreography across all prototype ways and Halo controls.
      const k = way.kind;
      const s = tune.wayStrength;
      const flareA = k === "A" ? easeInOut(p, 0.28, 0.70) : 0;
      const shutB = k === "B" ? easeOut(p, 0.62, 0.84) : 0;
      const lit = k === "D" ? flareD(p) : 0;
      const centerE = k === "E" ? easeOut(p, 0, 0.28) : 0;
      const centerF = k === "F" ? easeOut(p, 0, 0.45) : 0;
      const detentF = k === "F" && p > 0 ? Math.sin(Math.PI * span(p, 0.48, 0.64)) : 0;
      const widenF = k === "F" ? easeInOut(p, 0.64, 0.96) : 0;
      const flareF = k === "F" ? easeInOut(p, 0.66, 0.96) : 0;
      const centerG = k === "G" ? easeOut(p, 0, 0.28) : 0;
      const flareG = k === "G" ? easeInOut(p, 0.64, 0.92) : 0;
      const slashH = k === "H" ? easeOut(p, 0.06, 0.34) : 0;
      const shutK = k === "K" ? easeOut(p, 0.03, 0.25) : 0;
      const centerK = k === "K" ? easeOut(p, 0, 0.18) : 0;

      const center = Math.max(flareA, centerE, centerF, centerG, centerK);
      const l = to.copy(look).clampLength(0, 1).multiplyScalar(1 - center);
      if (slashH > 0) l.lerp(slashTo, slashH);
      const at = uniforms.uPupilAt.value;
      at.set(0.5 + (l.x * TRAVEL.x * tune.pupilTravel) / SPAN, 0.5 + (-STAR_Y + l.y * TRAVEL.y * tune.pupilTravel) / SPAN);
      const pupilMul = (1 + 8 * flareA + 6 * flareF + 8 * flareG) * (1 + 0.18 * detentF);
      uniforms.uPupilScale.value = SPAN / STAR_SPAN / (tune.pupilSize * pupilMul);
      material.color.set(tune.eyeColor).lerp(glow.set(tune.glowColor), lit);
      uniforms.uPupilColor.value.set(tune.pupilColor).multiplyScalar(1 + 1.5 * s * detentF);

      const shut = Math.max(shutB, shutK);
      const shutBy = Math.max(shut, tune.blinkOn && dt > 0 ? blink.step(dt, tune.blinkRate) : 0);
      const sy = 1 - 0.96 * shutBy;
      almond.scale.y = sy * (1 + 1.8 * s * widenF);
      almond.position.y = meet * (1 - sy);

      if (halo && haloUniforms) {
        halo.visible = tune.haloOn || detentF > 0.01;
        halo.scale.set(tune.haloSize, tune.haloSize, 1);
        haloUniforms.uColor.value.set(tune.glowColor);
        haloUniforms.uStrength.value = tune.haloOn ? tune.halo * (1 + 1.2 * s * detentF) : 1.8 * s * detentF;
        haloUniforms.uTime.value = time;
      }
    },
  };
}
