# Front Page

Status: built; open items at the bottom

The **Front Page** (see `GLOSSARY.md`) at `keytoheavensgate.me`: an artwork, not part of the app. Why it has its own repo and Vercel project: ADR 0004 in the video app (`bastias1/keytoheavensgate-video-web`, `docs/adr/0004-front-page-outside-the-app.md`). In short, a shared Vercel project would serve the app on the bare domain too.

Reference for the eye and mood: a giant almond eye ringed by bands, floating in white cloud, with thick folded white lids (shared in the design conversation, 2026-12-02). We took its eye, its lids and its haze, and dropped its cliff, figure, copper edges and eye-covered bands. Since 2026-12-05 the Eye is the Heavensgate symbol's flat almond instead (the minimalist pass: the realistic eye and the warp were dropped as too complex).

## Where it lives

- Repo `bastias1/keytoheavensgate-front-page` (private), branch `main`.
- Next.js 16, its own Vercel project, domain `keytoheavensgate.me` only. No redirects, no other routes. Every other address shows the Lost Page (`.scratch/lost-page/spec.md`).
- Cloudflare DNS: an A record for the bare domain pointing to Vercel, DNS-only, as `videos.` is.

## Scene (`src/scene/`, one three.js canvas)

- **Clouds** (`clouds.ts`): the viewer is inside the clouds. Five layers of soft white cloud swell outward past the viewer; the video site's blue shows through the gaps. Background only, never the focus. They can be turned off (`cloudsOn`), and are by default: the sky is then one colour, white by default (`background`). Drawn at half resolution into their own target (`frame.ts`, which also runs the scene's target and the final pass to sRGB), and shown as the scene's background, so the Halo still adds onto them.
- **Eye** (`eye.ts`): a flat almond facing the viewer, in one colour (near-black, the Band ink, `eyeColor`), drawn like the Heavensgate symbol: its almond (rounded tips) and star are copied by hand from `icon.svg` and drawn into mask textures on one plane (`alphaMap`, smoothed by alpha to coverage where there is MSAA). The symbol's two crescents are left out: the Bands are them. It casts and receives shadows.
  - **Pupil**: the symbol's four-pointed star, painted on the almond in its own colour (white, `pupilColor`). (A hole showing the sky through it was tried first, 2026-12-05.) It slides inside the almond toward the cursor, kept within an ellipse so it stays inside; the almond itself turns a little toward it too, as the old lids did (`eyeTurn`, 0 keeps it still). On touch it looks toward the last tap; after 3 s idle it drifts on its own.
  - Blinks (`blink.ts`): at random, about 4 a minute by default, now and then twice in a row; a blink takes 0.25 s, shutting fast and opening slower. The almond's top and bottom close to a thin line a little below the centre (the Pupil squashes with it). No blinking under reduced motion. `npm test` checks the timing.
  - Until 2026-12-05 it was a realistic eyeball between thin skin lids (veins, iris, cornea, wet highlights, lid-edge blur); dropped as too complex.
