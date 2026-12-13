@AGENTS.md

## What this is

The Front Page of Heavensgate: one wordless 3D page at `keytoheavensgate.me`. The design, what is built and what is still open are in `.scratch/front-page/spec.md`. Terms are in `GLOSSARY.md`. Specs live as markdown under `.scratch/<feature>/`.

## Development

- `npm run dev`; the preview config in `.claude/launch.json` serves it on port 3100.
- If a change doesn't show up in dev (seen with CSS), stop the server, delete `.next`, and start it again.
- The brand (logo, fonts, brand CSS, the style guide `STYLE.md`) lives in `D:\Code\keytoheavensgate-brand`, the master. `npm run sync-brand` (it runs before `dev` and `build`) copies what this site loads: `src/app/icon.svg`, `src/app/brand.css`, `public/fonts/gate-script.woff2`, `query-font.json`, `query-gate.json`. Never edit those copies; change the brand there, sync, and commit the copies (Vercel has no brand folder, so it builds from the committed ones).
- The generators are in the brand folder too (`scripts/build-gate-script.mjs`, `build-icon.mjs`, `build-query-font.mjs`; `STYLE.md` says when to run each). Browsers cache the Gate Script font hard, so reload it bypassing the cache.
- The scene is in `src/scene/`: `index.ts` (renderer, lights, cursor, loop), `eye.ts`, `bands.ts`, and, dev-only (`tuning()` in `tune.ts`), `frame.ts` (render targets and pass order: sky, scene, output) and `clouds.ts`. Custom shaders output linear colour (`pow(col, 2.2)`); the output pass converts to sRGB (the page itself has no output pass; three's own materials convert as they draw).
- After a visible change to the scene, refresh `public/still.webp`, the fallback and loading image. It's a 1600×1000 frame of the canvas: grab it with `canvas.toBlob` inside a `requestAnimationFrame` callback (the drawing buffer is cleared after each frame), and save it through a temporary dev-only route, deleted afterwards.

## Rules

- No visible text except the title and the Menu. No routes beyond `/` until the user asks (the Menu's unbuilt destinations show the Lost Page).
- Add a package only after judging three.js and the installed ones can't do the job, and say why in the commit.

## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues for `bastias1/keytoheavensgate` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`GLOSSARY.md` and `docs/adr/` at the repo root). See `docs/agents/domain.md`.
