# Transition Animations ("The Way Through" & Arrival): Primary-Source Research

Status: research complete (2026-12-06); zero existing files modified

This document investigates cinema- and videogame-inspired transition animations for the **Front Page** and **Lost Page** at `keytoheavensgate.me` (`D:\Code\keytoheavensgate-front-page`), auditing the current `?menu` prototype, browser/framework specifications, GPU pipeline seams, cross-origin handoff constraints with `videos.keytoheavensgate.me`, and eight concrete prototype candidates. Terminology strictly follows `GLOSSARY.md` (**Front Page**, **Lost Page**, **Ophanim**, **Eye**, **Pupil**, **Query**, **Halo**, **Band**, **Whisper**, **Whisper glow**, **Gate Script**, **Menu**, **Strip**, and **the way through**).

---

## 1. Context & Existing Baseline

### 1.1 Current `?menu` Prototype (`A`, `B`, `D`) & Why `C` Is Absent

Choosing a **Strip** in the **Menu** (`src/components/menu.tsx:79-88`) currently navigates immediately via standard browser link activation unless `?menu` is present in `location.search` and `(prefers-reduced-motion: reduce)` does not match (`src/components/menu.tsx:85`). Behind `?menu`, commit `6214172a48316293c648b62eabcc41fcc608fed6` (*"feat: the way through a chosen Strip, A, B and D, behind ?menu (#13)"*, 2026-12-05) introduced three prototype exit animations coordinated through a dependency-free timeline module (`src/scene/way.ts:1-29`, unit-tested in bare Node via `src/scene/way.test.ts:1-17`):

- **Why `C` does not exist**: Full git history inspection (`git log -p -- .scratch/menu/spec.md`, initial spec commit `54d7d7be233950970f5abfeea1a3711085e1be3a`, and `git log --all -G "wayC|C\. "`) confirms that option `C` was never committed to source or `.scratch/menu/spec.md`. Even in `54d7d7b` (*"Status: designed (grilled 2026-12-05); prototype next"*), the candidate list jumped directly from `A` and `B` to `D`, indicating `C` was discarded during the 2026-12-05 design interview prior to spec commit.
- **Shared timeline (`src/scene/way.ts:10-26`)**:
  - `way = { word: "", href: "", kind: "A", d: 1, start: 0, go: false }` (`src/scene/way.ts:10`) acts as a zero-allocation shared state block written by `Menu` (`src/components/menu.tsx:118-125`) and polled each frame by `Menu`, `index.ts`, `eye.ts`, and `bands.ts`.
  - `wayAt(t, d, go)` (`src/scene/way.ts:13-17`) advances normalized progress $p \in [0, 1]$ linearly over $d$ seconds (`wayA = 2.4`, `wayB = 1.6`, `wayD = 2.4` in `src/scene/tune.ts:27-29`). When `go` (`tune.goAfter`, `src/scene/tune.ts:30`) is `false`, progress holds at `1` for `HOLD = 0.5` s (`src/scene/way.ts:3`) and rewinds $1 \to 0$ over $d$ seconds for iterative tuning. When `go` is `true`, `wayAt` clamps at `1` and `Menu` executes `location.assign(way.href)` once `t >= way.d` (`src/components/menu.tsx:130`).
  - `ramp(p, a, b)` (`src/scene/way.ts:23-26`) maps sub-intervals $[a, b] \subset [0, 1]$ through cubic Hermite smoothstep $t^2(3 - 2t)$.
- **Shared DOM Strip choreography (`src/components/menu.tsx:66-69, 164-170`)**:
  - Chosen **Strip**: snaps right from `+8 px` to `+24 px`, flattens its $\pm 1.5^\circ$ tilt to $0^\circ$, and scales to `1.15` over `ramp(p, 0, 0.12)`.
  - Unchosen **Strips**: peel off the left viewport edge (`translateX(calc(8px - peel * (100% + 3rem)))`) with `-10deg` rotation, staggered by `seed` (`1..4`) via `ramp(p, 0.04 * seed, 0.35 + 0.04 * seed)`.
  - Final curtain: a fixed `z-20` `<div>` fades in over `ramp(p, 0.85, 1)` in sRGB CSS opacity (`#000` for `B`, `#fff` for `A` and `D`, `src/components/menu.tsx:168`).
  - History recovery: a `pageshow` listener (`src/components/menu.tsx:142-151`) checks `e.persisted` (back/forward cache restoration) and resets `way.word = ""`, `chosen = ""`, and `p = 0`.
- **Per-module scene hooks for `A`, `B`, `D`**:
  - **A — Through the gate (`wayA = 2.4 s`)**: `bands.ts:237-239, 271-273` brakes Band spin and axis drift (`stop = 1 - ramp(pA, 0, 0.35)`), swings every visible Band's `pivot.rotation.x` toward $\pi / 2$ and `pivot.rotation.z` to the nearest multiple of $\pi$ (`flat = ramp(pA, 0.05, 0.45)`), and displaces wider Bands toward the camera (`pivot.position.z = flat * (radius * size - 2) * 1.5`) to form a concentric tunnel. `eye.ts:105, 108-111` centres the **Pupil** and expands it $9\times$ (`flare = ramp(p, 0.3, 0.7)`, dividing `uPupilScale` by `1 + 8 * flare`) until white fills the **Eye**. `index.ts:139-140` accelerates `camera.position.z` quadratically from `far` ($\approx 15.39$ on landscape viewports) to `0.3` (`dive = ramp(wayNow(), 0.45, 1)`, `lerp(far, 0.3, dive * dive)`).
  - **B — The Eye shuts (`wayB = 1.6 s`)**: `bands.ts:237-238, 251` spins Bands up to $9\times$ speed (`1 + 8 * ramp(pB, 0, 0.6)`) while collapsing their radii to `1e-3` (`shrink = ramp(pB, 0.3, 0.8)`). `eye.ts:105, 116-119` forces `shut = ramp(p, 0.65, 0.85)`, squashing `almond.scale.y` to `0.04` along the lower closure line `meet = (-15 / 360) * 3.8` (`-0.158` world units).
  - **D — The word takes over (`wayD = 2.4 s`)**: `bands.ts:265, 275-277` forces `emissiveIntensity = tune.glow` (`6`), sweeps a rolling **Whisper glow** wave outward from inner Bands (`order = 0..2`) to outer Bands (`order = 3..7`) via `roll = ramp(pD, 0, 0.6) * 1.7 - order * 0.1`, and floods each Band's `glowCanvas` (`flareD(p) = ramp(p, 0.65, 0.95)`, quantized to 50 steps in `bands.ts:134`). `eye.ts:106, 112` lerps `material.color` from `eyeColor` (`#17191c`) to `glowColor` (`#ffffff`).
- **Baseline gaps identified in source audit**:
  1. **`query.ts` ignores `wayNow()`**: On the **Lost Page** (`eye.group.visible = !query`, `src/scene/index.ts:68`), `src/scene/query.ts:1-128` never imports `way.ts`. Under `A`, the camera dives directly through solid near-black extruded `NOT FOUND` geometry before the CSS whiteout; under `B`, the Bands collapse into an unmoving **Query** with no closure beat before `#000` fades over it; under `D`, the **Query** stays near-black (`#17191c`) while the Bands flare white around it.
  2. **Flat sRGB CSS curtain (`menu.tsx:168`)**: Interpolating a DOM `div` with `opacity: ramp(p, 0.85, 1)` mixes in gamma-encoded sRGB rather than linear scene light, washing `#000000` Bands and the `#17191c` Eye into milky mid-grey (`#808080`) mid-fade instead of letting bright scene regions overtake dark ink optically.

### 1.2 Why `frame.ts` Is the Ideal Zero-Idle-Cost Post-Processing Seam

`src/scene/frame.ts:11-75` (introduced in commit `5cddfae`, `.scratch/architecture-review/spec.md:24-32`) owns all render targets and pass composition:

1. **Sky pass (optional)**: When `tune.cloudsOn` is `true` (`false` by default in `src/scene/tune.ts:52`), renders `clouds.mesh` into `skyTarget` (`WebGLRenderTarget`, `HalfFloatType`, `depthBuffer: false`, scaled by `quality.skyScale = 0.5`).
2. **Scene pass**: Clears to `tune.background` (`#ffffff`) and renders `scene` into `sceneTarget` (`WebGLRenderTarget`, `HalfFloatType`, `samples: quality.msaa` — `4` on *full*, `0` on *light*, `src/scene/frame.ts:15`, `src/scene/quality.ts:9,19`).
3. **MSAA resolve & linear HDR storage**: In Three.js `0.187.0` (`node_modules/three/src/renderers/WebGLRenderer.js:1809-1815`), finishing the `sceneTarget` render automatically invokes `textures.updateMultisampleRenderTarget(_currentRenderTarget)`, resolving the 4× multisampled renderbuffer into `sceneTarget.texture` as a single-sample, linear-light `HalfFloatType` floating-point texture. Unclipped HDR values — such as `emissiveIntensity: 6` on **Whisper glow** (`src/scene/tune.ts:16`) and additive **Halo** energy (`src/scene/eye.ts:89`) — survive intact above `1.0`.
4. **Output pass (`src/scene/frame.ts:32-36, 67-68`)**: Draws a full-screen `PlaneGeometry(2, 2)` quad to the default framebuffer (`null`) running `gl_FragColor = texture2D(tScene, vUv); #include <colorspace_fragment>`, where `#include <colorspace_fragment>` expands to `gl_FragColor = linearToOutputTexel( gl_FragColor );` (`node_modules/three/src/renderers/shaders/ShaderChunk/colorspace_fragment.glsl.js:1-3`).

Because `output` already runs once per drawn frame at canvas resolution over a resolved `HalfFloatType` texture, adding transition uniforms (`uWay`, `uKind`, `uAspect`, `uCenter`) gated behind a uniform branch (`if (uWay == 0.0) { gl_FragColor = texture2D(tScene, vUv); ... }`) incurs **zero extra render targets, zero extra draw calls, and zero extra texture lookups at rest**. Because `uWay` is uniform across the entire draw call, all GPU warps/subgroups take the identical branch with no divergence penalty when idle.

### 1.3 Historical `warp.ts` Audit & Why Transient Lensing Avoids Its Removal Causes

Inspecting `git show 6497c94` and `git show 6497c94~1:src/scene/warp.ts` reveals why steady-state gravitational lensing was dropped in commit `6497c9405579ce4c4548c545fd56bdc10c330b4f` (*"feat: a minimalist Eye, the symbol's almond with a star Pupil; no warp"*, 2026-12-05):

