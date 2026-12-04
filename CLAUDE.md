@AGENTS.md

## What this is

The Front Page of Heavensgate: one wordless 3D page at `keytoheavensgate.me`. The design, what is built and what is still open are in `.scratch/front-page/spec.md`. Terms are in `GLOSSARY.md`. Specs live as markdown under `.scratch/<feature>/`.

## Development

- `npm run dev`; the preview config in `.claude/launch.json` serves it on port 3100.
- If a change doesn't show up in dev (seen with CSS), stop the server, delete `.next`, and start it again.
- `node scripts/build-gate-script.mjs` rebuilds `public/fonts/gate-script.otf`. Run it after changing a symbol in its `GLYPHS` table. Browsers cache the font hard, so reload it bypassing the cache.
- `node scripts/build-icon.mjs` rebuilds the one-colour symbol (the eye with a star pupil in front of two rings): `src/app/icon.svg`, the site icon (black, white in dark mode), and `brand/icon-black.svg`, `brand/icon-white.svg`.
- `node scripts/build-query-font.mjs` rebuilds `public/fonts/query-font.json`, the Lost Page Query's font, from `scripts/fonts/InstrumentSans.ttf`.
- The scene is in `src/scene/`: `index.ts` (renderer, lights, cursor, loop), `frame.ts` (render targets and pass order: sky, scene, warp), `clouds.ts`, `eye.ts`, `bands.ts`, `warp.ts`. Custom shaders output linear colour (`pow(col, 2.2)`); the warp pass converts to sRGB.
- After a visible change to the scene, refresh `public/still.webp`, the fallback and loading image. It's a 1600×1000 frame of the canvas: grab it with `canvas.toBlob` inside a `requestAnimationFrame` callback (the drawing buffer is cleared after each frame), and save it through a temporary dev-only route, deleted afterwards.

## Rules

- No visible text except the title. No routes beyond `/` until the user asks.
- Add a package only after judging three.js and the installed ones can't do the job, and say why in the commit.
