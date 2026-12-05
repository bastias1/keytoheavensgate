/**
 * The Menu's word for the Bands to take up: the Menu writes it, the scene reads it each frame. `left` is when the Menu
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

// shortcut: the Menu's longest word, so every Band line has room for it; raise it if a renamed label is longer.
export const ROOM = 7;
