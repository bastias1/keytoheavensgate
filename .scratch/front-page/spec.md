# Front Page

Status: built; open items at the bottom

The **Front Page** (see `GLOSSARY.md`) at `keytoheavensgate.me`: an artwork, not part of the app. Why it has its own repo and Vercel project: ADR 0004 in the video app (`bastias1/keytoheavensgate-video-web`, `docs/adr/0004-front-page-outside-the-app.md`). In short, a shared Vercel project would serve the app on the bare domain too.

Reference for the eye and mood: a giant almond eye ringed by bands, floating in white cloud, with thick folded white lids (shared in the design conversation, 2026-12-02). We take its eye, its lids and its haze, and drop its cliff, figure, copper edges and eye-covered bands.

## Where it lives

- Repo `bastias1/keytoheavensgate-front-page` (private), branch `main`.
- Next.js 16, its own Vercel project, domain `keytoheavensgate.me` only. No redirects, no other routes. Every other address shows the Lost Page (`.scratch/lost-page/spec.md`).
- Cloudflare DNS: an A record for the bare domain pointing to Vercel, DNS-only, as `videos.` is.

## Scene (`src/scene/`, one three.js canvas)

- **Clouds** (`clouds.ts`): the viewer is inside the clouds. Five layers of soft white cloud swell outward past the viewer; the video site's blue shows through the gaps. Background only, never the focus. Drawn at half resolution into their own target (`frame.ts`, which also runs the scene's target and the warp), and shown as the scene's background, so the Halo still adds onto them.
- **Eye** (`eye.ts`):
  - Lids: one thin lid above and one below, each a finely tessellated crescent of pale skin lying on the eyeball's own surface (so turning the eye never opens a gap, and no long flat triangles show), with a pink wet rim, a dark lash line on the upper edge and fine pores. Their thickness is tunable. The ball is cut away outside the lids, so the eye is an almond in the sky.
  - Eyeball: veined sclera, a fibrous blue iris seen through a bulging cornea (it shifts slightly with the view), a pupil the iris fades into, wet highlights, a lid shadow and pink corners drawn in the shader.
  - Follows the cursor (the ball turns more than the lids); on touch it looks toward the last tap; after 3 s idle it drifts on its own.
  - Blinks (`blink.ts`): at random, about 12 a minute, now and then twice in a row; a blink takes 0.25 s, shutting fast and opening slower. The lids meet just below the centre, the upper lid travelling furthest. (Lashes and a "meet in the middle" toggle were tried and dropped.) The ball's lid shadow follows the lids. No blinking under reduced motion. `npm test` checks the timing.
