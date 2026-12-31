// Gesture tags select a light trail. Joint animation lives in puppet/marks.
const gestures = {
  scheme: 'seal',
  glance: 'wind',
  sway: 'silk',
  dance: 'silk',
  rise: 'wind',
  summon: 'halo',
  reach: 'halo',
  cast: 'halo',
  lift: 'halo',
  pour: 'halo',
  fan: 'wind',
  pipe: 'chord',
  play: 'chord',
  pound: 'halo',
  slash: 'edge',
  thrust: 'edge',
  ride: 'edge',
  draw: 'arrow',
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

export function effectOf(gesture: Gesture) {
  return effects.indexOf(gestures[gesture]);
}
