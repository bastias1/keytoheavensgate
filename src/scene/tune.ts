/** Live values the scene reads every frame; the defaults are the user's tuned look (2026-12-05). The dev-only panel (`?tune`) edits them; production never does. */
export const tune = {
  bands: 2, // how many outer bands show
  bandSize: 1, // the outer bands' radii, scaled toward the eye
  bandWidth: 0.8, // the outer bands' width
  innerOn: true, // the inner group of bands, close to the eye
  innerBands: 2, // how many show
  innerSize: 0.65, // their radii, as a share of the outer bands'
  innerWidth: 0.8, // their width, as a share of the outer bands'
  spin: 1.5, // each band's spin, times its own speed
  drift: 9, // how fast the bands' tilt wanders round the eye
  whisper: 0.8, // how fast Whispers change
  bandColor: "#000000", // the Bands' colour
  inkColor: "#ffffff", // the colour of the Gate Script carved into them
  glowOn: true, // a Whisper's symbols light up as they change
  glow: 6, // how bright
  glowTrail: 13, // how many symbols behind the change still glow
  glowColor: "#ffffff", // the Whisper glow's and the Halo's colour
  echoOn: true, // the Band of the Strip pointed at levels out in the middle and its word turns readable
  echoSpeed: 1, // how fast its word sweeps readable, 1 as a Whisper's
  echoLevel: 0.6, // seconds it takes to swing level
  echoBack: 0.3, // seconds it takes to swing back
  echoEase: 3, // how slowly the swing starts and ends: 1 even, higher eases more
  echoWave: 0.08, // how far it rocks while level (radians)
  echoReturn: 0.2, // seconds after the Menu is left before it goes back
  way: "A", // the way through a chosen Strip plays (a prototype, with `?menu`): A through the gate, B the Eye shuts, D the word takes over
  wayA: 2.4, // seconds each way takes, one way; it rewinds as long
  wayB: 1.6,
  wayD: 2.4,
  goAfter: false, // the way leaves for the Strip's page instead of rewinding
  haloOn: false, // the Halo behind the eye
  halo: 1.5, // its brightness
  haloSize: 1, // its size
  eyeColor: "#17191c", // the Eye's one colour (the Bands' ink)
  pupilColor: "#ffffff", // the Pupil's colour
  pupilSize: 0.8, // the Pupil's size, 1 as in the symbol
  pupilTravel: 1, // how far the Pupil slides toward the cursor
  eyeTurn: 1.5, // how far the almond itself turns toward the cursor; 0 keeps it still
  blinkOn: true, // the eye blinks
  blinkRate: 4.5, // blinks a minute
  queryText: "NOT FOUND", // what the Lost Page's Query reads, in the title's font
  querySize: 1, // its letters' size (about an em)
  queryDepth: 0.4, // how deep they are
  queryBevel: 0.06, // how far their edges round off; 0 leaves them sharp
  queryColor: "#17191c", // its colour (the Eye's, so it reads on the white sky)
  queryMetal: 0.504, // how metallic it is (it mirrors the sky)
  queryRough: 0, // how rough: lower is glossier
  queryCoat: 1, // a clear lacquer over it, for a second, sharper highlight
  glintOn: false, // a band of light sweeps across it now and then, in the Whisper glow's colour
  glint: 0.2, // its brightness
  glintEvery: 4, // seconds from one glint to the next
  cloudsOn: false, // the clouds; without them the sky is one colour
  background: "#ffffff", // that colour
  clouds: 0.6232, // cloud cover
  shadowsOn: false, // the sun's shadows between the Eye and the Bands (a second render of the scene each frame)
};
