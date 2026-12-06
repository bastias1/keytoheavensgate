# Menu

Status: the Menu and the Band echo built (#14; the echo redesigned 2026-12-05); the way through is H, the torn-tape slash, and the arrival its tapes pulling away (#15, both chosen 2026-12-06)

The **Menu** and its **Strips** (see `GLOSSARY.md`): the Front Page's way in to the other pages, in the look of a video game menu. Reference: a game settings menu of torn black tape strips with white words, the chosen one red with an "A" badge (shared 2026-12-05).

## Decisions

- **Place**: a column of Strips under the title, on the left. Desktop only for now: below 768 px wide or on touch screens (`(pointer: coarse)`) the Menu is hidden and the page is as before. Phones get their own pass later.
- **Strips**: HTML over the canvas, not 3D. Black (the Bands' colour), white ink, ragged torn ends (clip-path), left-aligned, varied lengths, each tilted a little (about ±1.5°). Uppercase.
- **Labels** (placeholders, to be renamed): VIDEOS, ARCHIVE, ABOUT, CONTACT. VIDEOS goes to the video app (`videos.`, same tab); the rest go to addresses that show the Lost Page until they are built.
- **At rest** a Strip reads in Gate Script. **Pointed at** (hover, or keyboard focus) it turns readable with the title's flicker, left to right, faster (about 0.3 s), slides right about 8 px and shows a small four-pointed star (the Pupil's shape) at its end.
- **Touch** (for the later phone pass): the first tap selects, the second follows.
- **Band echo** (redesigned 2026-12-05): each Strip has its own Band (for now one Band per word; more words than Bands will need assigning). The Bands keep their changing lines. While a Strip is pointed at, its Band swings level through the Eye's middle, keeps spinning so the word runs past, rocks there gently (a slow wave), and its outside sweeps from its line into the word, readable, with the Whisper glow; the other Bands keep turning. It swings back quickly (0.3 s), 0.2 s after the Menu is left. The Lost Page shows four outer Bands (no inner ones), one per word.
- **The Eye** looks at a Strip focused from the keyboard, as it looks at the cursor.
- **The Lost Page** carries the same Menu.
- **Reduced motion**: the reveal is instant, the Band is level and its word readable at once, and a click goes straight on with no animation.
- **No sound** for now; maybe later.

## Choosing a Strip: the way through

**Chosen 2026-12-06: H, the torn-tape slash**, dark: three ragged black tapes slam across the screen, the middle one carrying the Strip's word, and end in black; then the page goes. 1.15 s.

The first candidates, still behind a switch in `?tune` with E to L (`.scratch/transitions/research.md`); the chosen Strip snaps forward and the others peel off the edge under each:

- **A. Through the gate**: the Bands stop and swing flat to face the viewer, concentric like a tunnel; the Pupil flares, the camera dives through the Eye, white-out.
- **B. The Eye shuts**: the Bands spin up and collapse into the Eye, which blinks shut; black.
- **D. The word takes over**: one rolling glow carries the word across every Band, everything flares in the Whisper glow, then white.

## The arrival

**Chosen 2026-12-06: the tapes pull away.** The page the slash leads to opens covered in black; once its scene draws, the three tapes go on the way they came in (the upper one left, the lower and then the middle one right), 0.7 s in all. Only after the slash: a typed address, back, forward, a reload or the title's link show the page as normal. If the scene hasn't started after 3 s, the tapes leave anyway. The video app (another repo) opens as it always has for now.

## Prototype

In `next dev` with `?tune` or `?menu` the way through plays, then rewinds; a `?tune` toggle "go after" navigates instead.

## Open

- The arrival in the video app.
- The real labels and pages.
- Phones.
