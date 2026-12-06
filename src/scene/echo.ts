// The Menu's words (placeholders), one per Strip, each carved round its own Band.
export const WORDS = ["videos", "archive", "about", "contact"];

/**
 * The Strip pointed at, for its Band to level out: the Menu writes it, the scene reads it each frame. `left` is when the Menu
 * was last left (`performance.now()`), Infinity while a Strip is pointed at.
 */
export const echo = { word: "", left: Infinity };

let on: string[] = []; // the Strips pointed at, by hover or keyboard focus, oldest first

/** Strip `word` turned `pointed` at or not: the newest one still pointed at gives the word; none left starts the wait. */
export function point(word: string, pointed: boolean) {
  on = on.filter((w) => w !== word);
  if (pointed) on.push(word);
  if (on.length) Object.assign(echo, { word: on.at(-1), left: Infinity });
  else echo.left = performance.now();
}
