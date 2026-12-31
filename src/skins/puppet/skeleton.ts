import { cross, Frame, length, minus, mix, plus, smooth, times, unit, type Point, type XY } from '../motion/bones';
import type { Pose } from '../motion/poses';
import { poseAt } from '../motion/timing';
import { isLimb, point, type Bone, type Detail, type Limb, type Plan } from './notation';
import { phraseAt } from './phrases';

export type Bones = Record<Bone, Frame>;
export const bones: Bone[] = [
  'hip',
  'spine',
  'head',
  'upper',
  'fore',
  'hand',
  'otherUpper',
  'otherFore',
  'otherHand',
  'thigh',
  'shin',
  'foot',
  'grip',
  'secondGrip',
  'world',
];
const world = new Frame();
export function faceOf({ left: l, right: r }: Pose): XY {
  return [(l[0] + l[2] + r[0] + r[2]) / 4, (l[1] + l[3] + r[1] + r[3]) / 4];
}
const xyz = ([x, y]: XY): Point => [x, y, 0];
const moved = (f: Frame, shift: Point) => new Frame(f.x, f.y, f.z, plus(f.origin, shift));
function between(a: XY, b: XY, start: Point, end: Point) {
  const [tx, ty] = unit(minus(xyz(b), xyz(a)));
  const tangent = unit(minus(end, start));
  const normal = unit([-tangent[1], tangent[0], 0]);
  const x = minus(times(tangent, tx), times(normal, ty));
  const y = plus(times(tangent, ty), times(normal, tx));
  return new Frame(x, y, cross(x, y), minus(start, plus(times(x, a[0]), times(y, a[1]))));
}

// Bind the supporting hand to a second point on the same rigid pole. Solve
// the elbow by intersecting two spheres, keeping the bend on its painted side.
function support(root: Frame, weapon: Frame, limb: Limb) {
  const s = point(limb.guide, 0),
    e = point(limb.guide, 1),
    w = point(limb.guide, 2);
  const start = root.at(...s),
    end = weapon.at(...w);
  const upper = length(minus(xyz(e), xyz(s))),
    lower = length(minus(xyz(w), xyz(e)));
  const diff = minus(end, start),
    dist = length(diff);
  const along = Math.max(
    -upper,
    Math.min(upper, (upper * upper - lower * lower + dist * dist) / (2 * Math.max(0.01, dist)))
  );
  const side = Math.sign((w[0] - s[0]) * (e[1] - s[1]) - (w[1] - s[1]) * (e[0] - s[0])) || 1;
  const perp = unit(cross(root.z, diff));
  const joint = plus(
    plus(start, times(unit(diff), along)),
    times(perp, side * Math.sqrt(Math.max(0, upper * upper - along * along)))
  );
  return [between(s, e, start, joint), between(e, w, joint, end), weapon];
}

function bend(root: Frame, limb: Limb, beat: number[], reach: number) {
  const [a, b, c] = limb.turns;
  const hidden = limb.guide[2] === 0;
  const arm = hidden ? root : root.turn(...point(limb.guide, 0), a * beat[2], reach);
  const fore = arm.turn(...point(limb.guide, 1), b * beat[3], 0, -0.45 * reach);
  const palm = fore.turn(...point(limb.guide, 2), c * beat[4], 0.24 * c * beat[4]);
  return [arm, fore, palm];
}