- **Halo** (`eye.ts`): soft light behind the Eye, wider than tall, breathing slowly, in the Whisper glow's colour (`glowColor`). It neither turns nor casts a shadow. Off by default since 2026-12-05 (it vanishes on a white sky anyway).
- **Bands** (`bands.ts`): two groups of bands with no edges, black by default (`bandColor`): up to five outer bands (two show by default), and an inner group of up to three close to the Eye (two show), built at half the outer radii and 0.8 of their width, shown at 0.65 (so the symbols keep their shape), tilted and turning their own ways and carrying other lines than the outer bands beside them. Each band is given one of the Menu's words, a word to a band: the two outer bands VIDEOS and ARCHIVE, the two inner ones ABOUT and CONTACT (more bands than words repeat them; more words than bands will need assigning). Each band is tilted on its own axis and turning at its own speed; the tilt also drifts round the eye. Both faces carry a **Whisper**, carved in (a bump map, flipped when the ink is lighter than the band so it stays carved) and filled with ink, white by default (`inkColor`). The outside's lines include the band's own phrase: lines that change into one another, symbol by symbol, sweeping from the start of the line to its end, each band out of step with the others. Each symbol glows (white by default) as the change reaches it and cools over the next few symbols, a spark running along the line: a half-size glow texture used as the face's emissive map, redrawn only as the change moves on.
- **Warp**: lensing round the Eye, bending the sky and the Bands, with an optional colour fringe. Dropped 2026-12-05 in the minimalist pass; the final pass now only converts to sRGB.
- **Shadows**: soft shadows from one sun light between the Eye and the bands. Off by default since 2026-12-05 (`shadowsOn`): the shadow map is a second render of the scene each frame, and on black bands and a near-black almond they barely showed.
- **Dev-only features**: the page itself builds only the Bands it shows and draws straight to the canvas. The clouds, Halo, shadows, the Query's glint, `frame.ts`'s targets, the other ways through and the panel run only in `next dev` with `?tune` or `?menu` (`tuning()` in `tune.ts`); production builds leave out all but a few lines of the other ways in `menu.tsx` and `title.tsx`. Turning one on for the page means adding it to the `!isDev` paths as well as changing its default.
- **Tuning** (`panel.ts`, `tune.ts`): `?tune` in `next dev` opens sliders, grouped as bands, eye and sky: outer band count, size and width, the inner group (toggle, count, size, width), the Bands' colour and their text's colour, spin, drift, Whisper speed, the Whisper glow (toggle, strength, trail, colour), the Halo (toggle, strength, size), the Eye's colour, the Pupil's colour, size and travel, how far the almond turns, blinking (toggle, rate), and the sky (clouds toggle, background colour, cloud cover, a shadows toggle); a quality folder (below); and a "copy settings" button that copies the values, the quality tier's included, as JSON. `lil-gui` is a devDependency and is imported only in dev; the production bundle does not contain it.
- **Quality tier** (`quality.ts`): how much the scene asks of the GPU. Frames are drawn at most every 12 ms (about 80 fps), so 120 and 144 Hz screens draw half as often. Without clouds the sky target is skipped and the scene clears to the background colour. Two tiers: *full*, the look it was tuned at, and *light* for touch screens (`(pointer: coarse)`, so tablets too): pixel density cap 1.25 instead of 1.5, no MSAA instead of 4×, a 1024² shadow map instead of 2048² (its blur radius halved with it, so the shadows stay as soft), 4 cloud noise octaves instead of 5, 128 band segments instead of 256, Whisper textures at most 2048 wide instead of 4096 (inner faces half that), anisotropy 4 instead of 8. `?tier=full|light` forces one, in production too; other values are ignored. The Query's letters are left out (a few small meshes). A watchdog, on both tiers, waits 2 s, then averages frame time over 2 s windows; above 25 ms (under 40 fps) it lowers the pixel density a step (1.5, 1.25, 1, 0.75 the floor), and never raises it again, so the picture never flickers between sharp and soft. An iPhone in Low Power Mode (30 fps) steps down too, which is fine for a phone saving battery. In `?tune` the quality folder has the tier (it restarts the scene), the watchdog toggle, the density drawn at now, and the tier's values: density cap, octaves and sky scale (the sky's resolution as a share of the canvas's, 0.5 on both tiers) act at once, the rest restart the scene on release (a new canvas and WebGL context). `npm test` checks the tier choice and the watchdog.
- **Without WebGL** (or a software renderer, refused via `failIfMajorPerformanceCaveat`): `public/still.webp`, a frame of the scene, over white (the plain sky). It also shows while the scene loads.

## Title (`src/components/title.tsx`)

