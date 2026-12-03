/** Live values the scene reads every frame. The dev-only panel (`?tune`) edits them; production never does. */
export const tune = {
  bands: 5, // how many bands show
  spin: 1, // each band's spin, times its own speed
  drift: 6, // how fast the bands' tilt wanders round the eye
  whisper: 1, // how fast Whispers change
  shine: 1, // the eye's wet highlights
  lid: 0.14, // thickness of the lid's rim
  warp: 2.5, // strength of the bend round the eye
  fringeOn: true, // the colour fringe round the warp
  fringe: 1, // its strength
  clouds: 1, // cloud cover
};
