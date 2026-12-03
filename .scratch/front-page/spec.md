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
  - Lids: three thick, soft-edged folds per lid, stepping back and out, meeting in a crease at the pointed corners. Matte white with a cloth sheen, faint Gate Script scribbles.
  - Eyeball: veined sclera, a fibrous blue iris seen through a bulging cornea (it shifts slightly with the view), a pupil the iris fades into, wet highlights, a lid shadow and pink corners drawn in the shader.
  - Follows the cursor (the ball turns more than the lids); on touch it looks toward the last tap; after 3 s idle it drifts on its own.
- **Bands** (`bands.ts`): five white bands with no edges, each tilted on its own axis and turning at its own speed. Each carries one phrase in Gate Script, carved in (a bump map) and filled with near-black ink.
- **Warp** (`warp.ts`): a final pass bends the rendered scene in a ring around the eye, with a slight colour fringe and a slow pulse running outward. Subtle.
- **Shadows**: soft shadows from one sun light between the lid folds and the bands. The eyeball's own shader draws its lid shadow instead.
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

- The band phrases (`PHRASES` in `src/scene/bands.ts`) still need the user's approval. The current drafts: two paraphrases of Ezekiel 1, "a wheel within a wheel", "nothing passes the gate unseen", "key to heavens gate".
- Vercel project and the Cloudflare record are not set up yet.
- Reduced motion is in the code but untested.
- The taste skill's checks need Chrome or Edge; neither is installed on the dev machine.
