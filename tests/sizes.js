// sizes.js - the one list of screen sizes this game is measured at, and the range it claims.
//
// Why this file exists: t559 had its own size list, t572 another and t578 a third, and a size in none of them was a size
// no test rendered. A size is added here once, and every test that measures a screen takes it from here.
//
// The gate set, from 9.81:
//
//   320x568   the smallest phone the family plays on, in portrait
//   360x640   a common cheap Android phone, in portrait
//   390x844   a modern phone, in portrait
//   412x915   a large phone, in portrait
//   915x412   the same large phone on its side
//   820x1180  the shared tablet, the size the game is actually played on
//
// 320x440 and 360x440 left the list in 9.81, and the reason is written down rather than the tests quietly deleted: they
// are not phone sizes. A phone in portrait is 568 tall at the very least (320x568, the smallest the family plays on);
// 440 tall is a phone with the keyboard up or a split window, a state a player passes through for a second and never
// holds a question in. Three hours of 9.81 went into a pin for that size while the defect a player meets on a normal
// Android in portrait, the hint opening below the fold at 360x640, stayed live. The set above is what the game claims.
//
// 195x844 left in 9.73 for the same kind of reason: a foldable's cover display, narrower than Android's own smallest
// supported width of 320 dp. Below 320 px wide the question card is not supported.
const RANGE = { minW: 320, maxW: 1200, minH: 412, maxH: 1180 };

const SIZES = [
  [320, 568], // the smallest phone the family plays on, portrait
  [360, 640], // a common cheap Android phone
  [390, 844], // a modern phone, portrait
  [412, 915], // a large phone, portrait
  [915, 412], // the large phone on its side: the shortest height in the set, and the only landscape one
  [820, 1180], // the shared tablet, the size the game is actually played on
];

// a size outside the declared range is a mistake in this file, not a screen to support
for (const [w, h] of SIZES) {
  if (w < RANGE.minW || w > RANGE.maxW || h < RANGE.minH || h > RANGE.maxH) {
    throw new Error(`sizes.js: ${w}x${h} is outside the supported range ${RANGE.minW}-${RANGE.maxW} by ${RANGE.minH}-${RANGE.maxH}`);
  }
}

// the list for a test: an explicit JSON list on the command line, otherwise the gate set
function sizes(argv, i) {
  const a = argv[i === undefined ? 3 : i];
  if (a) {
    try {
      const l = JSON.parse(a);
      if (Array.isArray(l) && l.length) return l;
    } catch (e) {
      console.log('FAIL the sizes argument is not JSON: ' + a);
      process.exit(1);
    }
  }
  return SIZES.slice();
}

module.exports = { SIZES, RANGE, sizes };