- Small "keytoheavensgate", top left, in Instrument Sans (the taste skill's type pick). The only other words are the Menu's.
- Loop: types in Gate Script (1 s), each symbol flickers into the readable letter left to right (0.8 s), holds 4 s, deletes (0.6 s), pauses 1.5 s, repeats.

## Menu (`src/components/menu.tsx`; design in `.scratch/menu/spec.md`)

- A `nav` of four links (one per Strip) (placeholders: VIDEOS to the video app, ARCHIVE, ABOUT and CONTACT to the Lost Page until built) under the title, on the left, on the Front Page and the Lost Page. Hidden below 768 px wide and on touch screens.
- Each Strip reads in Gate Script; pointed at (hover or keyboard focus) it turns readable left to right in 0.3 s, slides right and shows the star; its Band (`echo.ts`) swings level through the middle in 0.6 s, slow, fast, slow (its speed a bell curve, peaking at three times its average, `echoEase`), still spinning so its word runs past, rocks there gently, and its outside sweeps from its line into the word, readable, with the Whisper glow, while the others keep turning; 0.2 s after the Menu is left it swings back in 0.3 s. `?tune` has the swing and swing-back times, the ease, the wave and the return wait. The Lost Page shows four outer Bands and no inner ones, so every word has a Band there too. The Eye looks at a Strip focused from the keyboard.
- Screen readers read each link by its name (`aria-label`), not the Gate Script.
- A click plays the way through, H, the torn-tape slash (1.15 s, ending black), then goes to the link's page; if that hasn't come 8 s later (a stopped load), the page comes back. The page it leads to opens under the same black tapes, which pull away in 0.7 s once the scene draws (`Arrival`: the Menu leaves the path in `sessionStorage`, a script in `layout.tsx` reads it before the first paint and sets `data-arrival` on `<html>`, and `globals.css` does the rest). Under reduced motion, or opened in a new tab or window, the link goes straight there. The other ways play only in `next dev` with `?tune` (its "way through" folder), where the way rewinds unless "go after" is on, and the arrival has a toggle, a duration and a "play arrival" button.

## Gate Script (generated in the brand folder: `scripts/build-gate-script.mjs` → `fonts/gate-script.woff2`; the site copies it to `public/fonts/`)

- Hand-drawn rune-like symbols on a 4×6 grid, straight strokes and some curves (C, O, Q, R, S, V, W, 0). One symbol per letter; both cases share it. Also 0–9 and `. , : ; ! ? - ' "`. Approved by the user.
- The script turns strokes into outlines, merges each symbol into one outline (overlaps leave specks otherwise), writes the font as WOFF2 (via Python fontTools), and checks that every character has a symbol.
- The same font draws the title and the band carvings.

## Reduced motion and accessibility

- `prefers-reduced-motion`: bands, clouds and the title stop (the title shows the readable word); the eye still follows the cursor, but doesn't drift on its own when idle.
- Reduced motion: a pointed-at Strip is readable at once and stays in place, and its Band is level and its word readable at once.
- The canvas is `aria-hidden`. The `h1` carries `aria-label="keytoheavensgate"`. Title and description are set in `src/app/layout.tsx`.

## Open

- Defaults in `tune.ts` are the user's tuned values (2026-12-06): two outer and two inner Bands, black with white text, no clouds on white, no Halo, a white Pupil at 0.8. `still.webp` and `still-lost.webp` show this look.
- The Lost Page's Query is near-black (the Eye's colour) since 2026-12-05, so it reads on the white sky.
- Parked ideas for the empty space round the Eye: a tight ring of floating Gate Script just outside the almond; small motes of light drifting toward it.
- The band phrases (`PHRASES` and the Whisper lines `WHISPERS` in `src/scene/bands.ts`) still need the user's approval. The current drafts: paraphrases of Ezekiel 1, "a wheel within a wheel", "nothing passes the gate unseen", "key to heavens gate".
- Vercel project and the Cloudflare record are not set up yet.
- Reduced motion is in the code but untested.
- The taste skill's checks need Chrome or Edge; neither is installed on the dev machine.
