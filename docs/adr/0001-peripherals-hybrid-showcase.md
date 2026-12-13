# Hybrid 2D-grid and on-demand 3D stage for the Peripherals Page

Superseded by [0002 — One renderer for the Peripherals Page](0002-peripherals-shared-renderer.md).

The **Peripherals Page** (`/peripherals`) showcases 5–25 personal **Peripherals** from a static repo-committed manifest (`src/data/peripherals.ts` + `public/peripherals/`), always requiring a 2D `image` for the grid while mounting a single Three.js `.glb` viewer on demand inside the detail view when a `model` is provided. This delivers interactive 3D inspection without blocking gear that lacks a 3D model, avoids browser WebGL context limits and touch-scroll conflicts in the grid, and keeps the site zero-backend on Vercel.

## Considered Options

- **Live 3D canvases on every grid card**: Rejected because rendering 5–25 simultaneous WebGL contexts hits browser context limits (especially on mobile), slows initial paint, and makes drag-to-orbit fight vertical touch scrolling.
- **3D-only (`.glb` required)**: Rejected because clean 3D models are not available for every peripheral, which would block adding real gear to the page.
- **CMS / database + admin upload UI**: Rejected to avoid introducing auth, storage, and database infrastructure into a static showcase of 5–25 infrequently updated items.

## Consequences

- Every **Peripheral** must supply a 2D `image` even when a `.glb` `model` exists; the image serves as both the grid visual, the loading poster before WebGL crossfade, and the fallback when WebGL is unavailable.
- At most one WebGL context is active on `/peripherals` at a time (inside the open detail modal/sheet).
- Adding or editing peripherals is a git commit + deploy rather than an in-browser admin flow.
