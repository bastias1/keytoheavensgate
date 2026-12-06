import * as THREE from "three";
import { createClouds } from "./clouds";
import { quality } from "./quality";
import { STAR } from "./symbol";
import { tune } from "./tune";
import { easeInOut, easeOut, holdbeat, way, wayNow } from "./way";

const STAR_PX = 512;
const STAR_SPAN = 140; // symbol units across the stencil mask (STAR is 58×88 around y = -7.1)
const STAR_Y = -7.1; // matches eye.ts's STAR_Y
const EYE_MEET = (-15 / 360) * 3.8; // world Y of the Eye's closed blink seam (eye.ts)
const DIAG_LEN = Math.hypot(1, 0.6); // unit normal length for query.ts's x + 0.6y glint axis

const QUAD_VERTEX = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }";

const BACKGROUND_FRAGMENT = /* glsl */ `
uniform sampler2D tSky;
uniform vec3 uClearColor;
uniform float uMix;
varying vec2 vUv;
void main() {
  vec3 sky = texture2D(tSky, vUv).rgb;
  gl_FragColor = vec4(mix(uClearColor, sky, uMix), 1.0);
}`;

// All transition post-processing operates in linear scene-referred HDR (HalfFloatType) strictly before colorspace_fragment.
// Mode 0 takes an immediate uniform branch so steady-state idle frames pay zero extra taps or ALU.
const OUTPUT_FRAGMENT = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tStar;
uniform int uMode;
uniform int uSamples;
uniform float uAspect;
uniform float uFull;
uniform float uPolarity;
uniform float uParamA;
uniform float uParamB;
uniform float uParamC;
uniform float uCutY;
uniform vec2 uCutNorm;
varying vec2 vUv;

