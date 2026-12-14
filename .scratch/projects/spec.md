# Projects Page Spec

Canonical terms live in `GLOSSARY.md` (**Projects Page**, **Project**, **Menu**, **Strip**, **Band**, **Arrival**, **Gate Script**). Architectural rationale lives in `docs/adr/0003-projects-editorial-static-showcase.md`.

## Goal

Replace the Front Page's `VIDEOS` **Strip** with `PROJECTS`, routing to a new `/projects` **Projects Page** that showcases three software **Projects** on a Heavensgate editorial sky/clouds stage.

## Navigation & Front Page Integration

- Replace `WORDS[0]` in `src/scene/echo.ts` from `"videos"` to `"projects"`.
- Update the first **Strip** in `src/components/menu.tsx` to label `PROJECTS` and `href: "/projects"`.
- Extend client-side prefetch and `router.push()` handling in `src/components/menu.tsx` to include `/projects` (playing the torn-tape **Arrival** transition).
- Update dev preview special-casing in `src/scene/panel.ts` (remove stale `"VIDEOS"` external URL override).
- Leave `/videos` unhandled (shows the **Lost Page**). Keep existing Front Page **Menu** desktop/mobile visibility rules unchanged; `/projects` itself is fully responsive on mobile and portrait viewports.
- `/projects` renders `Title` (`home` prop) for transition-aware return to `/` and calls `arrive()` once ready (including error/fallback paths).

## Data Architecture (Pure Static)

- `src/data/projects.ts`: Repo-committed manifest of the 3 **Projects** in order:
  1. **keytoheavensgate Videos** (`slug: "videos"`)
     - Category/status: `Web Platform · Invite-only`
     - Links: Live (`https://videos.keytoheavensgate.me`, clearly noted as invite-only for uploads) + GitHub (`https://github.com/bastias1/keytoheavensgate-videos`)
     - Visuals: Optimized local `.webp` copies from `D:\Code\keytoheavensgate-video-web\docs\images\` (`share-page`, `your-videos`, `admin`)
  2. **keytoheavensgate Desktop** (`slug: "desktop"`)
     - Category/status: `Desktop Companion · Windows x64 · v0.2.0`
     - Companion note referencing **keytoheavensgate Videos** (pairs with an invited account)
     - Links: Direct Windows x64 installer (`https://videos-cdn.keytoheavensgate.me/desktop/Heavensgate-Setup-0.2.0.exe`, explicitly labeled Windows x64 v0.2.0) + GitHub (`https://github.com/bastias1/keytoheavensgate-video-desktop`)
     - Visuals: Optimized local `.webp` copies from `D:\Code\keytoheavensgate-video-desktop\docs\images\` (`send-window`, `validation`, `account-window`)
  3. **Sunwalk** (`slug: "sunwalk"`)
     - Category/status: `Multi-tenant SaaS · Live`
     - Links: Live (`https://www.sunwalk.app`) + GitHub (`https://github.com/bastias1/sunwalk`)
     - Visuals: 2–3 clean local `.webp` screenshots captured from Sunwalk's public UI / fictional `pantallas.tsx` previews (zero real customer data, no unauthorized metrics/testimonials; authentic Spanish UI inside screenshots)
- `src/lib/projects.ts` + `src/lib/projects.test.ts`: Deep typed domain module validating manifest invariants, slug lookup, default selection, wrapped next/prev navigation, and URL query resolution (`?project=<slug>`).

## Editorial Layout & Interaction

- **Stage**: Shared Heavensgate sky gradient + `clouds.webp` backdrop, Instrument Sans typography, subtle torn-black label accents and restrained **Gate Script** hover touches (all essential titles, copy, and links remain immediately readable).
- **Desktop**: Split index + live editorial stage inside a 100dvh container (with controlled internal scroll where needed since root `body` is `overflow-hidden`):
  - Left column: `Title home`, `PROJECTS` heading, keyboard-navigable index of the 3 **Projects** (01 / 02 / 03).
  - Right stage: Selected **Project**'s framed UI preview with a minimal 2–3 screen switcher, click-to-zoom screenshot lightbox (Escape / backdrop close + focus restoration), plus concise English copy:
    1. Category + status line
    2. 2–3 sentence plain description
    3. 3–4 concrete technical/product highlights
    4. Curated tech stack (5–7 key technologies)
    5. Primary action links (Live / Windows x64 Download / Source)
- **URL State**: Selecting a **Project** syncs `?project=<slug>` cleanly so individual projects are deep-linkable.
- **Mobile / Portrait**: Stacked scrollable stage (since root body is `overflow-hidden`, provide a proper internal scroll container), 44px+ touch targets, full keyboard accessibility, and `prefers-reduced-motion` compliance.

## Orchestration Plan (3 GPT-6.3 Astra High Providers)

1. **Personal (`codex`) — Research & Assets** (`research`): Capture 2–3 clean fictional-data Sunwalk public UI screenshots and convert/optimize all 3 projects' screenshots to local `.webp` assets in `public/projects/` (or colocated art directory).
2. **Bastias (`codex_2`) — Backend / Data & Navigation** (`tdd`, `codebase-design`): Build `src/data/projects.ts`, `src/lib/projects.ts`, `src/lib/projects.test.ts`, `src/app/projects/page.tsx` metadata/route, and wire `src/scene/echo.ts`, `src/components/menu.tsx`, and `src/scene/panel.ts`.
3. **Bastias2 (`codex_3`) — Frontend / UI & Motion** (`design-taste-frontend`, `emil-design-eng`, `choreograph`, `animation-performance`): Build the `/projects` editorial stage components, CSS modules, screen switcher, zoom lightbox, keyboard/URL/responsive polish, and `Arrival` / `Title home` handoff.
4. **End-of-build QA (`Personal` / `codex`)**: Run a dedicated QA pass with `break-ui` + `code-review` + `review-animations` plus full `npm test`, `npm run lint`, and `npm run build`.