- **Halo** (`eye.ts`): soft light behind the Eye (added onto whatever lies just behind the ball), wider than tall, breathing with the warp's pulse, in the Whisper glow's colour (`glowColor`). It neither turns with the Eye nor casts a shadow. The lids' outer part fades out (a toggle, and how much of the lid fades), so their border blurs into the Halo instead of cutting a hard line against the sky; the ball ends under the lids' still-solid part so it never shows through. (A layer of light over the lids and eye was tried first; it veiled the eye instead.)
- **Bands** (`bands.ts`): two groups of white bands with no edges: up to five outer bands (four show), and an inner group of three close to the Eye, built at half the outer radii and 0.8 of their width (so the symbols keep their shape), tilted and turning their own ways and carrying other lines than the outer bands beside them. Each band is tilted on its own axis and turning at its own speed; the tilt also drifts round the eye. Both faces carry a **Whisper**, carved in (a bump map) and filled with near-black ink on the outside, plain ink on the inside. The outside's lines include the band's own phrase: lines that change into one another, symbol by symbol, sweeping from the start of the line to its end, each band out of step with the others. Each symbol glows (warm gold by default) as the change reaches it and cools over the next few symbols, a spark running along the line: a half-size glow texture used as the face's emissive map, redrawn only as the change moves on.
- **Warp** (`warp.ts`): lensing like a black hole's, with one rendering pass and no layers. What lies behind the eye is deflected toward it, so the sky swells away from the eye, strongest near it and fading as 1/distance, with a slow pulse. The bands bend in their vertices, weighted by how far behind the eye (world z -0.6 to 0.6) each vertex lies, so a band crossing the eye bends smoothly and never breaks; the clouds look up where pushed content lands. The eye and anything in front of z 0.6 are never moved. Both use `lensPush`. A separate depth-cut and a two-layer version were tried first and left ghost bands and visible band ends. Strength 1; tune it.
- **Shadows**: soft shadows from one sun light between the lids and the bands. The eyeball's own shader draws its lid shadow instead.
- **Tuning** (`panel.ts`, `tune.ts`): `?tune` in `next dev` opens sliders, grouped as bands, eye and sky: outer band count, size and width, the inner group (toggle, count, size, width), spin, drift, Whisper speed, the Whisper glow (toggle, strength, trail, colour), the Halo (toggle, strength, size; the lid-edge blur toggle and amount), eye shine, lid thickness, blinking (toggle, rate), warp strength, a colour-fringe toggle and strength, and cloud density; a quality folder (below); and a "copy settings" button that copies the values, the quality tier's included, as JSON. `lil-gui` is a devDependency and is imported only in dev; the production bundle does not contain it.
- **Quality tier** (`quality.ts`): how much the scene asks of the GPU. Two tiers: *full*, the look it was tuned at, and *light* for touch screens (`(pointer: coarse)`, so tablets too): pixel density cap 1.25 instead of 1.5, no MSAA instead of 4×, a 1024² shadow map instead of 2048² (its blur radius halved with it, so the shadows stay as soft), 4 cloud noise octaves instead of 5, 128 band segments instead of 256, a 64×48 eyeball instead of 128×96, 96 lid columns instead of 192, Whisper textures at most 2048 wide instead of 4096 (inner faces half that), anisotropy 4 instead of 8. `?tier=full|light` forces one, in production too; other values are ignored. The Query's letters are left out (a few small meshes). A watchdog, on both tiers, waits 2 s, then averages frame time over 2 s windows; above 25 ms (under 40 fps) it lowers the pixel density a step (1.5, 1.25, 1, 0.75 the floor), and never raises it again, so the picture never flickers between sharp and soft. An iPhone in Low Power Mode (30 fps) steps down too, which is fine for a phone saving battery. In `?tune` the quality folder has the tier (it restarts the scene), the watchdog toggle, the density drawn at now, and the tier's values: density cap, octaves and sky scale (the sky's resolution as a share of the canvas's, 0.5 on both tiers) act at once, the rest restart the scene on release (a new canvas and WebGL context). `npm test` checks the tier choice and the watchdog.
- **Without WebGL** (or a software renderer, refused via `failIfMajorPerformanceCaveat`): `public/still.webp`, a frame of the scene, over a CSS gradient. It also shows while the scene loads.

## Title (`src/components/title.tsx`)

- Small "keytoheavensgate", top left, in Instrument Sans (the taste skill's type pick). Nothing else is on the page.
- Loop: types in Gate Script (1 s), each symbol flickers into the readable letter left to right (0.8 s), holds 4 s, deletes (0.6 s), pauses 1.5 s, repeats.

## Gate Script (generated in the brand folder: `scripts/build-gate-script.mjs` → `fonts/gate-script.woff2`; the site copies it to `public/fonts/`)

- Hand-drawn rune-like symbols on a 4×6 grid, straight strokes and some curves (C, O, Q, R, S, V, W, 0). One symbol per letter; both cases share it. Also 0–9 and `. , : ; ! ? - ' "`. Approved by the user.
- The script turns strokes into outlines, merges each symbol into one outline (overlaps leave specks otherwise), writes the font as WOFF2 (via Python fontTools), and checks that every character has a symbol.
- The same font draws the title, the band carvings and the lid scribbles.

## Reduced motion and accessibility

- `prefers-reduced-motion`: bands, clouds and the title stop (the title shows the readable word); the eye still follows the cursor, but doesn't drift on its own when idle.
- The canvas is `aria-hidden`. The `h1` carries `aria-label="keytoheavensgate"`. Title and description are set in `src/app/layout.tsx`.

## Open

- Defaults in `tune.ts` are the user's tuned values (2026-12-03), including the lid-edge blur (0.6 of the lid) and lid thickness 0.4. `still.webp` shows this look.
- Parked ideas for the empty space round the Eye: a tight ring of floating Gate Script just outside the lids; small motes of light pulled in by the lens.
- The band phrases (`PHRASES` and the Whisper lines `WHISPERS` in `src/scene/bands.ts`) still need the user's approval. The current drafts: paraphrases of Ezekiel 1, "a wheel within a wheel", "nothing passes the gate unseen", "key to heavens gate".
- Vercel project and the Cloudflare record are not set up yet.
- Reduced motion is in the code but untested.
- The taste skill's checks need Chrome or Edge; neither is installed on the dev machine.
