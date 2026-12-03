/** Live values the scene reads every frame. The dev-only panel (`?tune`) edits them; production never does. */
export const tune = {
  bands: 4, // how many outer bands show
  bandSize: 1, // the outer bands' radii, scaled toward the eye
  bandWidth: 1, // the outer bands' width
  innerOn: true, // the inner group of bands, close to the eye
  innerBands: 3, // how many show
  innerSize: 0.5, // their radii, as a share of the outer bands'
  innerWidth: 0.8, // their width, as a share of the outer bands'
  spin: 1, // each band's spin, times its own speed
  drift: 7.5, // how fast the bands' tilt wanders round the eye
  whisper: 1, // how fast Whispers change
  glowOn: true, // a Whisper's symbols light up as they change
  glow: 6, // how bright
  glowTrail: 13, // how many symbols behind the change still glow
  glowColor: "#dedede", // the Whisper glow's and the Halo's colour
  haloOn: true, // the Halo behind the eye
  halo: 1.7, // its brightness
  haloSize: 1, // its size
  haloEdgeOn: true, // the lids' outer edges blur into the Halo
  haloEdge: 0.6, // how much of each lid fades out toward its border
  shine: 0.6, // the eye's wet highlights
  lid: 0.4, // thickness of the lid's rim
  blinkOn: true, // the eye blinks
  blinkRate: 12, // blinks a minute
  query: "solid", // the Lost Page's Query: "solid" (a white "?") or "eye" (the Eye with a "?" pupil), on test
  queryText: "?", // what the Query reads: "?" or "404"
  querySize: 1.5, // the solid "?": its height scale
  queryThick: 0.17, // its stroke radius
  queryCurve: 1, // how wide its hook is
  queryColor: "#f4f4f2", // its colour
  pupilColor: "#010101", // the eye Query's "?" pupil colour
  warp: 1, // strength of the bend round the eye
  fringeOn: true, // the colour fringe round the warp
  fringe: 0.6, // its strength
  clouds: 1.2, // cloud cover
};