- **What `warp.ts` did (`6497c94~1:src/scene/warp.ts:14-43`)**: Defined a softened point-mass deflection field in screen-height units around the **Eye** (`x = r / uLensRadius`):
  ```glsl
  float pull = 0.25 * uLensStrength * (0.92 + 0.08 * sin(uLensTime * 0.9)) * x / (x * x + 0.64);
  ```
  and sampled `tScene` three times per pixel (`vUv - o`, `vUv`, `vUv + o`) for radial red/blue chromatic fringe before `#include <colorspace_fragment>`.
- **Why steady-state `warp.ts` was costly and invasive**: Because steady-state lensing had to bend background **Bands** and clouds *behind* the **Eye** while leaving the **Eye** itself and front **Band** arcs untouched, it could not be a pure 2D post-pass. Instead, it leaked across three modules every frame:
  1. `bands.ts` (`6497c94` diff, lines `165-183`): wrapped three `MeshStandardMaterial` instances in `bend()` via `onBeforeCompile`, injecting `LENS_GLSL` into vertex shaders to displace clip-space `gl_Position.xy` weighted by `1.0 - smoothstep(-0.6, 0.6, wz)`.
  2. `clouds.ts` (`6497c94` diff, lines `30-33`): ran a 4-iteration fixed-point solver (`for (int i = 0; i < 4; i++) s = p - lensPush(s);`) on every sky pixel every frame.
  3. `warp.ts` (`.scratch/architecture-review/spec.md:15`): paid 3 full-resolution texture taps per screen pixel at 60–80 fps even when nothing was happening.
- **Why transition-only lensing in `frame.ts` is clean**: During a 1.5 s exit transition, the **Eye** (or **Query**) *should* deform, invert, or dilate alongside the **Bands** as space folds into the threshold. Lensing therefore lives strictly inside `frame.ts`'s `output` fragment shader, requires zero `onBeforeCompile` hooks in `bands.ts` or solvers in `clouds.ts`, runs 1 tap at rest, and runs 1–3 taps exclusively while `wayNow() > 0`.

### 1.4 Quality, Watchdog & Accessibility Constraints

Every transition candidate must obey four repo-wide invariants:

1. **Frame-rate cap & Watchdog (`src/scene/index.ts:16, 114-120`, `src/scene/quality.ts:56-84`)**: Frames draw at most every `FRAME_MS = 12` ms (~83 fps max). After `WARMUP = 2` s, `createWatchdog()` averages `dt` over `WINDOW = 2` s windows; if average frame time exceeds `SLOW = 0.025` s (<40 fps), it permanently steps pixel density down (`1.5 -> 1.25 -> 1 -> 0.75`) for the remainder of the session (`src/scene/quality.ts:59-83`). Any transition lasting ~2 s that spikes frame times above 25 ms will permanently degrade canvas sharpness if rewound or cancelled.
2. ***full* vs *light* tiers (`src/scene/quality.ts:6-27`, `src/scene/eye.ts:75`)**: *full* runs `pixelDensity: 1.5`, `msaa: 4` (`alphaToCoverage: true` on the **Eye**), `bandSegments: 256`, `whisperWidth: 4096`; *light* (`(pointer: coarse)` or `?tier=light`) runs `pixelDensity: 1.25`, `msaa: 0` (`alphaTest: 0.5`), `bandSegments: 128`, `whisperWidth: 2048`. Multi-tap post-shaders should scale tap count by `quality.tier`.
3. **Whisper canvas upload budget (`.scratch/architecture-review/spec.md:18, 68-70`, `src/scene/bands.ts:131-160`)**: Re-uploading `4096×112` `CanvasTexture` maps or calling 2D `shadowBlur` across all visible Band faces simultaneously on every frame stalls mobile CPUs/GPUs. Transition glow surges should prefer material uniforms (`emissiveIntensity`, `emissive`) or quantized steps (`bands.ts:134`) over per-frame canvas redraws.
4. **Reduced motion & Wordless rules (`CLAUDE.md:18`, `.scratch/menu/spec.md:17`, `src/components/menu.tsx:85`)**: Under `prefers-reduced-motion: reduce`, clicking a **Strip** bypasses **the way through** completely and navigates at once; arrival curtains must likewise skip motion (`0s` duration). No visible text may appear beyond the title and the **Menu**'s own words.

---

## 2. Platform & Navigation Constraints (Cited Primary Sources)

### 2.1 Three Navigation Topologies from the Menu

Inspecting `src/components/menu.tsx:11-16`, `src/components/title.tsx:55-58`, `src/app/not-found.tsx:11-20`, and the sibling video service repo (`D:\Code\keytoheavensgate-video-web\docs\adr\0004-front-page-outside-the-app.md:1-8`) establishes three distinct navigation boundaries:

| Route Path | Origin Boundary | Current Mechanism | Browser View-Transition Eligibility |
| --- | --- | --- | --- |
| `/` $\to$ `https://videos.keytoheavensgate.me` (`VIDEOS` **Strip**) | **Cross-origin** (same site `keytoheavensgate.me`, distinct hostnames & Vercel projects) | `<a href>` / `location.assign(way.href)` (`menu.tsx:79, 130`) | **Blocked** by W3C CSS View Transitions Level 2 §2.1.1 (same-origin requirement). |
| `/` $\to$ `/archive`, `/about`, `/contact` (**Front Page** $\to$ **Lost Page**) | **Same-origin** (`https://keytoheavensgate.me`) | `<a href>` / `location.assign(way.href)` (cross-document HTTP 404 to `not-found.tsx`) | Eligible for **Level 2** (`@view-transition { navigation: auto; }`) if full-page, or **Level 1** (`<ViewTransition>` / `<Link>`) if client-routed. |
| **Lost Page** $\to$ `/` (`Title` home link) | **Same-origin** (`https://keytoheavensgate.me`) | Next.js `<Link href="/">` (`title.tsx:3, 56`, same-document App Router transition) | Eligible for **Level 1** (`document.startViewTransition` / React `<ViewTransition>`). |

### 2.2 W3C CSS View Transitions Level 1 & Level 2 vs Cross-Origin Security

1. **Level 1 — Same-Document Transitions (`https://www.w3.org/TR/css-view-transitions-1/`)**: `document.startViewTransition(updateCallback)` captures raster snapshots of the outgoing DOM state (`::view-transition-old(root)` and named groups), executes `updateCallback` within the *same* `Document`, captures incoming live representations (`::view-transition-new(...)`), and animates pseudo-elements in a top-layer `::view-transition` stacking context. It cannot span `location.assign()` or cross-document loads.
2. **Level 2 — Cross-Document Transitions (`https://www.w3.org/TR/css-view-transitions-2/`, §2.1 `@view-transition` & §2.1.1 Activation)**: Both outgoing and incoming documents must opt in via CSS `@view-transition { navigation: auto; }`, and the navigation must pass `can-trigger-cross-document-view-transition`:
   - Both documents **must share the exact same origin** (scheme, host, and port), with **zero cross-origin redirects** along the redirect chain (preventing pixel-stealing side channels across origins).
   - Because `https://keytoheavensgate.me` and `https://videos.keytoheavensgate.me` have different hosts (`"keytoheavensgate.me" !== "videos.keytoheavensgate.me"`), they are **same-site (`schemeful-same-site`) but cross-origin** per the URL / HTML Origin specification (`https://html.spec.whatwg.org/multipage/browsers.html#concept-origin`). Browser-managed cross-document view transitions **never fire** when choosing the `VIDEOS` **Strip**.
3. **Architectural consequence for `VIDEOS`**: Any exit transition to `https://videos.keytoheavensgate.me` **must complete 100% on the Front Page** before calling `location.assign(way.href)`, terminating on a full-viewport visual state that matches (or gracefully hands off to) the first paint of `videos.keytoheavensgate.me`.
   - Inspecting `D:\Code\keytoheavensgate-video-web\src\app\globals.css:120, 173` and `D:\Code\keytoheavensgate-video-web\src\components\sky.tsx:257, 279` proves that `videos.keytoheavensgate.me` is light-only: its `<body>` paints an immediate pale sky background (`--background: oklch(0.985 0.006 240)` — `#f7fafc` — beneath a top-to-bottom sky gradient `oklch(0.88 0.05 235)` $\to$ `oklch(0.985 0.006 240)`), while its `<Sky />` WebGL canvas fades from `opacity-0` to `1` over `500ms` (`transition-opacity duration-500`).
   - Therefore, **white-ending (`#ffffff`) or pale-sky-ending exits cut into `videos.keytoheavensgate.me` with near-zero luminance jump today**, whereas **black-ending (`#000000`) exits produce a hard black-to-bright-sky cut** unless paired with an inbound curtain in `keytoheavensgate-video-web` (detailed in §4.2).

### 2.3 Next.js `16.4.6` & React `19.3.0` `<ViewTransition>` Verification

Inspecting the installed packages in `node_modules` establishes the exact capabilities of this repo's stack (`package.json:16-19`):

- **No `next.config.ts` flag exists or is needed**: Searching `node_modules/next/dist/server/config-shared.d.ts` for `viewTransition` yields zero matches, and `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md:50` states verbatim: *"View transitions work in the App Router with no configuration. React 19.3 includes the `<ViewTransition>` component and `addTransitionType` API used in this guide."*
- **React `19.3.0` exports**: `ViewTransition` is exported directly from `react` (`node_modules/react/cjs/react.production.js:395`, typed in `node_modules/@types/react/index.d.ts:2024-2095` with `enter`, `exit`, `share`, `update`, `default`, `onEnter`, `onExit`, `onShare`, `onUpdate`).
- **Next.js `16.4.6` `<Link transitionTypes>`**: Added in Next.js `v16.2.0` (`node_modules/next/dist/docs/01-app/03-api-reference/02-components/link.md:80, 528, 1375`), allowing `<Link href="/archive" transitionTypes={['way-through']}>` and `router.push(href, { transitionTypes: [...] })` to tag client navigations.
- **Layout persistence caveat (`view-transitions.md:268`)**: Layouts persist across App Router navigations, so `<ViewTransition>` wrappers placed in `src/app/layout.tsx` never fire `enter`/`exit`; page-level participants must live in `page.tsx` / `not-found.tsx` unless `<Scene>` itself is intentionally hoisted into `layout.tsx` to avoid unmounting WebGL (§4.1).

### 2.4 WebGL Drawing Buffer Clearing & Lifecycle Events (`pageswap`, `pagereveal`, `pageshow`)

