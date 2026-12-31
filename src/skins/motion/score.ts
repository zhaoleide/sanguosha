// Waist tilt, arm rotation, hand elevation, wrist rotation, forward reach,
// head tilt and effect. Angles in radians, distances in art-space units.
const gestures = {
  scheme: [ .049, .021,  2, .04,  13, .105, 'seal'],
  glance: [ .073, .035,  4, .05,  12, .157, 'wind'],
  sway:   [ .081, .035,  3, .05,   9, .128, 'silk'],
  dance:  [ .123, .195,  6, .14,  40, .168, 'silk'],
  rise:   [ .065, .055,  5, .03,  13, .094, 'wind'],
  summon: [ .072, .091,  7, .12,  38, .104, 'halo'],
  reach:  [ .077, .071,  5, .04,  82, .095, 'halo'],
  cast:   [ .079, .065, -4, .07,  62, .107, 'halo'],
  lift:   [ .057, .076,  7, .12,  21, .133, 'halo'],
  pour:   [ .042, .058,  4, .19,  18, .116, 'halo'],
  fan:    [ .072, .083,  4, .156, 25, .136, 'wind'],
  pipe:   [ .069, .018,  1, .014,  4, .034, 'chord'],
  play:   [ .042, .026,  2, .03,   9, .085, 'chord'],
  pound:  [ .034, .019,  8, .01,   4, .086, 'halo'],
  slash:  [ .082, .126,  3, .058, 37, .114, 'edge'],
  thrust: [ .084, .04,  -2, .019, 76, .096, 'edge'],
  ride:   [ .065, .059,  5, .048, 26, .073, 'edge'],
  draw:   [ .053, .028,  2, .021, 42, .078, 'arrow'],
} as const;

export type Gesture = keyof typeof gestures;

// Rim light, particle shape and ambient drift.
export const themes = {
  violet: [0xcd93ff, 'petal', 1],
  rose: [0xff5368, 'petal', 1],
  blossom: [0xffb2be, 'petal', 1],
  jade: [0x62ffd6, 'leaf', 1],
  leaf: [0xff843a, 'leaf', 1],
  amber: [0xffc457, 'gold', -1],
  frost: [0xa5deff, 'snow', 1],
  rain: [0x90cfff, 'rain', 1],
  water: [0x66dfff, 'drop', -1],
  storm: [0xaf97ff, 'bolt', -1],
  star: [0xb6caff, 'gold', -1],
  flame: [0xff762f, 'ember', -1],
} as const;

export type Theme = keyof typeof themes;
export const shapes = ['petal', 'leaf', 'gold', 'snow', 'rain', 'drop', 'bolt', 'ember'] as const;
export const effects = ['silk', 'wind', 'halo', 'chord', 'edge', 'seal', 'arrow'] as const;

export function score(gesture: Gesture) {
  const [tilt, arm, lift, wrist, reach, nod, effect] = gestures[gesture];
  return { tilt, arm, lift, wrist, reach, nod, effect: effects.indexOf(effect) };
}