void main() {
  if (uMode == 0) {
    gl_FragColor = texture2D(tScene, vUv);
    #include <colorspace_fragment>
    return;
  }

  // Mode 1: Linear-HDR exposure whiteout (ways A, D, F, G)
  if (uMode == 1) {
    vec3 col = texture2D(tScene, vUv).rgb;
    float w = uParamA;
    col = col * exp2(5.5 * w) + vec3(w * w * 1.15);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    return;
  }

  // Mode 2: Shaped Pupil STAR stencil cutout & holdbeat (way E)
  if (uMode == 2) {
    vec3 col = texture2D(tScene, vUv).rgb;
    vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
    float scale = uParamA;
    float mixAmt = uParamB;
    float fade = uParamC;
    float inside = 0.0;
    if (scale > 0.0005) {
      vec2 suv = q / scale + 0.5;
      float m = texture2D(tStar, suv).r;
      float fw = clamp(fwidth(m), 0.001, 0.45);
      inside = smoothstep(0.5 - fw, 0.5 + fw, m);
    }
    if (uPolarity > 0.5) {
      col = mix(col, vec3(1.0), max(inside, fade) * mixAmt);
    } else {
      col = mix(col, vec3(0.0), clamp((1.0 - inside) * mixAmt + fade, 0.0, 1.0));
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    return;
  }

  // Mode 3: Slit-scan / radial hyperspace streak blur (way I)
  if (uMode == 3) {
    float zoomBlur = uParamA;
    float spinBlur = uParamB;
    float w = uParamC;
    vec2 d = vUv - 0.5;
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float invN = 1.0 / float(uSamples);
    float disp = uFull > 0.5 ? 0.55 * zoomBlur : 0.0;
    vec3 acc = vec3(0.0);
    vec3 accW = vec3(0.0);
    for (int i = 0; i < 12; i++) {
      if (i >= uSamples) break;
      float t = (float(i) + jitter) * invN;
      float sc = 1.0 - zoomBlur * t;
      float a = spinBlur * t;
      float ca = cos(a), sa = sin(a);
      vec2 rd = vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y) * sc;
      vec3 s = texture2D(tScene, clamp(0.5 + rd, 0.0, 1.0)).rgb;
      vec3 wt = vec3(1.0 + disp * (t - 0.5), 1.0, 1.0 - disp * (t - 0.5));
      acc += s * wt;
      accW += wt;
    }
    vec3 col = acc / max(accW, vec3(1e-4));
    col = col * exp2(5.5 * w) + vec3(w * w * 1.15);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    return;
  }

  // Mode 4: Transient gravitational lensing & Einstein-radius inversion (way J)
  if (uMode == 4) {
    float rE = uParamA;
    float resolve = uParamB;
    vec2 invAspect = vec2(1.0 / uAspect, 1.0);
    vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
    float r2 = dot(q, q);
    float r = sqrt(r2 + 1e-6);
    float defl = (rE * rE) / (r2 + 0.0018);
    vec2 beta = q * (1.0 - defl);
    vec2 uv = clamp(beta * invAspect + 0.5, 0.0, 1.0);
    vec3 col;
    if (uFull > 0.5 && rE > 0.001) {
      float dRim = (r - rE) / max(0.06, rE * 0.35);
      float rim = exp(-dRim * dRim);
      vec2 o = normalize(q + vec2(1e-5, 0.0)) * invAspect * (0.012 * rim * clamp(rE * 5.0, 0.0, 1.0));
      col = vec3(
        texture2D(tScene, clamp(uv - o, 0.0, 1.0)).r,
        texture2D(tScene, uv).g,
        texture2D(tScene, clamp(uv + o, 0.0, 1.0)).b
      );
    } else {
      col = texture2D(tScene, uv).rgb;
    }
    float dCaustic = (r - rE) / max(0.025, rE * 0.14);
    float caustic = exp(-dCaustic * dCaustic) * smoothstep(0.02, 0.15, rE) * (1.0 - resolve);
    if (uPolarity > 0.5) {
      col += vec3(caustic * 0.45);
      float inside = 1.0 - smoothstep(rE * 0.45, rE * 1.05 + 1e-4, r);
      float mixW = clamp(max(resolve * inside, resolve * resolve), 0.0, 1.0);
      col = mix(col * exp2(3.0 * resolve), vec3(1.0), mixW);
    } else {
      col += vec3(caustic * 0.35);
      float shadow = 1.0 - smoothstep(rE * 0.55, rE * 1.05 + 1e-4, r);
      float mixB = clamp(max(resolve * shadow, resolve * resolve), 0.0, 1.0);
      col = mix(col, vec3(0.0), mixB);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    return;
  }

  // Mode 5: Frame-buffer freeze & blink-line / katana shear (way K)
  if (uMode == 5) {
    vec2 invAspect = vec2(1.0 / uAspect, 1.0);
    vec2 q = (vUv - vec2(0.5, uCutY)) * vec2(uAspect, 1.0);
    vec2 n = uCutNorm;
    vec2 t = vec2(-n.y, n.x);
    float dist = dot(q, n);
    float fw = max(fwidth(dist), 1e-4);
    float side = dist >= 0.0 ? 1.0 : -1.0;
    float flash = uParamA;
    float slip = uParamB;
    float part = uParamC;
    vec3 chasm = uPolarity > 0.5 ? vec3(1.0) : vec3(0.0);

    float halfMask = part > 1e-5 ? smoothstep(part - fw, part + fw, abs(dist)) : 1.0;
    vec2 shiftedQ = q - side * (n * part + t * slip);
    vec2 suv = shiftedQ * invAspect + vec2(0.5, uCutY);
    float inBounds = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);
    vec3 sampleCol = inBounds > 0.5 ? texture2D(tScene, suv).rgb : chasm;
    vec3 col = mix(chasm, sampleCol, halfMask);

    if (flash > 0.001) {
      float lineAlpha = 1.0 - smoothstep(0.75 * fw, 1.75 * fw, abs(dist));
      vec3 inv = vec3(1.0) - clamp(col, 0.0, 1.0);
      col = mix(col, inv, lineAlpha * flash);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    return;
  }

  // Mode 6: Cloud surge & linear celluloid overexposure (way L)
  if (uMode == 6) {
    float burn = uParamA;
    float strength = uParamB;
    vec3 col = texture2D(tScene, vUv).rgb;
    if (burn > 0.001) {
      vec2 stepUv = vec2(1.0 / uAspect, 1.0) * (0.0022 * exp2(3.8 * burn) * strength);
      vec3 bleed = 0.25 * (
        texture2D(tScene, clamp(vUv + vec2(stepUv.x, 0.0), 0.0, 1.0)).rgb +
        texture2D(tScene, clamp(vUv - vec2(stepUv.x, 0.0), 0.0, 1.0)).rgb +
        texture2D(tScene, clamp(vUv + vec2(0.0, stepUv.y), 0.0, 1.0)).rgb +
        texture2D(tScene, clamp(vUv - vec2(0.0, stepUv.y), 0.0, 1.0)).rgb
      );
      vec3 hdr = mix(col, max(col, bleed), burn * 0.85);
      col = hdr * exp2(burn * 7.0) + vec3(burn * burn * burn * 1.25);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    return;
  }

  gl_FragColor = texture2D(tScene, vUv);
  #include <colorspace_fragment>
}`;

/** Renders `STAR` once into a 512×512 mask texture centred on (0, -7.1) over a 140-unit span. */
function makeStarMask() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = STAR_PX;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, STAR_PX, STAR_PX);
  ctx.setTransform(STAR_PX / STAR_SPAN, 0, 0, STAR_PX / STAR_SPAN, STAR_PX / 2, STAR_PX / 2 - (STAR_Y * STAR_PX) / STAR_SPAN);
  ctx.filter = "blur(1px)";
  ctx.fillStyle = "#fff";
  ctx.fill(new Path2D(STAR));
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * How a frame is put together: the sky drawn small into its own target (soft clouds need neither full resolution nor
 * MSAA), the scene laid over it, then that to the screen in sRGB. Adds the sky to `scene` as its background quad, so
 * light added onto the sky (the Halo) still lands on it.
 */
export function createFrame(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  const clouds = createClouds();
  const sky = new THREE.Scene().add(clouds.mesh);
  const skyTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const sceneTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.msaa });
  const starMask = makeStarMask();
  const flat = new THREE.Camera();
  const quad = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: QUAD_VERTEX,
        fragmentShader,
        depthWrite: false,
        depthTest: false,
      }),
    );
    mesh.frustumCulled = false;
    return mesh;
  };

  const outUniforms = {
    tScene: { value: sceneTarget.texture },
    tStar: { value: starMask },
    uMode: { value: 0 },
    uSamples: { value: 12 },
    uAspect: { value: 1 },
    uFull: { value: 1 },
    uPolarity: { value: 1 },
    uParamA: { value: 0 },
    uParamB: { value: 0 },
    uParamC: { value: 0 },
    uCutY: { value: 0.5 },
    uCutNorm: { value: new THREE.Vector2(0, 1) },
  };
  // The custom shaders write linear light, so the last pass runs linear-HDR transitions then converts to sRGB.
  const outputQuad = quad(OUTPUT_FRAGMENT, outUniforms);
  const output = new THREE.Scene().add(outputQuad);

  const bgUniforms = {
    tSky: { value: skyTarget.texture },
    uClearColor: { value: new THREE.Color(tune.background) },
    uMix: { value: 1 },
  };
  const background = quad(BACKGROUND_FRAGMENT, bgUniforms);
  background.renderOrder = -1;
  scene.add(background);

  const size = new THREE.Vector2(), skySize = new THREE.Vector2();
  let prevTime = -1;
  let surgeTime = 0;
  let frozen = false;
  let hasScene = false;

  return {
    /** Draws one frame of `scene` seen by `camera`, `time` seconds in. */
    render(camera: THREE.PerspectiveCamera, time: number) {
      const dt = prevTime < 0 ? 0 : Math.max(0, Math.min(0.1, time - prevTime));
      prevTime = time;

      const p = wayNow();
      const kind = way.kind;
      const isL = kind === "L" && p > 0;
      const drawSky = tune.cloudsOn || isL;
      const surge = isL ? easeInOut(p, 0, 0.75) * tune.wayStrength : 0;
      if (isL) surgeTime += dt * 0.18 * (1 + 9 * surge);

      renderer.getDrawingBufferSize(size);
      const aspect = size.x / Math.max(1, size.y);

      // Candidate K freezes the resolved 4x MSAA sceneTarget from p = 0.26 onward, resuming on rewind / pageshow.
      frozen = hasScene && kind === "K" && p >= 0.26;
      if (!frozen) {
        sceneTarget.setSize(size.x, size.y); // no-op unless the canvas changed

        renderer.setClearColor(tune.background);
        bgUniforms.uClearColor.value.set(tune.background);
        bgUniforms.uMix.value = tune.cloudsOn ? 1 : easeOut(p, 0, 0.35);
        background.visible = drawSky;

        if (drawSky) {
          skySize.set(Math.max(1, Math.round(size.x * quality.skyScale)), Math.max(1, Math.round(size.y * quality.skyScale)));
          skyTarget.setSize(skySize.x, skySize.y);
          clouds.uniforms.uRes.value.copy(skySize);
          clouds.uniforms.uTime.value = time;
          clouds.uniforms.uDensity.value = tune.clouds;
          clouds.uniforms.uOctaves.value = quality.cloudOctaves;
          clouds.uniforms.uSurge.value = surge;
          clouds.uniforms.uSurgeTime.value = surgeTime;
          renderer.setRenderTarget(skyTarget);
          renderer.render(sky, flat);
        }

        renderer.setRenderTarget(sceneTarget);
        renderer.render(scene, camera);
        hasScene = true;
      }

      // Configure linear-HDR output post-pass; stays on Mode 0 fast path whenever idle.
      outUniforms.uAspect.value = aspect;
      outUniforms.uFull.value = quality.tier === "light" ? 0 : 1;
      outUniforms.uPolarity.value = way.polarity === "light" ? 1 : 0;

      if (p <= 0) {
        outUniforms.uMode.value = 0;
      } else if (kind === "A" || kind === "D" || kind === "F" || kind === "G") {
        const w = easeInOut(p, 0.74, 0.97);
        outUniforms.uMode.value = w > 0 ? 1 : 0;
        outUniforms.uParamA.value = w;
      } else if (kind === "E") {
        const h = holdbeat(p, 0.10, 0.56, 0.78, 0.98, 0.72);
        const s = Math.max(0.2, tune.wayStrength);
        const diag = Math.hypot(aspect * 0.5, 0.5); // screen corner radius in q-space; STAR's bowed waist is ~0.0915 * scale
        outUniforms.uMode.value = 2;
        if (way.polarity === "light") {
          const startScale = 0.28, holdScale = 2.6 * s, endScale = 26.0 * diag;
          const scale = h <= 0.72
            ? startScale * Math.pow(holdScale / startScale, h / 0.72)
            : holdScale * Math.pow(endScale / holdScale, (h - 0.72) / 0.28);
          outUniforms.uParamA.value = scale;
          outUniforms.uParamB.value = easeOut(p, 0.04, 0.12);
          outUniforms.uParamC.value = easeInOut(p, 0.93, 0.99);
        } else {
          const startScale = 24.0 * diag, holdScale = 1.2 * s;
          const scale = h <= 0.72
            ? startScale * Math.pow(holdScale / startScale, h / 0.72)
            : holdScale * (1 - (h - 0.72) / 0.28);
          outUniforms.uParamA.value = scale;
          outUniforms.uParamB.value = easeOut(p, 0, 0.08);
          outUniforms.uParamC.value = easeInOut(p, 0.95, 0.99);
        }
      } else if (kind === "I") {
        const streak = easeInOut(p, 0.10, 0.92);
        const w = easeInOut(p, 0.68, 0.98);
        if (streak > 0 || w > 0) {
          outUniforms.uMode.value = 3;
          outUniforms.uSamples.value = quality.tier === "light" ? 6 : 12;
          outUniforms.uParamA.value = Math.min(0.92, 0.58 * streak * Math.min(1.5, Math.max(0, tune.wayStrength)));
          outUniforms.uParamB.value = 0.28 * streak * tune.wayStrength;
          outUniforms.uParamC.value = w;
        } else {
          outUniforms.uMode.value = 0;
        }
      } else if (kind === "J") {
        const grow = easeInOut(p, 0.04, 0.44);
        const surgeJ = easeInOut(p, 0.44, 0.98);
        const resolve = easeInOut(p, 0.68, 0.97);
        if (grow > 0 || resolve > 0) {
          const s = Math.max(0.1, tune.wayStrength);
          const rMid = 0.15 * s;
          const rMax = 1.85 * Math.max(1, aspect / 1.6);
          outUniforms.uMode.value = 4;
          outUniforms.uParamA.value = p <= 0.44 ? rMid * grow : rMid * Math.pow(rMax / rMid, surgeJ);
          outUniforms.uParamB.value = resolve;
        } else {
          outUniforms.uMode.value = 0;
        }
      } else if (kind === "K" && p >= 0.26) {
        outUniforms.uMode.value = 5;
        const flash = easeOut(p, 0.26, 0.29) * (1 - easeInOut(p, 0.35, 0.42));
        const slip = easeOut(p, 0.34, 0.54) * 0.065 * tune.wayStrength;
        const nx = way.lost ? 1 / DIAG_LEN : 0;
        const ny = way.lost ? 0.6 / DIAG_LEN : 1;
        outUniforms.uCutNorm.value.set(nx, ny);
        if (way.lost) {
          outUniforms.uCutY.value = 0.5;
        } else {
          const visibleH = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
          outUniforms.uCutY.value = 0.5 + EYE_MEET / Math.max(0.01, visibleH);
        }
        const maxDist = Math.abs(nx) * (aspect * 0.5) + Math.abs(ny) * 0.52;
        const part = easeInOut(p, 0.48, 0.98) * Math.max(0.85, maxDist + 0.08);
        outUniforms.uParamA.value = flash;
        outUniforms.uParamB.value = slip;
        outUniforms.uParamC.value = part;
      } else if (kind === "L") {
        const burn = easeInOut(p, 0.32, 0.97);
        outUniforms.uMode.value = burn > 0 ? 6 : 0;
        outUniforms.uParamA.value = burn;
        outUniforms.uParamB.value = Math.max(0.3, Math.min(2.0, tune.wayStrength));
      } else {
        outUniforms.uMode.value = 0;
      }

      renderer.setRenderTarget(null);
      renderer.render(output, flat);
    },
    dispose() {
      skyTarget.dispose();
      sceneTarget.dispose();
      starMask.dispose();
      outputQuad.geometry.dispose();
      (outputQuad.material as THREE.Material).dispose();
      background.geometry.dispose();
      (background.material as THREE.Material).dispose();
      clouds.mesh.geometry.dispose();
      (clouds.mesh.material as THREE.Material).dispose();
    },
  };
}
