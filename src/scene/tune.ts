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
  blinkRate: 4.26, // blinks a minute
  queryText: "NOT FOUND", // what the Lost Page's Query reads, in the title's font
  querySize: 1, // its letters' size (about an em)
  queryDepth: 0.4, // how deep they are
  queryBevel: 0.06, // how far their edges round off; 0 leaves them sharp
  queryColor: "#ffffff", // its colour
  queryMetal: 0.504, // how metallic it is (it mirrors the sky)
  queryRough: 0, // how rough: lower is glossier
  queryCoat: 1, // a clear lacquer over it, for a second, sharper highlight
  glintOn: false, // a band of light sweeps across it now and then, in the Whisper glow's colour
  glint: 0.2, // its brightness
  glintEvery: 4, // seconds from one glint to the next
  warp: 1, // strength of the bend round the eye
  fringeOn: false, // the colour fringe round the warp
  fringe: 0.6, // its strength
  clouds: 0.4, // cloud cover
};
