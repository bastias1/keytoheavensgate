// Copies the brand files this site loads from the brand folder, their master, into place. Runs before dev and build;
// with no brand folder beside this repo (a CI build, Vercel) it does nothing and the committed copies are used.
// Run: node scripts/sync-brand.mjs
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const brand = fileURLToPath(new URL("../../keytoheavensgate-brand/", import.meta.url));
const root = fileURLToPath(new URL("../", import.meta.url));
/** in the brand folder → in this site */
const FILES = {
  "logo/icon.svg": "src/app/icon.svg",
  "brand.css": "src/app/brand.css",
  "fonts/gate-script.woff2": "public/fonts/gate-script.woff2",
  "fonts/query-font.json": "public/fonts/query-font.json",
  "fonts/query-gate.json": "public/fonts/query-gate.json",
};

if (!existsSync(brand)) {
  console.log("sync-brand: no brand folder beside this repo, using the committed copies");
  process.exit(0);
}
for (const [from, to] of Object.entries(FILES)) copyFileSync(join(brand, from), join(root, to));
console.log(`sync-brand: ${Object.keys(FILES).length} files from ${brand}`);
