# Front Page

Status: built; open items at the bottom

The **Front Page** (see `GLOSSARY.md`) at `keytoheavensgate.me`: an artwork, not part of the app. Why it has its own repo and Vercel project: ADR 0004 in the video app (`bastias1/keytoheavensgate-video-web`, `docs/adr/0004-front-page-outside-the-app.md`). In short, a shared Vercel project would serve the app on the bare domain too.

Reference for the eye and mood: a giant almond eye ringed by bands, floating in white cloud, with thick folded white lids (shared in the design conversation, 2026-12-02). We take its eye, its lids and its haze, and drop its cliff, figure, copper edges and eye-covered bands.

## Where it lives

- Repo `bastias1/keytoheavensgate-front-page` (private), branch `main`.
- Next.js 16, its own Vercel project, domain `keytoheavensgate.me` only. No redirects, no other routes.
- Cloudflare DNS: an A record for the bare domain pointing to Vercel, DNS-only, as `videos.` is.

## Scene (`src/scene/`, one three.js canvas)

- **Clouds** (`clouds.ts`): the viewer is inside the clouds. Five layers of soft white cloud swell outward past the viewer; the video site's blue shows through the gaps. Background only, never the focus.
- **Eye** (`eye.ts`):
  - Lids: one thin lid above and one below, each a finely tessellated crescent of pale skin lying on the eyeball's own surface (so turning the eye never opens a gap, and no long flat triangles show), with a pink wet rim, a dark lash line on the upper edge and fine pores. Their thickness is tunable. The ball is cut away outside the lids, so the eye is an almond in the sky.
  - Eyeball: veined sclera, a fibrous blue iris seen through a bulging cornea (it shifts slightly with the view), a pupil the iris fades into, wet highlights, a lid shadow and pink corners drawn in the shader.
  - Follows the cursor (the ball turns more than the lids); on touch it looks toward the last tap; after 3 s idle it drifts on its own.
- **Bands** (`bands.ts`): five white bands with no edges, each tilted on its own axis and turning at its own speed; the tilt also drifts round the eye. Both faces carry a **Whisper**, carved in (a bump map) and filled with near-black ink on the outside, plain ink on the inside. The outside's lines include the band's own phrase: lines that change into one another, symbol by symbol, sweeping from the start of the line to its end, each band out of step with the others.
- **Warp** (`warp.ts`): lensing like a black hole's, with one rendering pass and no layers. What lies behind the eye is deflected toward it, so the sky swells away from the eye, strongest near it and fading as 1/distance, with a slow pulse. The bands bend in their vertices, weighted by how far behind the eye (world z -0.6 to 0.6) each vertex lies, so a band crossing the eye bends smoothly and never breaks; the clouds look up where pushed content lands. The eye and anything in front of z 0.6 are never moved. Both use `lensPush`. A separate depth-cut and a two-layer version were tried first and left ghost bands and visible band ends. Strength 1; tune it.
- **Shadows**: soft shadows from one sun light between the lids and the bands. The eyeball's own shader draws its lid shadow instead.
- **Tuning** (`panel.ts`, `tune.ts`): `?tune` in `next dev` opens sliders for band count, spin, drift, Whisper speed, eye shine, lid thickness, warp strength, a colour-fringe toggle and strength, and cloud density, and a "copy settings" button that copies the values as JSON. `lil-gui` is a devDependency and is imported only in dev; the production bundle does not contain it.
- **Without WebGL** (or a software renderer, refused via `failIfMajorPerformanceCaveat`): `public/still.webp`, a frame of the scene, over a CSS gradient. It also shows while the scene loads.

## Title (`src/components/title.tsx`)

- Small "Heavensgate", top left, in Instrument Sans (the taste skill's type pick). Nothing else is on the page.
- Loop: types in Gate Script (1 s), each symbol flickers into the readable letter left to right (0.8 s), holds 4 s, deletes (0.6 s), pauses 1.5 s, repeats.

## Gate Script (`scripts/build-gate-script.mjs` → `public/fonts/gate-script.otf`)

- Hand-drawn rune-like symbols on a 4×6 grid, straight strokes and some curves (C, O, Q, R, S, V, W, 0). One symbol per letter; both cases share it. Also 0–9 and `. , : ; ! ? - ' "`. Approved by the user.
- The script turns strokes into outlines, merges each symbol into one outline (overlaps leave specks otherwise), writes the `.otf`, and checks that every character has a symbol.
- The same font draws the title, the band carvings and the lid scribbles.

## Reduced motion and accessibility

- `prefers-reduced-motion`: bands, clouds and the title stop (the title shows the readable word); the eye still follows the cursor.
- The canvas is `aria-hidden`. The `h1` carries `aria-label="Heavensgate"`. Title and description are set in `src/app/layout.tsx`.

## Open

- The band phrases (`PHRASES` and the Whisper lines `WHISPERS` in `src/scene/bands.ts`) still need the user's approval. The current drafts: paraphrases of Ezekiel 1, "a wheel within a wheel", "nothing passes the gate unseen", "key to heavens gate".
- Vercel project and the Cloudflare record are not set up yet.
- Reduced motion is in the code but untested.
- The taste skill's checks need Chrome or Edge; neither is installed on the dev machine.
