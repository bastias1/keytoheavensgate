# Architecture review: the scene's GPU cost

Status: reviewed 2026-12-03; candidates 1 (#4) and 2 built, 3–6 open

A review of `src/scene/` for **deepening** (codebase-design vocabulary: module, interface, depth, seam, leverage, locality), aimed at lighter GPU use on phones. Each candidate below is one module made deeper: more behaviour behind a smaller interface, in one place.

## Where a phone frame goes

An estimate from reading the shaders, never measured on a device. Biggest first:

1. **Clouds** (`clouds.ts`): a full-screen shader, about 50 value-noise lookups a pixel (5 layers × 2 fbm × 5 octaves, 4 on *light*), drawn at full pixel density into the MSAA target.
2. **The scene's render target**: half-float, 4× MSAA on *full*, plus its resolve.
3. **Shadow map**: redrawn every frame. three r187's PCF takes 5 taps whatever the radius, so only the map's size changes the cost.
4. **The Eye's ball** (`eye.ts`): about 20 3D-noise lookups a pixel, for a pattern that never changes.
5. **Warp pass**: 3 taps a pixel.
6. **Geometry** (Bands, lids, Halo, about 50k triangles): small.

Off the GPU's fill budget but still costly on a phone: Whisper textures re-uploaded about 14 times a second per face during a sweep, the lids rebuilt on every frame of a blink, and drawing at 120 fps on 120 Hz screens.

## 1 · Quality module (built)

One seam for the device's budget. Built in #4 as the **Quality tier** (`quality.ts`; see `.scratch/front-page/spec.md`): *full* and *light* tiers, a watchdog that lowers pixel density, and a quality folder in `?tune`. Candidates 2, 5 and 6 read their numbers from it.

## 2 · Frame module: sky, scene and warp composed in one place (built)

Strength: **strong**. Built as `frame.ts`: `createFrame(renderer, scene, eyeSize)` adds the sky as the scene's background quad; `render(camera, time)` draws the sky into a half-float target at `quality.skyScale` (0.5 on both tiers; a slider in `?tune`'s quality folder, acting at once), the scene over it into the MSAA target, then the warp. It sets the clouds', lens's and warp's uniforms and sizes its targets from the drawing buffer each frame, so `index.ts` touches none of them. Skipping sky frames was left out. Built without the phone baseline the Open section asks for; take it before and after on the phone.

- **Files**: `index.ts` (render target, resize, the clouds', lens's and warp's uniforms each frame), `clouds.ts`, `warp.ts`.
- **Problem**: the clouds, the costliest shader, run at full resolution inside the MSAA target, though they are soft and need neither. How a frame is put together is split over three modules, and `index.ts` reaches into each one's uniforms.
- **Solution**: a Frame module owns the targets. It draws the sky into its own small target (half resolution, a new Quality value; it may also skip frames, as the clouds drift slowly), lays the scene over it, and runs the warp. `index.ts` hands it the scene, the camera and the time.
- **Wins**: clouds at about a quarter of the cost; locality, since frame composition lives in one module; `index.ts` stops plumbing uniforms.
- **Watch out**: the Halo adds light onto the sky just behind it. Keeping the sky as the scene's background quad, sampling the small target, keeps that intact. Compositing the sky under a transparent scene afterwards would lose it.

## 3 · Lids that blink without being rebuilt

Strength: **worth exploring**.

- **Files**: `eye.ts` (`lid()`, the rebuild key in `update()`).
- **Problem**: the rebuild key holds the lids' edges, which move on every frame of a blink. So each blink (about 15 frames) rebuilds both lid grids in JS, recomputes their normals, re-uploads them and flags the material: a hitch on a phone about 4 times a minute.
- **Solution**: build the lid shapes once per `?tune` change (open and shut); a blink only moves one weight the GPU applies, as a morph target or the lid edge as a vertex-shader uniform.
- **Wins**: no allocation during a blink; the blink lives in the lid; `blink.test.ts` unchanged.
- **Watch out**: a lid's height is linear in its edge but its depth on the ball is not, so a morph between two shapes is only close. The vertex-shader route is exact.

## 4 · Bake the Eye's pattern once

Strength: **worth exploring**.

- **Files**: `eye.ts` (`BALL_FRAGMENT`: veins, sclera tint, iris fibres).
- **Problem**: the veins, tint and fibres are worked out for every pixel of the Eye every frame, though they lie in the ball's own space and never change. On a phone in portrait the Eye covers a large share of the screen.
- **Solution**: draw the pattern once at start, into textures, with the same GLSL; the ball's shader reads them and keeps only the lighting, the iris parallax and the wet highlights live.
- **Wins**: the Eye's shader about 5× cheaper, same look.
- **Watch out**: seams where a sphere's texture wraps; the veins' fine lines need a big enough bake.

## 5 · Draw only as often as something moves

Strength: **worth exploring**. Small.

- **Files**: `index.ts` (`tick`).
- **Problem**: the loop draws at the display's rate, so a 120 Hz phone does twice the work for a slow artwork. Under reduced motion it redraws an unchanging picture 60 times a second.
- **Solution**: skip frames above a frame-rate cap (a new Quality value: 60, or 30 on *light*). Under reduced motion, draw only while the Eye still has somewhere to turn.
- **Wins**: half the work on 120 Hz screens; next to none when still.
- **Watch out**: the watchdog averages frame time; a capped frame must count as the cap's interval, not as slow.

## 6 · Whispers that upload only what changed

Strength: **speculative**. Measure before choosing.

- **Files**: `bands.ts` (`whisper()`, `wrap()`).
- **Problem**: one symbol changing refills and re-uploads a whole Band face (up to 4096×112, 2048 on *light*), redraws the glow with a CPU `shadowBlur`, and rebuilds mipmaps. Sweeps run about 14 changes a second, across up to 16 faces out of step.
- **Solution**: keep the Whisper's interface (`update(clock, moving)`) and replace its implementation. Option A: each symbol drawn once into an atlas; a change uploads a few bytes of symbol indices, and the shader lays them out. Option B, smaller: draw the glow without `shadowBlur`, and update only the changed region.
- **Wins**: work per change matches the size of the change; fewer stalls on phones.
- **Watch out**: option A rewrites the carving: the bump map, and the Lost Page's letters turning readable in the sans.

## Open

- None of the costs above is measured on a phone. 2 was built before a baseline was taken: measure frame time at each tier on the phone, with `skyScale` at 1 (the old cost) and at 0.5.
- The phone to test on, and how to see its console: Android, reached through a throwaway branch's Vercel preview with an on-screen log (the LAN route is blocked by the PC's firewall).
