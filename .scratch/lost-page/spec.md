# Lost Page

Status: built 2026-12-03; open items at the bottom

The **Lost Page** (see `GLOSSARY.md`): what any address other than `/` shows. It's the Front Page's scene with the **Query** in place of the Eye, and Bands carved with lines about being lost.

## Where it lives

- `src/app/not-found.tsx`, inside the one root layout. Next answers unmatched URLs with it and a 404 status. Not `global-not-found` (experimental, and only needed with several root layouts).
- It isn't a new route, so the "no routes beyond `/`" rule holds.

## Title

- Same as the Front Page: "Heavensgate", same loop, `aria-label="Heavensgate"`. On this page it links to `/`.
- Tab title "Not found · Heavensgate". A screen-reader-only "Page not found".

## Query

Solid letters where the Eye would be: **404** by default, any text typed into `?tune`. They're Instrument Sans at the title's weight (500), extruded with bevelled edges (three's `TextGeometry`). The page only has the font as WOFF2, which nothing installed can read, so `scripts/fonts/InstrumentSans.ttf` (OFL, from github.com/google/fonts, licence beside it) is converted by `node scripts/build-query-font.mjs` into `public/fonts/query-font.json` (printable ASCII), which only the Lost Page loads. (Before that: hand-built tube strokes for "?" and "404", and an eye version with the sign as its pupil; both dropped 2026-12-03.)

- The letters cast and receive soft shadows. It turns toward the cursor exactly as the lids do, drifts after 3 s idle, and rocks slowly back and forth as if puzzled. Under reduced motion it only follows the cursor.
- Shine: a glossy, clear-lacquered metal that mirrors the sky, and a glint: a soft diagonal band of light, in the Whisper glow's colour, sweeping across it every few seconds (it stops under reduced motion).
- `?tune`: text, size, depth, bevel, colour, metal, roughness, lacquer, glint (toggle, strength, how often).
- The Halo stays behind it and the sky bends around it, as on the Front Page.

## Bands

Same Bands and Whisper glow as the Front Page, with their own lines, and one difference: each line turns readable. It comes in as Gate Script, its symbols turn into readable letters (Instrument Sans, each centred where its symbol stood) left to right, it holds, then the next line comes in as Gate Script over it, symbol by symbol, and turns readable in its turn. The glow trails both changes. Timing in `src/scene/lines.ts`, checked by `npm test`. The Front Page's Bands stay Gate Script. Drafts, waiting for the user's approval:

| Phrase | Whispers |
|---|---|
| 404 not found | 404 · not found · nothing here · the page is gone |
| ??? | ??? · where · lost? · ? ? ? |
| this path was never carved | no wheel turns here · the eye found nothing · an empty room in the sky · a door that opens on cloud |
| the gate does not know this address | you took a wrong turn · the road ends in cloud · turn back · the way is behind you |
| what were you looking for | what did you seek · it was never here · or it was moved · 404 404 404 |

## Still

`public/still-lost.webp`: the Lost Page's fallback and loading image, a 1600×1000 frame taken the same way as `still.webp`. `data-lost` on the page swaps it in for the body's `still.webp` (`globals.css`), so the Eye never shows there.

## Open

- The flat letter faces mirror one bright patch of sky, so in the default white the 404 is pale against the Halo; a colour (gold reads well) or less metal helps. `still-lost.webp` shows the defaults: retake it once the look is tuned.
- The Band lines still need the user's approval.
