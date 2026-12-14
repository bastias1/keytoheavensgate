# Editorial sky stage and static manifest for the Projects Page

The **Projects Page** (`/projects`) presents software **Projects** on a shared sky-and-clouds editorial stage without the 3D **Ophanim** canvas, backed by a static repo-committed manifest (`src/data/projects.ts`) and local `.webp` assets. Rectangular software screenshots clash visually with rotating 3D **Bands**, and live GitHub API calls add rate-limit fragility on Vercel without adding useful signal (stars are minimal, none of the repos publish GitHub Releases, and the Desktop installer version is hosted on R2).

## Considered Options

- **Shared-renderer Ophanim layout (like [ADR-0002](0002-peripherals-shared-renderer.md))**: Rejected because software UI screenshots are rectangular frames rather than transparent hardware cutouts, and rotating 3D Bands compete with reading technical summaries and interacting with links and screen switchers.
- **Cached server-side GitHub metadata layer**: Rejected for now because unauthenticated GitHub REST requests share Vercel egress IP limits (60 req/hr), all three repos report identical TypeScript primary language, and Desktop's real version lives on R2 rather than GitHub Releases.

## Consequences

- `/projects` requires no WebGL context and loads purely from static TypeScript data and local `.webp` images, while preserving `Title home`, `Arrival`, the sky/clouds stage, and torn-black / **Gate Script** accents.
- Adding or updating a **Project** (including new Desktop installer versions or screenshots) is a git commit and deploy rather than a runtime fetch.