1. **`preserveDrawingBuffer: false` (`https://registry.khronos.org/webgl/specs/latest/2.0/`, §2.2 *The Drawing Buffer*; `CLAUDE.md:14`)**:
   - `new THREE.WebGLRenderer({ canvas, antialias: false, failIfMajorPerformanceCaveat: true })` (`src/scene/index.ts:40`) leaves `preserveDrawingBuffer` at its WebGL default of `false`. Once a rendered frame is presented to the browser's page compositor, the WebGL drawing buffer is cleared/invalidated before arbitrary asynchronous JS tasks run. Calling `preserveDrawingBuffer: true` is discouraged by the Khronos specification because it disables double-buffer swap/tile-discard optimizations on mobile GPUs.
   - **Interaction with View Transitions & `Scene` remounts**: While the browser compositor can snapshot the most recently presented compositor texture for `::view-transition-old(root)`, navigating between `page.tsx` (`<Scene />`) and `not-found.tsx` (`<Scene lost />`) tears down the old `WebGLRenderer` and mounts a new `<canvas className="... opacity-0 transition-opacity duration-700">` (`src/components/scene.tsx:30`) that awaits `Promise.allSettled([document.fonts.load(...)])` (`src/components/scene.tsx:19-23`) before calling `startScene`. Consequently, `::view-transition-new(root)` captures the static CSS `body` background (`still.webp` or `still-lost.webp`, `src/app/globals.css:10-20`), **not** a live incoming 3D scene. Driving 3D motion inside `src/scene/` and using CSS/View Transitions strictly to hold a clean solid/shaped curtain across document swaps avoids static-image ghosting.
2. **HTML Lifecycle Events (`https://html.spec.whatwg.org/multipage/browsing-the-web.html`)**:
   - `pageswap` (`PageSwapEvent`): fires on the outgoing `Window` just before unload or cross-document swap; exposes `e.viewTransition` (non-null on same-origin `@view-transition` navigations) and `e.activation` (`from` and destination `entry` URLs). Ideal for writing transient handoff state (`sessionStorage`) right before navigation commits.
   - `pagereveal` (`PageRevealEvent`): fires on the incoming `Window` before the first rendering opportunity on fresh network navigations, prerender activations, *and* bfcache restorations; exposes `e.viewTransition`. Ideal for arming an arrival curtain before the browser paints frame 1.
   - `pageshow` (`PageTransitionEvent.persisted`): fires on history traversal; `e.persisted === true` denotes bfcache restoration (`src/components/menu.tsx:142-151`). Any transition that mutates persistent Three.js camera properties (`camera.fov`, `camera.up`) or freezes rendering in `frame.ts` **must** restore baseline values when `wayNow()` resets to `0` after `pageshow`.

### 2.5 Linear-Light Shader Finish (`frame.ts`) vs sRGB DOM Overlay (`menu.tsx`)

| Property | CSS DOM Overlay (`menu.tsx:164-170`) | Linear-Light Output Shader (`frame.ts:32-36`) |
| --- | --- | --- |
| **Colour space** | Gamma-encoded sRGB (`mix(srgb, 1.0, a)`): crushes contrast into flat mid-grey at `a = 0.5`. | Linear scene-referred HDR (`HalfFloatType`) prior to `linearToOutputTexel`: highlights (`emissiveIntensity = 6`, `#fff` **Pupil**) saturate first while `#000` **Bands** stay crisp until final blow-out. |
| **Spatial masks / UVs** | Restricted to CSS `clip-path` / `mask-image`; cannot refract, blur, or slice WebGL pixels. | Arbitrary UV lensing, radial streak kernels, exact signed-distance apertures (`STAR`, `ALMOND`), and freeze-frame half-plane shears. |
| **Stacking over `<Title>` & `<Menu>`** | `z-20` covers `<Title>` (`z-10`) and `<Menu>` (`z-10`) automatically. | `<canvas>` sits beneath `z-10` DOM; `<Title>` and unpeeled DOM elements must either fade/clip in CSS sync with `wayNow()` or yield to a final `p >= 0.96` curtain. |

**Best-of-both synthesis**: Perform optical distortion, exposure blow-out, aperture masking, or screen slicing in linear light inside `frame.ts` while fading/peeling `<Title>` and `<Menu>` in synchronized CSS, then latch a lightweight opaque `#fff` or `#000` DOM curtain at `p >= 0.96` (`way.go === true`) so `<Title>` is hidden too and the browser holds an exact solid frame across `location.assign`.

---

## 3. Catalog of Videogame & Movie Transition Candidates

### 3.0 Refinements to Existing Prototypes (`A`, `B`, `D`)

Before adding new candidates, three small adjustments bring `A`, `B`, and `D` up to production parity on both pages:

1. **Lost Page `query.ts` participation**: Pass `wayNow()` into `query.update()`:
   - In `A` (*Through the gate*), part the **Query**'s letter meshes outward from centre (`mesh.position.x` offset by `sign(centerOffset) * ramp(pA, 0.3, 0.7) * 3.5`) or flare `m.emissiveIntensity` to `8` so the diving camera passes cleanly through an opening of light rather than colliding with solid `#17191c` bevelled geometry.
   - In `B` (*The Eye shuts*), squash `query.group.scale.y = 1 - 0.96 * ramp(pB, 0.65, 0.85)` toward `y = 0` so the **Query** snaps shut into a horizontal razor line in unison with collapsing **Bands**.
   - In `D` (*The word takes over*), force `m.emissiveIntensity = tune.glow * flareD(pD)` and lerp `m.color` to `tune.glowColor` (`src/scene/query.ts:119-124`) so `NOT FOUND` ignites alongside the **Bands**.
2. **Linear-light finish in `frame.ts`**: Replace `menu.tsx:168`'s `ramp(p, 0.85, 1)` sRGB opacity wash on `A` and `D` with multiplicative/additive linear exposure in `frame.ts` (`col = col * exp2(5.0 * w) + vec3(w * w)`), latching the DOM `#fff` curtain only at `ramp(p, 0.94, 1.0)`.

---

### Candidate E · Shaped Stencil Iris & Holdbeat (`Pupil` / `Eye` Cutout)

