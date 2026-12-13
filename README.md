<p align="center">
  <img src="docs/images/front-page.png" alt="keytoheavensgate Front Page featuring the 3D Ophanim, title, and Gate Script Menu" width="100%" />
</p>

<p align="center">
  The public Front Page of <a href="https://keytoheavensgate.me">keytoheavensgate.me</a> — an interactive 3D artwork and entry point to Heavensgate.
</p>

---

## Overview

A minimal, mostly wordless front-end serving as the bare domain for Heavensgate.

- **Interactive 3D Ophanim:** Turning Bands inscribed with **Gate Script** orbit a central **Eye** whose **Pupil** tracks the cursor across the screen.
- **Gate Script Menu:** Torn black **Strips** sit at rest in Gate Script and turn readable on hover, leveling their corresponding Band and leading out to other destinations.
- **Lost Page:** Any unbuilt or unknown address on the domain opens the **Lost Page**, replacing the Eye with the **Query** ("NOT FOUND") while keeping the Menu and a title that returns to the Front Page.

Built with Next.js, Three.js, React, Tailwind CSS, and TypeScript. Domain vocabulary is documented in [GLOSSARY.md](GLOSSARY.md).

---

## Peripherals Page

At `/peripherals`, images of the Peripherals travel in openings in the Ophanim’s outer bands. Hover or focus an image or its matching index entry to slow the bands and bring the image into the light at the center. Select it to read its Spec Sheet, use the arrow keys to browse, and press Escape to return.

Put transparent cutouts in `public/peripherals/` and list them in `src/data/peripherals.ts`. The Spec Sheet reuses the orbit `image` unless a separate `sheetImage` is provided. Only the Ophanim uses WebGL; it falls back to a still image when WebGL is unavailable.

Start a `notes` line with `*` for bullets. For example, `notes: "* Eartips: NICEHCK C03 * Cable: NICEHCK"` and `notes: "* Eartips: NICEHCK C03\n* Cable: NICEHCK"` produce the same two-item list. Unmarked lines stay as paragraphs.

Run `npm run dev` and open `/peripherals?tune` to adjust orbital speed and image size. **Copy settings** exports JSON; reloading resets the controls.

In development, use the prototype selector to compare the default **B · Inlaid bands** with **A · Celestial orbit**, or open `/peripherals?orbit` to see A without controls.

### Peripheral image sources

The local WebPs are cutouts from supplied images and product listings. Check reuse permissions for third-party images before publishing.

- HTX Ultra 8K: supplied top view in orbit and angled view on the Spec Sheet.
- AE64 Max: supplied overhead (`20261212_233355.jpg`) and angled (`20261212_233227.jpg`) photos.
- MADE68 Pro Elements Edition (Air): supplied `image.png`, top view in orbit and both views on the Spec Sheet.
- SP-005 Miku-OS: [Mercari listing m70010658477](https://jp.mercari.com/item/m70010658477), first photo, cropped and perspective-corrected.
- Elite5 Noctis: [AimGears](https://aimgears.com/products/elite5-noctis), overhead product image.
- Blossoms: [TimeEar](https://timeear.com/cdn/shop/files/01_ea1edb47-5971-41a2-b6a8-b416da6a8b64.jpg?v=1741240078), black and gold pair.

## Related Repositories

- **[`bastias1/keytoheavensgate-videos`](https://github.com/bastias1/keytoheavensgate-videos)** — The private video-sharing web service ([`videos.keytoheavensgate.me`](https://videos.keytoheavensgate.me)) for uploading short Videos and sharing unlisted Share Links that play inline in Discord.
- **[`bastias1/keytoheavensgate-video-desktop`](https://github.com/bastias1/keytoheavensgate-video-desktop)** — The companion Windows Desktop App that adds **Send to keytoheavensgate** to the Windows right-click menu.
