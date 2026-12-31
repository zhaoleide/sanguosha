import type { XY } from '../motion/bones';
import type { Phrase } from './phrases';

// Each stroke records centre and half-width in illustration space. The first
// four stations of a limb are shoulder, elbow, wrist and fingers (or hip,
// knee, ankle and toes). Width 0 hides the joint behind an obstruction.
export type Stroke = number[];
export type Station = [number, number, number];
export type Bone =
  | 'world'
  | 'hip'
  | 'spine'
  | 'head'
  | 'upper'
  | 'fore'
  | 'hand'
  | 'otherUpper'
  | 'otherFore'
  | 'otherHand'
  | 'thigh'
  | 'shin'
  | 'foot'
  | 'grip'
  | 'secondGrip';
export type Support = 'standing' | 'seated' | 'air' | 'saddle' | 'diving';

export interface Limb {
  kind: 'arm' | 'other' | 'linked' | 'braced' | 'leg';
  turns: [number, number, number];
  guide: Stroke;
}

export interface Detail {
  kind: 'silk' | 'pendant' | 'tool' | 'flight' | 'cord';
  end?: Bone;
  pivot?: { parent: 'head' | 'hip'; at: XY; slide: number };
  rest?: XY;
  drop?: number;
  loose?: boolean;
  anchor: Bone;
  amount: number;
  guide: Stroke;
}

export type Part = Limb | Detail;
export interface Plan {
  title: string;
  phrase: Phrase;
  duration: number;
  lean: number;
  look: number;
  support: Support;
  parts: Part[];
}

export function pose(
  title: string,
  phrase: Phrase,
  duration: number,
  lean: number,
  look: number,
  support: Support,
  ...parts: Part[]
): Plan {
  return { title, phrase, duration, lean, look, support, parts };
}
export function arm(a: number, b: number, c: number, ...guide: Stroke): Limb {
  return { kind: 'arm', turns: [a, b, c], guide };
}
export function other(a: number, b: number, c: number, ...guide: Stroke): Limb {
  return { kind: 'other', turns: [a, b, c], guide };
}
export function leg(a: number, b: number, c: number, ...guide: Stroke): Limb {
  return { kind: 'leg', turns: [a, b, c], guide };
}
// The second hand is constrained to the first hand's weapon.
export function linked(...guide: Stroke): Limb {
  return { kind: 'linked', turns: [0, 0, 0], guide };
}
// External support, e.g. the load-bearing end of an aerial silk.
export function braced(...guide: Stroke): Limb {
  return { kind: 'braced', turns: [0, 0, 0], guide };
}
export function tool(amount: number, ...guide: Stroke): Detail {
  return { kind: 'tool', anchor: 'hand', amount, guide };
}
// The mouthpiece of a flute stays on the lip. A pen or mallet can
// slide across a surface while both its orientation and the elbow change.
export function supportTool(
  parent: 'head' | 'hip',
  x: number,
  y: number,
  slide: number,
  angle: number,
  ...guide: Stroke
): Detail {
  return { ...tool(angle, ...guide), pivot: { parent, at: [x, y], slide } };
}
export function cord(anchor: Bone, end: Bone, ...guide: Stroke): Detail {
  return { kind: 'cord', anchor, end, amount: 0, guide };
}
// The nock is held by the drawing hand. The other hand steers the bow.
export function arrow(x: number, y: number, ...guide: Stroke): Detail {
  return { ...offhand(0, ...guide), rest: [x, y] };
}
export function offhand(amount: number, ...guide: Stroke): Detail {
  return { kind: 'tool', anchor: 'otherHand', amount, guide };
}
export function silk(anchor: Bone, amount: number, ...guide: Stroke): Detail {
  return { kind: 'silk', anchor, amount, guide };
}
// A free ribbon can pass in front of the costume. Only its first pin
// is stitched, unlike the hem of a sleeve or the base of a plume.
export function ribbon(anchor: Bone, amount: number, ...guide: Stroke): Detail {
  return { ...silk(anchor, amount, ...guide), loose: true };
}
export function pendant(anchor: Bone, ...guide: Stroke): Detail {
  return { kind: 'pendant', anchor, amount: 1, guide };
}
export function flight(amount: number, ...guide: Stroke): Detail {
  return { kind: 'flight', anchor: 'hand', amount, guide };
}
export function fall(dx: number, dy: number, ...guide: Stroke): Detail {
  return { ...flight(dx, ...guide), drop: dy };
}
export function station(guide: Stroke, i: number): Station {
  return [guide[3 * i], guide[3 * i + 1], guide[3 * i + 2]];
}
export function point(guide: Stroke, i: number): XY {
  return [guide[3 * i], guide[3 * i + 1]];
}
export const isLimb = (p: Part): p is Limb => 'turns' in p;