export function skeleton(plan: Plan, art: Pose) {
  const main = plan.parts[0] as Limb;
  const second = plan.parts.find((p): p is Limb => isLimb(p) && p.kind !== 'arm' && p.kind !== 'leg');
  const leg = plan.parts.find((p): p is Limb => p.kind === 'leg');
  const tool = plan.parts.find((p): p is Detail => p.kind === 'tool' && p.anchor === 'hand');
  const otherTool = plan.parts.find((p): p is Detail => p.kind === 'tool' && p.anchor === 'otherHand');
  const [x, y] = faceOf(art);
  const axis = plan.support === 'diving' ? -1 : 1;
  const neck: XY = [mix(x, art.waist[0], 0.12), y + axis * art.radius * 1.33];
  const attack = plan.phrase === 'strike' || plan.phrase === 'thrust';
  const delay = plan.phrase === 'dance' ? 0.139 : plan.phrase === 'music' ? 0.065 : 0.088;
  const offset = plan.support === 'seated' ? 0 : plan.support === 'saddle' ? 3.3 : 7.4;

  return (phase: number, elapsed = Infinity) => {
    const beat = phraseAt(plan.phrase, phase);
    const echo = phraseAt(plan.phrase, phase - delay);
    const cue = poseAt(elapsed);
    // A tap adds anticipation and follow-through in joint space. The gesture
    // returns to the same continuous timeline without a seek on quick repeats.
    const speed = [cue.lean, cue.flourish, cue.sweep, cue.sweep, cue.gust];
    for (let i = 0; i < 5; i++) {
      beat[i] += speed[i] * (0.58 - 0.39 * Math.abs(beat[i]));
      echo[i] += speed[i] * 0.25;
    }
    const [shift, look, lift, , twist, wind] = beat;
    const hover = plan.support === 'air' || plan.support === 'diving' || plan.support === 'saddle';
    const hip = hover
      ? moved(new Frame(), [offset * echo[0] * 0.45, -offset * (0.6 * lift + 0.4 * shift), offset * shift]).turn(
          ...art.waist,
          plan.lean * echo[0] * 0.24
        )
      : new Frame();
    const spine = hip.turn(...art.waist, plan.lean * shift, plan.lean * look * 0.85, -plan.lean * shift * 0.33);
    const head = spine.turn(...neck, plan.look * look, -plan.look * look * 0.71, plan.lean * echo[1]);
    const reach = (attack ? 10 : 4) * lift * Math.sign(main.turns[0] || plan.look);
    let [upper, fore, hand] = bend(spine, main, beat, reach);
    let grip = hand.turn(...point(main.guide, 2), (tool?.amount ?? 0) * twist);
    if (tool?.pivot) {
      const { parent, at, slide } = tool.pivot;
      const base = parent === 'head' ? head : hip;
      const roll = tool.amount * twist;
      grip = moved(base.turn(...at, roll), [slide * beat[3], 0, 0]);
      [upper, fore, hand] = support(spine, grip, main);
    }
    const [otherUpper, otherFore, otherHand] = !second
      ? [spine, spine, spine]
      : second.kind === 'linked'
        ? support(spine, grip, second)
        : second.kind === 'braced'
          ? support(spine, world, second)
          : bend(spine, second, echo, -3 * echo[2]);
    const [thigh, shin, foot] = leg ? bend(hip, leg, echo, 2.6 * shift) : [hip, hip, hip];
    let secondGrip =
      second && otherTool ? otherHand.turn(...point(second.guide, 2), otherTool.amount * echo[4]) : otherHand;
    if (otherTool?.rest) {
      const nock = point(otherTool.guide, 0),
        guide = otherTool.rest;
      secondGrip = between(nock, guide, otherHand.at(...nock), grip.at(...guide));
    }
    const frames: Bones = {
      world,
      hip,
      spine,
      head,
      upper,
      fore,
      hand,
      otherUpper,
      otherFore,
      otherHand,
      thigh,
      shin,
      foot,
      grip,
      secondGrip,
    };
    const gust = wind + (cue.gust - 0.32 * cue.lean) * (1 - 0.42 * Math.abs(wind));
    return { frames, wind: gust, accent: cue.flourish };
  };
}
export type Stance = ReturnType<ReturnType<typeof skeleton>>;

// A detached bird, petal or ember lifts away and returns to the hand.
export function flight(detail: Detail, frame: Frame, phase: number) {
  const [x, y] = point(detail.guide, 0);
  const away = smooth(0.26, 0.49, phase) - smooth(0.62, 0.87, phase);
  const release = away * detail.amount;
  const dx = release * (0.48 + 0.61 * smooth(0.34, 0.74, phase));
  const room = Math.max(0, frame.at(x, y)[1] - detail.guide[2] - 1);
  const dy = detail.drop ? detail.drop * away * away : -Math.min(room, Math.abs(release) * 1.13);
  return moved(frame.turn(x, y, release * 0.77, release * 0.56), [dx, dy, release * 0.23]);
}
