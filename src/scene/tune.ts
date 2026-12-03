/** Live values the scene reads every frame. The dev-only panel (`?tune`) edits them; production never does. */
export const tune = {
  bands: 4, // how many bands show
  bandSize: 1, // the bands' radii, scaled toward the eye
  bandWidth: 1, // the bands' width
  spin: 1, // each band's spin, times its own speed
  drift: 7.5, // how fast the bands' tilt wanders round the eye
  whisper: 1, // how fast Whispers change
  glowOn: true, // a Whisper's symbols light up as they change
  glow: 1.5, // how bright
  glowTrail: 6, // how many symbols behind the change still glow
  glowColor: "#ffb547", // the Whisper glow's and the Halo's colour
  haloOn: true, // the Halo behind the eye
  halo: 0.6, // its brightness
  haloSize: 1, // its size
  shine: 0.6, // the eye's wet highlights
  lid: 0.15, // thickness of the lid's rim
  blinkOn: true, // the eye blinks
  blinkRate: 12, // blinks a minute
  blinkMiddle: false, // both lids meet in the middle (else the upper lid does most of the work)
  lashTop: true, // upper lashes
  lashTopLength: 0.22,
  lashBottom: true, // lower lashes
  lashBottomLength: 0.11,
  lashCurl: 0.5, // how far the lashes curl away from the eye
  warp: 1, // strength of the bend round the eye
  fringeOn: true, // the colour fringe round the warp
  fringe: 0.2, // its strength
  clouds: 1, // cloud cover
};