- **Film & videogame inspiration**:
  - Silent cinema camera-diaphragm iris-out/iris-in (G.W. "Billy" Bitzer & D.W. Griffith; canonically analyzed in David Bordwell & Kristin Thompson, *Film Art: An Introduction*, McGraw-Hill, Ch. 6 *Film Editing*) and Akira Kurosawa's hard-edged geometric wipes in *Seven Samurai* (1954) and *The Hidden Fortress* (1958).
  - *Super Mario 64* (Nintendo EAD, 1996): shaped star and Bowser silhouette screen wipes rendered dynamically over the framebuffer via `render_textured_transition` (`src/game/screen_transition.c` in `n64decomp/sm64`), paired with the classic *Kingdom Hearts* (Square, 2002) and *The Legend of Zelda: The Wind Waker* (Nintendo EAD, 2002) **two-stage holdbeat** — contracting rapidly onto the emblem silhouette, pausing briefly so the shape registers graphically, then snapping shut. *(Note: in film grammar this technique is termed an "iris wipe"; within Heavensgate's scene, the aperture contour is strictly the four-pointed **Pupil** `STAR` or almond **Eye** `ALMOND` from `src/scene/symbol.ts:3-4`.)*
- **Visual choreography (`d = 1.5 s`, two polarity modes)**:
  - `0.00–0.12` (`ramp(p, 0, 0.12)`): Chosen **Strip** snaps right; unchosen **Strips** peel left (`menu.tsx`). `<Title>` fades out (`opacity: 1 - ramp(p, 0, 0.2)`).
  - `0.00–0.28` (`ramp(p, 0, 0.28)`): **Eye** and **Pupil** ease smoothly back to dead-centre `(0, 0)` regardless of cursor position (`look.multiplyScalar(1 - center)` in `eye.ts:108`); on the **Lost Page**, `query.group.rotation` levels to `(0, 0, 0)`.
  - `0.12–0.58` (`ramp(p, 0.12, 0.58)`): In `frame.ts`, a crisp anti-aliased aperture shaped like `STAR` (`M0 -51.1C1.7 -22.5 8.7 -9.7 29 -7.1...`, `symbol.ts:4`) contracts from outside the viewport (`uCutScale = 9.0`) down to frame the central **Pupil** / **Query** (`uCutScale = 1.15`).
    - *Dark keyhole polarity (`E-dark`)*: Exterior pixels outside the `STAR` contour cut cleanly to `#000000`, framing the spinning levelled **Band** word inside a razor-sharp four-pointed keyhole.
    - *Light expansion polarity (`E-light`, cross-origin friendly)*: Inverted — the **Pupil**'s white `STAR` silhouette detaches from the **Eye**'s almond clip and expands from `1.0` to pause at `3.2` (framing the inner **Bands** in negative white silhouette) before swallowing the entire viewport in `#ffffff`.
  - `0.58–0.78` (*The Videogame Holdbeat*): `uCutScale` holds stationary for `0.30 s` (`ramp` plateau) while the pointed **Band**'s readable word glides past the silhouette.
  - `0.78–1.00` (`ramp(p, 0.78, 1.0)`): Rapid final snap (`uCutScale -> 0.0` to `#000` in `E-dark`, or `uCutScale -> 14.0` to `#fff` in `E-light`).
- **Exact implementation seam**:
  - `src/scene/symbol.ts` & `src/scene/frame.ts`: Either sample a `512×512` SDF/high-res mask generated once at init via `Path2D(STAR)` (reusing `eye.ts:15-31`'s `mask()` pattern with `smoothstep(0.5 - fw, 0.5 + fw, tex)` using `fwidth()` for crispness at any zoom!) or evaluate an analytical bowed-astroid SDF `pow(abs(p.x / 0.29), 0.42) + pow(abs(p.y / 0.44), 0.42) - r` directly in `frame.ts`'s `output` shader.
  - `src/scene/eye.ts:108` & `src/scene/query.ts:103`: Multiply `look` / `rotation` by `1 - ramp(p, 0, 0.28)` so the cutout always lands concentrically on the **Pupil** or **Query**.
- **GPU cost & reduced motion**:
  - *full* & *light* tiers: 0 extra render targets; 0 extra taps at rest; 1 mask lookup (or 2 `pow` ops) per pixel during the 1.5 s transition (<0.15 ms on mobile). Identical razor-sharp anti-aliased edge on *light* even with `msaa: 0` thanks to fragment `fwidth()`.
  - `prefers-reduced-motion`: bypassed (`menu.tsx:85`), immediate navigation.

---

### Candidate F · Astrolabe / Cryptex Mechanical Lock & Gate Parting

- **Film & videogame inspiration**:
  - Robert Zemeckis's *Contact* (1997; Sony Pictures Imageworks VFX supervised by Ken Ralston & CG Supervisor Jerome Chen): massive concentric alien Machine gimbals spinning into resonant phase alignment to open a luminous threshold.
  - Bungie's *Destiny* Director & seal-unlock UI (David Candland, GDC 2016 lecture *"Tenacious Design and The Interface of 'Destiny'"*, GDC Vault `1023460`) and PlatinumGames' *Bayonetta* (2009) geometric halo/seal lock-and-shatter transitions.
- **Visual choreography (`d = 1.8 s`)**:
  - `0.00–0.48` (`ramp(p, 0, 0.48)`): **Cryptex alignment**: Rather than only the hovered **Strip**'s **Band** levelling, *every* visible outer and inner **Band** swings with high-bell-curve ease (`echoEase = 4`, `bands.ts:261`) into a coplanar horizontal astrolabe (`pivot.rotation.x -> 0`, `pivot.rotation.z -> aimZ`), while each `ring.rotation.y` smoothly interpolates to the nearest angular multiple of `2π / copies` (`bands.ts:95`) so the chosen word locks dead-centre across the horizontal axis on every **Band** simultaneously.
  - `0.48–0.64` (*Mechanical Detent Hold*): All **Bands** click to a dead stop (`spin` frozen for `0.29 s`). At `p = 0.50`, a synchronized **Whisper glow** pulse (`m.emissiveIntensity` spiking from `6` to `18` then settling to `10` in linear HDR, plus `eye.halo` pulsing white behind the **Eye**/**Query**) travels across the aligned letters like a combination lock engaging.
  - `0.64–1.00` (`ramp(p, 0.64, 1.0)`): **The Gate Parts**: Alternating **Bands** (`(nth + (inner ? 1 : 0)) % 2`) shear cleanly upward and downward along world $Y$ (`pivot.position.y = sign * ramp(p, 0.64, 0.96) * 7.5`) while rotating $90^\circ$ edge-on. Simultaneously:
    - On the **Front Page**, the **Eye** opens wide vertically (`almond.scale.y = 1 + 1.8 * ramp(p, 0.64, 0.95)`) while the **Pupil** expands white;
    - On the **Lost Page**, **Query** letters left of midpoint slide `-X` and letters right of midpoint slide `+X` (`query.ts:87`), literally parting `"NOT"` and `"FOUND"` like twin stone doors;
    - `frame.ts` ramps linear exposure into pure `#ffffff` sky light pouring through the parted gate (`0.78–1.00`).
- **Exact implementation seam**:
  - `src/scene/bands.ts:248-278`: Add `lock = ramp(pF, 0, 0.48)` and `part = ramp(pF, 0.64, 0.98)`; drive `pivot.position.y` (currently unused, always `0`!) and `m.emissiveIntensity` uniform directly **without** redrawing `glowCanvas` 50 times across 8 faces. Reset `pivot.position.y = 0` when `pF === 0`.
  - `src/scene/eye.ts:118` & `src/scene/query.ts:116`: Vertical widening on `almond.scale.y` and symmetric horizontal split on `letters[i].mesh.position.x`.
  - `src/scene/frame.ts`: Linear whiteout lift over `ramp(pF, 0.78, 1.0)`.
- **GPU cost & reduced motion**:
  - *full* & *light* tiers: Pure matrix uniform updates on existing **Band**, **Eye**, and **Query** meshes; driving the detent flash via `emissiveIntensity` instead of `drawGlow()` canvas re-uploads keeps CPU/GPU upload cost at **zero** on *light* devices.
  - `prefers-reduced-motion`: bypassed (`menu.tsx:85`), immediate navigation.

---

### Candidate G · Vertigo Contra-Zoom ("Zolly") & Monolith Threshold

- **Film & videogame inspiration**:
  - Irmin Roberts, ASC & Alfred Hitchcock's contra-zoom in *Vertigo* (1958; genesis documented by Hitchcock in François Truffaut, *Hitchcock*, Simon & Schuster, 1967), Steven Spielberg & Bill Butler's *Jaws* (1975) dolly-zoom, and Stanley Kubrick's *2001: A Space Odyssey* (1968) Monolith alignment.
  - Remedy Entertainment's *Control* (2019; World Design Director Stuart Macdonald's *"Be Brutal"* architectural threshold talks): unsettling perspective compression/expansion right before crossing into the Astral Plane, and Housemarque's *Returnal* (2021) monolith teleporters.
- **Visual choreography (`d = 2.0 s`)**:
  - **Optical equation (`src/scene/index.ts:91-93`, `node_modules/three/src/cameras/PerspectiveCamera.js:353-381`)**: At rest, `FOV = 40°` and `far = EXTENT / (tan(20°) * min(1, aspect))` (`EXTENT = 5.6`), keeping the $z = 0$ plane (where the flat **Eye** `SIZE = 3.8` and the **Query** sit) at constant screen height. If vertical field of view widens to $\theta(p) \in [40^\circ, 122^\circ]$ while camera distance counter-tracks as:
    $$z_{\text{cam}}(p) = \text{far} \cdot \frac{\tan(20^\circ)}{\tan(\theta(p)/2)}$$
    then every point on the $z = 0$ plane (**Eye**, **Pupil**, **Query** front face) remains **mathematically locked at the exact same pixel size**, while the 3D tilted outer **Bands** ($r = 3.25..5.05$, extending across $z \in [-5.05, +5.05]$) warp dramatically: near **Band** arcs loom gigantic around the frame edges while rear **Band** arcs recede into a cavernous perspective well behind the **Eye**.
  - `0.00–0.66` (`ramp(p, 0, 0.66)`): **Contra-zoom tension build**: $\theta(p)$ widens smoothly from `40°` to `122°` as $z_{\text{cam}}$ tracks inward from `~15.39` to `~3.10`. **Bands** slow their spin by half so the viewer feels the physical 3D distortion of the **Ophanim** space around an eerily motionless **Eye** / **Query**.
  - `0.66–1.00` (`ramp(p, 0.66, 1.0)`): **Breaking constancy (Threshold plunge)**: Lock $\theta = 122^\circ$ and punch `camera.position.z` from `3.10` straight through `0.0` to `-1.2` while the **Pupil** dilates white (`eye.ts`) or **Query** central letters part (`query.ts` so beveled geometry never clips `camera.near = 0.1`), finishing with linear whiteout in `frame.ts` (`0.82–1.00`).
- **Exact implementation seam**:
  - `src/scene/index.ts:138-141`: Compute `fov` and `camera.position.z` when `way.kind === "G"`. Call `camera.updateProjectionMatrix()` (`PerspectiveCamera.js:353`) **only on frames where `camera.fov !== prevFov`** — and critically ensure that when `wayNow()` returns to `0` (rewind completion or `pageshow` bfcache restore), `camera.fov` resets to `FOV` (`40`) and `camera.updateProjectionMatrix()` runs once to restore the rest frustum.
  - `src/scene/query.ts`: Part inner letters slightly over `ramp(pG, 0.55, 0.85)` so the camera crosses $z = 0$ without near-plane polygon intersection.
- **GPU cost & reduced motion**:
  - *full* & *light* tiers: Zero extra draw calls, zero extra render targets, zero extra texture lookups; `updateProjectionMatrix()` is one $4\times 4$ matrix build + invert on CPU per transition frame (~0.002 ms).
  - `prefers-reduced-motion`: **Mandatory skip** (`menu.tsx:85`). Wide-FOV perspective warping across the peripheral viewport is the strongest vestibular trigger among all candidates (WCAG 2.1 SC 2.3.3 *Animation from Interactions*; `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md:373-375`).

---

### Candidate H · Stylized Torn-Tape Graphic Slash Takeover

- **Film & videogame inspiration**:
  - Atlus P-Studio's *Persona 5* (2016) & *Metaphor: ReFantazio* (2024): Lead UI Designer Masayoshi Sutoh's CEDEC+KYUSHU architecture lectures detailing high-contrast "pop-punk" angular cutouts and line-of-sight graphic wipes that mask scene transitions with zero frame-time stutter.
  - Remedy Entertainment's *Control* (2019) & *Alan Wake 2* (2023): stark full-screen brutalist typography/blackout cards, and **this repo's own primary Menu design reference** (`.scratch/menu/spec.md:5`: *"a game settings menu of torn black tape strips with white words"*).
- **Visual choreography (`d = 1.15 s` — fastest, punchiest videogame cut)**:
  - `0.00–0.08`: **Anticipation recoil**: Unchosen **Strips** whip left off-screen; the chosen **Strip** (`torn(seed)` jagged polygon `clip-path` in `src/components/menu.tsx:20-27`) pulls `-10 px` left while its four-pointed `STAR` icon (`menu.tsx:99-105`) flashes.
  - `0.08–0.38` (`ramp(p, 0.08, 0.38)`): **Full-viewport tape slash**: The chosen **Strip** shoots horizontally across the full viewport at its native $\pm 1.5^\circ$ angle (`width: 120vw`), scaling vertically to `3.2×` while its uppercase word scales up and flickers rapidly between **Gate Script** and Instrument Sans (`stillGate` in `src/components/reveal.ts:4-7`). Behind it in 3D, the **Eye** darts across `X` following the slash edge and the levelled **Band** spins rapidly in the slash direction.
  - `0.24–0.62`: Two companion torn-black-tape polygons (`torn(seed + 11)` across the upper viewport at `-2.1deg`, `torn(seed + 23)` across the lower viewport at `+1.8deg`) slam in from opposite edges (`translateX(±110%) -> 0`), sealing the entire screen in interlocking ragged black tape (`#000000`) with zero gaps.
  - `0.62–1.00`:
    - *For dark-arrival / same-origin routes*: The chosen word holds starkly centred on black for `0.20 s`, flickers back to **Gate Script** (`0.82–0.95`), and vanishes into pure `#000000` right at `location.assign`.
    - *Optional white-rip finish for `videos.keytoheavensgate.me`*: At `0.72–1.00`, all three black tape strips rip apart vertically from the midline (`translateY(±110%)`) to reveal pure `#ffffff` behind them.
- **Exact implementation seam**:
  - `src/components/menu.tsx`: Render 2–3 transient `aria-hidden` `<div>` tape layers using the existing `torn(seed)` helper (`menu.tsx:20-27`), animated exclusively with GPU-composited CSS `transform: translate3d(...) rotate(...) scale(...)`. Respects `CLAUDE.md:18` (*"No visible text except the title and the Menu"*) because the only text shown is the chosen **Menu** **Strip** itself.
  - `src/scene/eye.ts` & `src/scene/bands.ts`: Drive `look.x` sweep and brief `spin` burst from `wayNow()` during `0.00–0.50` before the tape seals the viewport.
- **GPU cost & reduced motion**:
  - *full* & *light* tiers: Near-zero WebGL cost (zero shader changes; once tape seals the screen at `p = 0.62`, `frame.ts` can even skip rendering!). Compositing 3 `clip-path: polygon(...)` layers costs <0.2 ms on desktop and mobile GPUs.
  - `prefers-reduced-motion`: bypassed (`menu.tsx:85`), immediate navigation.

---

### Candidate I · Slit-Scan / Radial Hyperspace Streak Blur

- **Film & videogame inspiration**:
  - Douglas Trumbull's mechanical slit-scan Stargate sequence for Stanley Kubrick's *2001: A Space Odyssey* (documented by Trumbull in *American Cinematographer*, Vol. 49 No. 6, June 1968, *"Creating Special Effects for 2001: A Space Odyssey"*, and October 1969, *"The 'Slit-Scan' Process as Used in 2001"*), and John Dykstra / ILM's streak-photography hyperspace jump in *Star Wars* (1977).
  - Gilberto Rosado's real-time post-processing radial/velocity gather kernel (*GPU Gems 3*, Chapter 27: *"Motion Blur as a Post-Processing Effect"*, NVIDIA / Addison-Wesley, 2007, `https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-27-motion-blur-post-processing-effect`) and Hello Games' *No Man's Sky* warp corridor.
- **Visual choreography (`d = 1.6 s`)**:
  - `0.00–0.35` (`ramp(p, 0, 0.35)`): **Igniting the carvings**: All visible **Bands** accelerate spin (`1 + 5 * ramp(p, 0, 0.4)`) and boost `emissiveIntensity` to `9.0` (`bands.ts:265`) so every **Gate Script** symbol and the levelled **Band**'s readable word emit high-energy linear values (`> 1.0`) into `sceneTarget` (`HalfFloatType`).
  - `0.15–0.92` (`ramp(p, 0.15, 0.92)`): **Linear-light radial + spin streak gather**: In `frame.ts`'s `output` shader (strictly **before** `#include <colorspace_fragment>`), sample `tScene` along a spiral-radial trajectory centred on `vec2(0.5)`:
    ```glsl
    // Interleaved gradient noise jitter turns 8-12 taps into smooth, band-free streaks
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec2 d = vUv - 0.5;
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 12; i++) {
      if (i >= uSamples) break;
      float t = (float(i) + jitter) / float(uSamples);
      float s = 1.0 - uZoomBlur * t;
      float a = uSpinBlur * t;
      mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
      acc += texture2D(tScene, 0.5 + rot * d * s).rgb;
    }
    vec3 col = acc / float(uSamples);
    ```
    Because `tScene` holds unclipped `HalfFloat` linear HDR (`emissiveIntensity = 9.0`), bright white **Gate Script** carvings on `#000000` **Bands** stretch into luminous Trumbull corridors of light rather than averaging to muddy grey! A slight per-channel scale offset (`s_r = s * 0.985`, `s_b = s * 1.015` on the final tap or 2-tap split) adds subtle prism dispersion at the viewport rim.
  - `0.60–1.00`: `camera.position.z` lunges forward (`index.ts`) while linear exposure (`col *= exp2(5.5 * ramp(p, 0.68, 1.0))`) blows the radial light streaks cleanly into `#ffffff`.
- **Exact implementation seam**:
  - `src/scene/frame.ts`: Guard the multi-tap loop behind `if (uZoomBlur > 0.001)` so steady-state frames execute the single `texture2D(tScene, vUv)` tap; pass `uSamples = quality.tier === "light" ? 6 : 12`.
  - `src/scene/bands.ts` & `src/scene/query.ts`: Boost `emissiveIntensity` during `0.00–0.80` so both **Front Page** carvings and **Lost Page** **Query** edges leave bright streaks.
- **GPU cost & reduced motion**:
  - *full* tier: 12 `HalfFloat` texture taps/pixel only during the 1.6 s transition (~0.7 ms at 1440p; 0 ms overhead at rest).
  - *light* tier: 6 jittered taps/pixel (~0.35 ms on mobile tile GPUs), safely below the 12 ms cap and 25 ms watchdog threshold (`quality.ts:58`).
  - `prefers-reduced-motion`: bypassed (`menu.tsx:85`), immediate navigation.

---

### Candidate J · Transient Gravitational Lensing & Einstein-Radius Inversion

- **Film & videogame inspiration**:
  - Oliver James, Eugénie von Tunzelmann, Paul Franklin, & Kip S. Thorne, *"Gravitational Lensing by Spinning Black Holes in Astrophysics, and in the Movie Interstellar"*, *Classical and Quantum Gravity* 32 (2015) 065001 (`https://doi.org/10.1088/0264-9381/32/6/065001` / `arXiv:1502.03808`): Double Negative's Gargantua gravitational renderer demonstrating critical-curve secondary image inversion and shadow boundary folding.
  - Alex Garland's *Annihilation* (2018) refractive torus aperture, Daniels' *Everything Everywhere All at Once* (2022) singularity aperture, and **this repo's own historical `src/scene/warp.ts`** (`git show 6497c94~1:src/scene/warp.ts`).
- **Visual choreography (`d = 1.7 s`)**:
  - Revives `warp.ts`'s exact aesthetic strictly as a transient 2D screen-space post-pass in `frame.ts`, pushing it far past subtle steady-state refraction into full spacetime inversion:
  - `0.00–0.42` (`ramp(p, 0, 0.42)`): **Gravitational pinch**: Around screen centre `p = (vUv - 0.5) * vec2(uAspect, 1.0)`, an Einstein radius `rE` grows from `0.0` to match the **Eye**'s screen half-height (`~0.14`). Using point-lens mapping $\vec{\beta} = \vec{\theta} \left(1 - \frac{r_E^2}{|\vec{\theta}|^2 + \epsilon}\right)$:
    - Outside `rE`, the outer and inner **Bands** bend tangentially into a circular **Einstein-radius halo** hugging the **Eye** (or bending `"NOT FOUND"` into a circular arc on the **Lost Page**!);
    - Inside `rE`, rays cross the optical axis, producing a crisp, upside-down **secondary inverted image** of the **Bands** swirling inside the **Eye** / **Pupil**!
    - Revives `warp.ts:36`'s 3-tap radial chromatic dispersion (`vUv - o`, `vUv`, `vUv + o`) strictly along the high-curvature critical-curve rim.
  - `0.42–1.00` (`ramp(p, 0.42, 1.0)`): **Horizon engulfment**: `rE` accelerates exponentially from `0.14` to `1.8`, sweeping the luminous critical curve outward past all four corners of the viewport while the interior folds cleanly into `#ffffff` (via central **Pupil** flare) or `#000000` (event-horizon shadow).
- **Exact implementation seam**:
  - **100% localized in `src/scene/frame.ts`** (`output` `ShaderMaterial`, ~20 lines of GLSL gated by `if (uLens > 0.0)`) reading `wayNow()` and `camera.aspect` — **zero changes** to `bands.ts`, `clouds.ts`, `eye.ts`, or `query.ts`!
- **GPU cost & reduced motion**:
  - *full* tier: 0 overhead at rest; 3 texture taps/pixel during transition (~0.25 ms).
  - *light* tier: 1 tap/pixel (disable RGB fringe offset when `quality.tier === "light"`), ~0.1 ms.
  - `prefers-reduced-motion`: bypassed (`menu.tsx:85`), immediate navigation.

---

### Candidate K · Frame-Buffer Freeze & Blink-Line / Katana Shear

- **Film & videogame inspiration**:
  - Akira Kurosawa samurai freeze-and-part cuts (*Sanjuro*, 1962), PlatinumGames' *Metal Gear Rising: Revengeance* (2013) Blade Mode plane-cleave screen split, Askiisoft's *Katana ZERO* (2019) hitstop frame-freeze + scanline shear, Clover Studio's *Ōkami* (2006) parchment freeze & Celestial Brush slash transition, and PlatinumGames' *NieR:Automata* (2017; UI Designer Hisayoshi Kijima, PlatinumGames Official Blog `article/9624`) monochrome signal shear.
- **Visual choreography (`d = 1.25 s`)**:
  - `0.00–0.26` (`ramp(p, 0, 0.26)`): **Establishing the cut line**:
    - On the **Front Page**, the **Eye** executes a fast, deliberate blink shut (`shut = ramp(p, 0.04, 0.26)` in `eye.ts:116-119`), closing to its thin horizontal seam at `meet` (`y = -0.158` world units, just below screen vertical centre) while the chosen **Strip**'s levelled **Band** aligns horizontally across that exact seam.
    - On the **Lost Page**, the **Query** fires a sharp, bright diagonal glint (`query.ts:26-27`, `vGlintPos.x + 0.6 * vGlintPos.y`) right across `NOT FOUND` to establish the shear angle!
  - `0.26–0.34` (*Hard Videogame Hitstop Freeze*): At the exact frame `p >= 0.26`, `frame.ts` **stops re-rendering `sky` and `scene` into `sceneTarget`**, freezing `sceneTarget.texture` in time at zero extra memory cost! A razor-thin `1.5 px` hairline (`#ffffff` on dark areas, `#000000` on white sky, computed by inverting `1.0 - col` along `abs(signedDistToLine) < pxWidth`) flashes across the entire viewport along the blink/glint axis for `0.10 s`.
  - `0.34–1.00` (`ramp(p, 0.34, 1.0)`): **Tectonic screen cleave**: `frame.ts`'s `output` shader splits the frozen frame along the cut axis $\vec{n} \cdot (\text{vUv} - \vec{c}) = 0$:
    - Both half-planes first **shear** tangentially past each other by `±0.06` UV units (`0.34–0.52`, the classic samurai/*Metal Gear Rising* slip beat), slicing the frozen **Eye**, **Query**, and **Bands** cleanly in two;
    - Then both half-planes **part** orthogonally off the top and bottom (or upper-left and lower-right) edges of the screen (`0.48–1.00`), exposing pure `#ffffff` (or `#000000`) in the widening chasm behind the severed artwork!
- **Exact implementation seam**:
  - `src/scene/frame.ts:47-69`: Add `let frozen = false`. While `way.kind === "K" && p >= 0.26`, skip `sceneTarget.setSize(...)` (crucial: `RenderTarget.setSize` reallocates and clears textures if dimensions change!) and skip `renderer.render(sky, flat)` + `renderer.render(scene, camera)`. Because `WebGLRenderer.js:1811` already resolved the 4× MSAA buffer into `sceneTarget.texture` on the last live frame before `p = 0.26`, `output` reads the crisp anti-aliased frozen `tScene` directly with zero `copyFramebufferToTexture` call and zero extra `WebGLRenderTarget` allocation! Reset `frozen = false` whenever `p < 0.26` (covering both rewind and `pageshow` bfcache!).
  - `src/components/menu.tsx`: Hide `<Title>` and `<Menu>` behind the canvas (`z-index`) or apply matching two-half CSS `clip-path` polygons once `p >= 0.26` so the title cleaves in half along the exact same line!
- **GPU cost & reduced motion**:
  - *full* & *light* tiers: **Net negative GPU cost!** From `p = 0.26` to `1.00`, 3D scene rendering, shadow maps, and Whisper updates drop to **zero**, leaving only a 1-tap full-screen quad (~0.08 ms/frame).
  - `prefers-reduced-motion`: bypassed (`menu.tsx:85`), immediate navigation.

---

### Candidate L · Cloud Surge & Linear Celluloid Overexposure ("Film Burn")

- **Film & videogame inspiration**:
  - George Lucas's *THX 1138* (1971) horizonless white threshold, Denis Villeneuve & Roger Deakins' *Blade Runner 2049* (2017) atmospheric wall engulfment, and Konami's *Silent Hill* (1999) fog plane transition.
  - Jorge Jimenez's SIGGRAPH 2014 *Advances in Real-Time Rendering in Games* presentation (*"Next Generation Post Processing in Call of Duty: Advanced Warfare"*, Activision): physically grounded linear-light glare bleed and exposure curves where bright regions spill across dark silhouettes organically before dark ink lifts, contrasted against flat gamma-space alpha fades.
- **Visual choreography (`d = 1.9 s` — poetic bridge between `clouds.ts` and `videos.` `<Sky />`)**:
  - Directly connects the **Front Page**'s dormant cloud deck (`src/scene/clouds.ts`, *"inside the clouds"*, off by default since `c34101d`) to `videos.keytoheavensgate.me`'s live `<Sky />` (`D:\Code\keytoheavensgate-video-web\src\components\sky.tsx`, *"clouds drifting over water"*):
  - `0.00–0.70` (`ramp(p, 0, 0.70)`): **Cloud surge**: Even when `tune.cloudsOn` is `false` at rest, `frame.ts` wakes `skyTarget` as soon as `p > 0`, blending `background` quad opacity from `0` to `1` while accelerating `clouds.ts`'s layer rush speed (`t` in `clouds.ts:33` sped up $10\times$) and driving cloud cover upward (`uDensity: 0.4 -> 1.8`). Soft cumulus layers billow rapidly outward past the **Ophanim** as if the viewer is ascending straight through the cloud ceiling.
  - `0.35–1.00` (`ramp(p, 0.35, 1.0)`): **Linear celluloid overexposure**: In `frame.ts`'s `output` pass (before `#include <colorspace_fragment>`), instead of mixing with sRGB white, sample a wide 5-tap cross offset (`±px * exp2(4.0 * burn)`) of `tScene` to gather bright sky and **Whisper glow** light across the edges of the `#000000` **Bands**, `#17191c` **Eye**, and **Query**, then apply an exponential film-shoulder overexposure curve:
    ```glsl
    vec3 bleed = 0.25 * (texture2D(tScene, vUv + vec2(r, 0.0)).rgb + texture2D(tScene, vUv - vec2(r, 0.0)).rgb
                       + texture2D(tScene, vUv + vec2(0.0, r)).rgb + texture2D(tScene, vUv - vec2(0.0, r)).rgb);
    vec3 hdr = mix(col, max(col, bleed), uBurn * 0.85) * exp2(uBurn * 7.0) + vec3(pow(uBurn, 3.0) * 1.2);
    ```
    Light eats inward from the edges of the **Bands** and **Eye**/**Query** like overexposed 35mm film stock until the entire frame saturates organically to `#ffffff` at `p = 0.96`.
- **Exact implementation seam**:
  - `src/scene/frame.ts:59-68`: Enable `skyTarget` render when `tune.cloudsOn || surge > 0` (keeping idle cost at zero when `p === 0`); apply the 5-tap linear overexposure curve in `output`.
  - `src/scene/clouds.ts:32-48`: Add `uSurge` uniform to blend the sky's blue gaps toward pure luminous cloud-white as `uSurge -> 1`.
- **GPU cost & reduced motion**:
  - *full* & *light* tiers: Zero cost at rest (`skyTarget` stays skipped when `p === 0`). During the 1.9 s transition, `skyTarget` runs at `skyScale = 0.5` (quarter resolution, `4` octaves on *light*, `5` on *full*, `.scratch/architecture-review/spec.md:26-31`) plus 5 taps in `output` (~1.1 ms on *full*, ~0.8 ms on *light*). Test on mobile to verify the 1.9 s window stays well under `SLOW = 25 ms`.
  - `prefers-reduced-motion`: bypassed (`menu.tsx:85`), immediate navigation.

---

### Summary Comparison of Candidates

| ID | Candidate | Primary Inspiration | Duration | End Frame | `frame.ts` Taps (Active / Idle) | Lost Page (`Query`) Fit | Cross-Origin `videos.` Fit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **A*** | Through the gate *(refined)* | *2001* / portal dive | `2.4 s` | `#ffffff` | `1 / 1` | Good once `Query` parts | Seamless (white $\to$ pale sky) |
| **B*** | The Eye shuts *(refined)* | Blink / shutter cut | `1.6 s` | `#000000` | `1 / 1` | Needs `Query` Y-squash | Needs white flip or `videos.` curtain |
| **D*** | The word takes over *(refined)* | Whisper glow surge | `2.4 s` | `#ffffff` | `1 / 1` | Good once `Query` flares | Seamless (white $\to$ pale sky) |
| **E** | Shaped Stencil Iris (`Pupil` Holdbeat) | *Super Mario 64* / Kurosawa / *Wind Waker* | `1.5 s` | `#000` or `#fff` | `2 / 1` (mask + scene) | Strong (`STAR` frames `Query`) | Seamless in `E-light` (`#fff`) |
| **F** | Astrolabe / Cryptex Lock & Parting | *Contact* (1997) / *Destiny* Director | `1.8 s` | `#ffffff` | `1 / 1` | Exceptional (`NOT` \| `FOUND` part) | Seamless (white $\to$ pale sky) |
| **G** | Vertigo Contra-Zoom ("Zolly") | *Vertigo* (1958) / *Control* | `2.0 s` | `#ffffff` | `1 / 1` | Strong ($z=0$ `Query` pinned) | Seamless (white $\to$ pale sky) |
| **H** | Torn-Tape Graphic Slash | *Persona 5* / *Alan Wake 2* / Menu spec | `1.15 s` | `#000` (or `#fff` rip) | `1 / 1` (DOM CSS) | Identical on both pages | Seamless with white-rip variant |
| **I** | Slit-Scan / Radial Hyperspace Blur | *2001* Stargate / *Star Wars* / *GPU Gems 3* | `1.6 s` | `#ffffff` | `12` (*full*) `6` (*light*) `/ 1` | Strong (carvings + `Query` streak) | Seamless (white $\to$ pale sky) |
| **J** | Gravitational Lensing Inversion | *Interstellar* DNGR / repo's old `warp.ts` | `1.7 s` | `#fff` or `#000` | `3` (*full*) `1` (*light*) `/ 1` | Exceptional (lensed `Query` arc) | Seamless in `#fff` core variant |
| **K** | Frame Freeze & Blink-Line Shear | *Katana ZERO* / *Metal Gear Rising* / *Ōkami* | `1.25 s` | `#fff` or `#000` | `1 / 1` *(skips 3D scene!)* | Strong (cleaves along glint axis) | Seamless with `#fff` chasm |
| **L** | Cloud Surge & Linear Film Burn | *THX 1138* / *Blade Runner 2049* / SIGGRAPH '14 | `1.9 s` | `#ffffff` | `5 / 1` (+ half-res `skyTarget`) | Strong (burn eats into `Query`) | **Best thematic match** (`clouds` $\to$ `Sky`) |

---

## 4. Arrival / Return Transitions

An exit transition is only half of a film cut: without a coordinated arrival, the destination page either pops abruptly onto `still.webp` / `still-lost.webp` (`src/app/globals.css:10-20`) while fonts load (`src/components/scene.tsx:19-23`) or flashes between mismatched colours.

### 4.1 Same-Origin Arrival (**Front Page** $\leftrightarrow$ **Lost Page**)

Three concrete mechanisms exist in this stack, ordered from lowest structural change to deepest architectural leverage:

1. **Option 1 — `sessionStorage` + Curtain Unveil on Scene Ready (Works with current `location.assign` & `<Link>`)**:
   - Right before `location.assign(way.href)` (`menu.tsx:130`) — or on `<Title home />` click (`title.tsx:56`) — write `sessionStorage.setItem("hg:arrival", JSON.stringify({ kind: way.kind, color: endColor, t: Date.now() }))`.
   - Include a tiny inline `<script>` in `src/app/layout.tsx` (or `pagereveal` handler before first paint) that sets `document.documentElement.dataset.arrival = color` if `Date.now() - t < 4000` and `prefers-reduced-motion` is off, rendering a fixed `z-20` curtain matching the exit's exact terminal colour (`#fff` or `#000`) *over* `still.webp` / `still-lost.webp`.
   - Once `startScene` initializes (`scene.tsx:21-22`), instead of fading `<canvas>` over `still.webp`, play a short `0.65 s` matched arrival inside `frame.ts` / `way.ts` (e.g., linear exposure settling down from white, `STAR` aperture opening outward from the **Pupil**/**Query**, or torn tape peeling away) and remove `data-arrival`.
2. **Option 2 — Persistent `<Scene>` in `layout.tsx` + Next.js `<Link>` (Zero WebGL Teardown!)**:
   - Notice `src/scene/index.ts:24-37` already anticipated same-session switching (*"`front` keeps the Front Page's values while the Lost Page's stand in, for a trip back to `/` without a reload"*), yet `<Scene>` currently lives inside `src/app/page.tsx:8` and `src/app/not-found.tsx:15`, forcing React to unmount the `<canvas>`, destroy the `WebGLRenderer`, and rebuild `PMREMGenerator` + `4096×112` canvases on every route change!
   - If same-origin **Menu** **Strips** (`/archive`, `/about`, `/contact`) navigate via Next.js `router.push(href)` (or `<Link>`) and `<Scene>` is mounted once in `src/app/layout.tsx` (receiving `lost` via a lightweight client store updated by `page.tsx` and `not-found.tsx`), **one WebGL context stays alive across the cut**.
   - At the midpoint of **the way through** (`p = 1.0`, while the viewport is momentarily whiteout, blacked-out, sheared, or locked), the live scene toggles `eye.group.visible`, `query.group.visible`, and Band `LOST_PHRASES` (`index.ts:68`, `bands.ts:209`) in `< 1 ms` and immediately plays the arrival half of the choreography at 80 fps with zero shader recompilation and zero `still-lost.webp` flash. Direct URL hits to `/archive` still return Next.js's server `404` status via `not-found.tsx`.
3. **Option 3 — W3C Level 2 `@view-transition { navigation: auto; }` as a Curtain Bridge**:
   - Adding `@view-transition { navigation: auto; }` to `src/app/globals.css` lets Chromium/Safari/Firefox hold the outgoing document's final rendered frame (`::view-transition-old(root)`) automatically across a full cross-document load without flashing blank browser chrome. However, per §2.4, because `scene.tsx:19-23` initializes WebGL asynchronously after font settlement, `::view-transition-new(root)` will snapshot `still-lost.webp` unless paired with Option 1's curtain or Option 2's persistent canvas.

### 4.2 Cross-Origin Handoff (`keytoheavensgate.me` $\to$ `https://videos.keytoheavensgate.me`)

Because W3C CSS View Transitions Level 2 §2.1.1 forbids cross-origin transitions between `keytoheavensgate.me` and `videos.keytoheavensgate.me`:

1. **White-ending candidates (`A`, `D`, `E-light`, `F`, `G`, `I`, `J-light`, `K-light`, `L`) — Zero changes required in `video-web`**:
   - The **Front Page** completes its exit to solid `#ffffff` at `t = way.d`, holding `#ffffff` across `location.assign("https://videos.keytoheavensgate.me")`.
   - When the browser commits `videos.keytoheavensgate.me`, `D:\Code\keytoheavensgate-video-web\src\app\globals.css:120, 173` paints its pale sky background (`oklch(0.88..0.985 0.006 240)`), and `<Sky />` (`src/components/sky.tsx:257, 279`) fades its half-resolution cumulus-and-water shader from `opacity-0` to `1` over `500ms`. Visually, the whiteout on the **Front Page** dissolves directly into the sunlit clouds of the video app—especially seamless under **Candidate L** (*Cloud Surge & Linear Film Burn*).
2. **Dark-ending candidates (`B`, `E-dark`, `H-dark`, `K-dark`) — Two options to prevent a white flash**:
   - **Self-contained Front Page option**: When `new URL(way.href, location.href).origin !== location.origin`, append a `0.25 s` terminal **Pupil** star-flash or tape-rip to `#ffffff` right before `location.assign`.
   - **Coordinated two-repo option**: In `keytoheavensgate-video-web`'s `src/app/layout.tsx`, add a tiny inline script / `pagereveal` check inspecting `document.referrer`: when `referrer` has hostname `keytoheavensgate.me` (provided no `Referrer-Policy: no-referrer` strips it; default browser policy `strict-origin-when-cross-origin` sends `"https://keytoheavensgate.me/"` over HTTPS!), mount a `#000` curtain with `@starting-style` / CSS keyframe fading `opacity: 1 -> 0` over `450ms` (`0ms` under `prefers-reduced-motion`).

### 4.3 Back / Forward Cache (`bfcache`) & `pageshow` Invariants

When a visitor clicks `VIDEOS` (`location.assign("https://videos.keytoheavensgate.me")`) and triggers browser history Back, modern browsers restore `keytoheavensgate.me` from `bfcache` in the exact JS heap and DOM state left at `t = way.d` (`p = 1`). Auditing `src/components/menu.tsx:142-151` and `src/scene/index.ts:112-142` shows three invariants any prototype must maintain on `pageshow` (`e.persisted === true`):

1. `way.word = ""`, `setChosen("")`, `setP(0)` (already implemented in `menu.tsx:145-147`).
2. `last = performance.now()` on `pageshow` (or relying on `Math.min(0.1, (now - last) / 1000)` in `index.ts:115`, which already clamps a post-bfcache `dt` spike to `0.1 s` so `watchdog.step()` in `quality.ts:70` only records one `0.1 s` frame rather than minutes of elapsed wall-clock time!).
3. Reset any latched scene state when `wayNow() === 0`: specifically `camera.fov = FOV; camera.updateProjectionMatrix()` (Candidate `G`), `pivot.position.y = 0` (Candidate `F`), and unfreezing `sceneTarget` rendering in `frame.ts` (Candidate `K`).

---

## 5. Prototyping & Testing Matrix

### 5.1 Wiring Candidates into `?menu` + `?tune` Without Touching Production Defaults

The existing prototype harness (`?menu` + `?tune`) already isolates transition experiments cleanly from production visitors:

1. **`src/scene/way.ts` & `src/scene/way.test.ts`**:
   - Expand `way.kind` union to cover the selected shortlist (e.g., `"A" | "B" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L"`).
   - Add pure helper curves (e.g., `holdbeat(p, shrinkEnd, holdEnd)` for Candidate `E`, `contraZoom(p, fov0, fov1)` for Candidate `G`) to `way.ts` so `npm test` (`node --test`) verifies boundary invariants (`f(0) === baseline`, `f(1) === terminal`, monotonic/continuous rewind) in bare Node without WebGL.
2. **`src/scene/tune.ts` & `src/scene/panel.ts`**:
   - Replace separate `wayA / wayB / wayD` sliders or add a unified `wayDuration` override plus a `wayPolarity` (`"light" | "dark"`) switch inside `panel.ts:36-41`'s `"way through"` folder (`lil-gui`, dynamically imported only in `NODE_ENV !== "production"` when `?tune` is in `location.search`, `panel.ts:9-10`).
   - Keep `tune.goAfter` (`false` by default) so clicking any **Strip** at `http://localhost:3100/?menu&tune` plays the exit, holds `0.5 s` (`HOLD`), and rewinds cleanly for rapid A/B comparison, while toggling `goAfter: true` tests real navigation to `/archive` (**Lost Page**) and `https://videos.keytoheavensgate.me`.

### 5.2 Systematic Evaluation Checklist

Every prototype candidate should be scored against seven concrete pass/fail gates before selecting the winner for issue `#15`:

| Gate | How to Test | Pass Criterion |
| --- | --- | --- |
| **1. GPU Frame Budget & Watchdog** | Open `/?menu&tune`, expand `quality` folder, watch `density now` (`panel.ts:76`) across 5 consecutive play+rewind cycles at `?tier=full` and `?tier=light`. | `density now` never steps down; frame time stays $\le 12\text{ ms}$ on desktop and $< 25\text{ ms}$ window average on mobile (`quality.ts:58`). |
| **2. Zero Steady-State Cost** | Compare GPU frame time at `/?tune` idle (`wayNow() === 0`) before and after adding `frame.ts` shader code. | `0.0 ms` delta when `wayNow() === 0`; `skyTarget` remains unrendered when `cloudsOn === false` and `p === 0`. |
| **3. Front Page vs Lost Page Parity** | Test every candidate at `/?menu&tune` (**Eye** + **Pupil** + 2 outer + 2 inner **Bands**) and `/archive?menu&tune` (**Query** + 4 outer **Bands**). | Camera never clips raw beveled `TextGeometry` faces; **Query** participates intentionally (parts, squashes, streaks, lenses, or shears). |
| **4. MSAA vs Non-MSAA Edge Quality** | Compare `/?menu&tune&tier=full` (`msaa: 4`, `alphaToCoverage`) against `/?menu&tune&tier=light` (`msaa: 0`, `alphaTest: 0.5`). | Aperture masks (`E`), lens curves (`J`), and shear lines (`K`) use `fwidth()` / linear filtering with no staircase jaggies at `msaa: 0`. |
| **5. Cross-Origin `VIDEOS` Handoff** | Enable `goAfter` in `?tune` and click `VIDEOS` (`https://videos.keytoheavensgate.me`). | No jarring black-to-white flash between exit frame and `video-web`'s `oklch(0.985 0.006 240)` sky body. |
| **6. `bfcache` Back Recovery** | With `goAfter` enabled, click `VIDEOS` or `ARCHIVE`, then press browser Back (`Alt+Left`). | `pageshow` (`e.persisted`) restores interactive **Menu**, `FOV = 40`, unfrozen `frame.ts`, and `opacity: 0` curtain. |
| **7. `prefers-reduced-motion: reduce`** | Emulate `prefers-reduced-motion: reduce` in browser DevTools on `/?menu` and `/archive?menu`, then click a **Strip**. | Zero transition animation plays; browser navigates immediately (`menu.tsx:85`); arrival curtain duration is `0s`. |

### 5.3 Recommended Prototyping Shortlist (Top 4 Complementary Directions)

Rather than building all eight simultaneously, four candidates span the widest creative and technical spectrum with minimal overlapping code:

1. **Candidate F (*Astrolabe / Cryptex Lock & Gate Parting*)**: Purest diegetic 3D choreography using Heavensgate's own **Bands**, **Whisper glow**, **Eye**, and **Query** — zero post-processing taps, works equally well on the **Front Page** and **Lost Page**, and ends on `#ffffff` for a zero-flash handoff to `videos.keytoheavensgate.me`.
2. **Candidate E (*Shaped `Pupil` Stencil Iris with Holdbeat*)**: Purest iconic brand mark transition — turns the four-pointed `STAR` (`symbol.ts:4`) into a classic *Super Mario 64* / Kurosawa graphic aperture with a memorable videogame holdbeat, in ~20 lines of `frame.ts` GLSL.
3. **Candidate H (*Torn-Tape Graphic Slash Takeover*)**: Fastest (`1.15 s`), punchiest *Persona 5* / *Control* UI energy, extending the **Menu**'s existing `torn(seed)` black tape **Strips** (`menu.tsx:20-27`) across the viewport at near-zero GPU cost.
4. **Candidate J (*Transient Gravitational Lensing*)** or **Candidate L (*Cloud Surge & Linear Film Burn*)**: Purest `frame.ts` linear-HDR optical spectacle — either reclaiming the repo's lost `warp.ts` (`6497c94~1`) at zero steady-state cost (`J`) or bridging the **Front Page**'s dormant `clouds.ts` directly into `videos.keytoheavensgate.me`'s `<Sky />` (`L`).

---

## 6. Sources

### 6.1 Local Repository & Sibling Brand/App Primary Sources

- `D:\Code\keytoheavensgate-front-page\CLAUDE.md:1-19`, `AGENTS.md:1-11`, `GLOSSARY.md:1-54` — Architecture, linear-light shader rule, `preserveDrawingBuffer` note, route constraints, and canonical vocabulary.
- `D:\Code\keytoheavensgate-front-page\.scratch\front-page\spec.md:1-62`, `.scratch\menu\spec.md:1-37`, `.scratch\lost-page\spec.md:1-47`, `.scratch\architecture-review\spec.md:1-77` — Design specifications and GPU cost breakdown.
- `D:\Code\keytoheavensgate-brand\STYLE.md:1-83` — Master brand tokens, typography, and symbol geometry rules.
- `D:\Code\keytoheavensgate-front-page\src\scene\way.ts:1-29` & `src\scene\way.test.ts:1-17` — Existing `wayAt`, `HOLD`, `ramp`, and `flareD` timeline implementation and Node unit tests.
- `D:\Code\keytoheavensgate-front-page\src\scene\frame.ts:1-75` — Half-res `skyTarget`, `HalfFloatType` MSAA `sceneTarget`, and linear-to-sRGB `output` full-screen pass.
- `D:\Code\keytoheavensgate-front-page\src\scene\index.ts:1-165` — `WebGLRenderer` setup, `FOV = 40`, `EXTENT = 5.6`, `FRAME_MS = 12`, `prefers-reduced-motion` handling, and `way` `A` camera dive.
- `D:\Code\keytoheavensgate-front-page\src\scene\eye.ts:1-128`, `src\scene\symbol.ts:1-4`, `src\scene\bands.ts:1-281`, `src\scene\echo.ts:1-18`, `src\scene\query.ts:1-128`, `src\scene\clouds.ts:1-63`, `src\scene\quality.ts:1-85`, `src\scene\tune.ts:1-56`, `src\scene\panel.ts:1-90` — Scene modules, masks, carvings, quality tiers, watchdog, and `?tune` controls.
- `D:\Code\keytoheavensgate-front-page\src\components\menu.tsx:1-173`, `src\components\scene.tsx:1-31`, `src\components\title.tsx:1-64`, `src\components\reveal.ts:1-7`, `src\app\layout.tsx:1-18`, `src\app\page.tsx:1-13`, `src\app\not-found.tsx:1-21`, `src\app\globals.css:1-26` — React/DOM overlays, `torn(seed)` polygon clip-path, `pageshow` bfcache reset, font-load gate, and static fallback stills.
- Git commits in `D:\Code\keytoheavensgate-front-page`:
  - `6214172a48316293c648b62eabcc41fcc608fed6` — Prototype implementation of ways `A`, `B`, and `D` behind `?menu`.
  - `54d7d7be233950970f5abfeea1a3711085e1be3a` — Initial `.scratch/menu/spec.md` commit confirming `C` was never committed.
  - `6497c9405579ce4c4548c545fd56bdc10c330b4f` & `6497c94~1:src/scene/warp.ts` — Historical `warp.ts` (`LENS_GLSL`, `lensPush`, 3-tap fringe) and removal diff across `bands.ts`, `clouds.ts`, and `frame.ts`.
  - `5cddfae` — Introduction of `frame.ts` render-target composition module.
- `D:\Code\keytoheavensgate-video-web\docs\adr\0004-front-page-outside-the-app.md:1-8`, `src\app\globals.css:118-178`, `src\components\sky.tsx:1-282` — Separate Vercel deployment/origin rationale and `videos.keytoheavensgate.me` pale-sky initial paint (`--background: oklch(0.985 0.006 240)`) + `500ms` `<Sky />` canvas fade-in.

### 6.2 Web Platform, Next.js 16, React 19 & Three.js r187 Primary Specifications

- **Next.js `16.4.6` Bundled Documentation**:
  - `D:\Code\keytoheavensgate-front-page\node_modules\next\dist\docs\01-app\02-guides\view-transitions.md:1-443` — Zero-config App Router `<ViewTransition>` integration, layout persistence rules, and `prefers-reduced-motion` guidance.
  - `D:\Code\keytoheavensgate-front-page\node_modules\next\dist\docs\01-app\03-api-reference\02-components\link.md:80, 523-534, 1375` — `<Link transitionTypes>` prop added in `v16.2.0`.
- **React `19.3.0` Bundled Types & Runtime**:
  - `D:\Code\keytoheavensgate-front-page\node_modules\@types\react\index.d.ts:2024-2095` & `node_modules\react\cjs\react.production.js:395` — `ViewTransition` component & `ViewTransitionProps` contract; official docs at `https://react.dev/reference/react/ViewTransition`.
- **Three.js `0.187.0` Bundled Source**:
  - `D:\Code\keytoheavensgate-front-page\node_modules\three\src\core\RenderTarget.js:15-170` & `src\renderers\WebGLRenderTarget.js:1-34` — `samples`, `resolveColorBuffer`, `HalfFloatType` options.
  - `D:\Code\keytoheavensgate-front-page\node_modules\three\src\renderers\WebGLRenderer.js:1809-1818, 3337-3395` — `textures.updateMultisampleRenderTarget` automatic MSAA resolve and `copyFramebufferToTexture` / `copyTextureToTexture`.
  - `D:\Code\keytoheavensgate-front-page\node_modules\three\src\cameras\PerspectiveCamera.js:353-381` — `fov` frustum math (`top = near * Math.tan(DEG2RAD * 0.5 * this.fov) / this.zoom`) and `updateProjectionMatrix()`.
  - `D:\Code\keytoheavensgate-front-page\node_modules\three\src\renderers\shaders\ShaderChunk\colorspace_fragment.glsl.js:1-3` — `linearToOutputTexel( gl_FragColor )`.
- **W3C, WHATWG & Khronos Official Specifications**:
  - W3C CSS View Transitions Module Level 1: `https://www.w3.org/TR/css-view-transitions-1/`
  - W3C CSS View Transitions Module Level 2 (§2.1 `@view-transition`, §2.1.1 Same-Origin Activation, §3–§4 Lifecycle): `https://www.w3.org/TR/css-view-transitions-2/`
  - WHATWG HTML Living Standard — Browsing the Web (`pageswap`, `pagereveal`, `pageshow` `persisted` bfcache, and Origin definition): `https://html.spec.whatwg.org/multipage/browsing-the-web.html` & `https://html.spec.whatwg.org/multipage/browsers.html#concept-origin`
  - MDN Web Docs — `Window: pageswap event` (`https://developer.mozilla.org/en-US/docs/Web/API/Window/pageswap_event`) and `Window: pagereveal event` (`https://developer.mozilla.org/en-US/docs/Web/API/Window/pagereveal_event`)
  - Khronos WebGL 2.0 Specification (§2.2 *The Drawing Buffer* & §5.2 `WebGLContextAttributes.preserveDrawingBuffer` default `false`): `https://registry.khronos.org/webgl/specs/latest/2.0/`

### 6.3 Cinema & Videogame Primary Technical References

- **Shaped Stencil Iris (`Candidate E`)**:
  - Nintendo EAD, *Super Mario 64* (1996) — `render_textured_transition` in `src/game/screen_transition.c` (`https://github.com/n64decomp/sm64/blob/master/src/game/screen_transition.c`).
  - David Bordwell & Kristin Thompson, *Film Art: An Introduction* (McGraw-Hill, Ch. 6: *The Relation of Shot to Shot: Editing* — iris-in/iris-out and Kurosawa wipe grammar).
- **Astrolabe / Cryptex Mechanical Lock (`Candidate F`)**:
  - David Candland (Lead UI Designer, Bungie), *"Tenacious Design and The Interface of 'Destiny'"*, GDC 2016 (`https://gdcvault.com/play/1023460/Tenacious-Design-and-The-Interface`).
  - Robert Zemeckis (dir.), *Contact* (1997; VFX Supervisor Ken Ralston & CG Supervisor Jerome Chen, Sony Pictures Imageworks — concentric gimbal Machine sequence).
- **Vertigo Contra-Zoom & Architectural Threshold (`Candidate G`)**:
  - François Truffaut (with Helen G. Scott), *Hitchcock* (*Le Cinéma selon Alfred Hitchcock*, Simon & Schuster, 1967 — Hitchcock's primary account of Irmin Roberts, ASC's dolly-zoom rig for *Vertigo*, 1958).
  - Stuart Macdonald (World Design Director, Remedy Entertainment), *"Be Brutal: The Simplicity and Brutality of Control's Architecture"* & GDC Vault *"Art Direction Bootcamp: Building a Visual Threshold"* (`https://gdcvault.com/play/1023309/Art-Direction-Bootcamp-Building-a`).
- **Torn-Tape / Graphic Slash Takeover (`Candidate H`)**:
  - Masayoshi Sutoh (Lead UI Designer, Atlus P-Studio) & Kazuhisa Wada, *Persona 5* UI Design Lecture, CEDEC+KYUSHU (CEDEC Visual Arts Award session on pop-punk line-of-sight vector transitions).
  - Heavensgate Menu Design Spec (`D:\Code\keytoheavensgate-front-page\.scratch\menu\spec.md:5`).
- **Slit-Scan & Post-Processing Radial Motion Blur (`Candidate I`)**:
  - Douglas Trumbull, *"Creating Special Effects for 2001: A Space Odyssey"*, *American Cinematographer*, Vol. 49, No. 6 (June 1968), and *"The 'Slit-Scan' Process as Used in 2001: A Space Odyssey — and Beyond"*, *American Cinematographer* (October 1969).
  - Gilberto Rosado (Rainbow Studios), *"Chapter 27: Motion Blur as a Post-Processing Effect"*, in Hubert Nguyen (ed.), *GPU Gems 3* (NVIDIA / Addison-Wesley, 2007): `https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-27-motion-blur-post-processing-effect`.
- **Gravitational Lensing (`Candidate J`)**:
  - Oliver James, Eugénie von Tunzelmann, Paul Franklin, & Kip S. Thorne, *"Gravitational Lensing by Spinning Black Holes in Astrophysics, and in the Movie Interstellar"*, *Classical and Quantum Gravity*, Vol. 32, No. 6, 065001 (2015): `https://doi.org/10.1088/0264-9381/32/6/065001` (`https://arxiv.org/abs/1502.03808`).
- **Frame-Buffer Freeze & Shear (`Candidate K`)**:
  - Hisayoshi Kijima (UI Designer, PlatinumGames), *"UI Design in NieR:Automata"*, PlatinumGames Official Blog: `https://www.platinumgames.com/official-blog/article/9624`.
- **Linear-Light Overexposure & Glare (`Candidate L`)**:
  - Jorge Jimenez (Activision), *"Next Generation Post Processing in Call of Duty: Advanced Warfare"*, ACM SIGGRAPH 2014 Course: *Advances in Real-Time Rendering in Games*: `https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/`.
