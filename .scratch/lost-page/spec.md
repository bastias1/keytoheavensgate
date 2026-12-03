# Lost Page

Status: built 2026-12-03; open items at the bottom

The **Lost Page** (see `GLOSSARY.md`): what any address other than `/` shows. It's the Front Page's scene with the **Query** in place of the Eye, and Bands carved with lines about being lost.

## Where it lives

- `src/app/not-found.tsx`, inside the one root layout. Next answers unmatched URLs with it and a 404 status. Not `global-not-found` (experimental, and only needed with several root layouts).
- It isn't a new route, so the "no routes beyond `/`" rule holds.

## Title

- Same as the Front Page: "Heavensgate", same loop, `aria-label="Heavensgate"`. On this page it links to `/`.
- Tab title "Not found · Heavensgate". A screen-reader-only "Page not found".

## Query (two versions, to test)

`?tune` has a Query switch: **solid** or **eye**, starting on solid, and a **text** switch: **?** or **404**. Both come from one set of strokes (`glyph` in `src/scene/query.ts`): "?" is a curved hook, stem and dot; "404" is straight-stroked fours round an oval nought. Any other text would need a font's outlines (the page only has Instrument Sans as WOFF2, which nothing installed can read), so it isn't offered. Once the user picks one, the other is deleted, code and all.

- **Solid**: the strokes as tubes with rounded ends and balls for dots, matte white like the Bands, casting and receiving soft shadows. It turns toward the cursor exactly as the lids do, drifts after 3 s idle, and rocks slowly back and forth as if puzzled. It doesn't blink. Under reduced motion it only follows the cursor. `?tune`: size, thickness, curve, colour.
- **Eye**: the Front Page's Eye with the strokes drawn dark across the round iris as its pupil (a mask texture, shrunk to fit inside the iris), upright as the Eye turns. `?tune`: the pupil's colour. Everything else is the Eye as it is, blinking and following the cursor included.
- Both: the Halo behind it and the sky bending around it, as on the Front Page.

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

- Pick solid or eye, then delete the other (`query.ts` or the `uQuery` pupil in `eye.ts`, the `lost` flag of `createEye`, the switch in `tune.ts`/`panel.ts`) and retake `still-lost.webp`. The current one shows solid.
- The solid "?" is pale against the Halo: tune the Halo or its look before picking.
- The Band lines still need the user's approval.
