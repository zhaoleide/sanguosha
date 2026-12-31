import { describe, expect, it } from 'vitest';
import { HERO_LIST } from '../../engine/heroes';
import { choicesFor } from '../catalog';
import { length, minus, unit, type Point, type XY } from '../motion/bones';
import { originals, poses } from '../motion/poses';
import { dancer } from '../scarlet/scene';
import { toolEnds } from './edges';
import { performanceFor, performances } from './library';
import { isLimb, point, type Part } from './notation';
import { createRig, stride } from './rig';
import { bones, skeleton } from './skeleton';
import { borderWeights, pinToSurface, surfacePoint, type Body } from './surface';

const entries = HERO_LIST.flatMap(({ id }) =>
  choicesFor(id).flatMap((skin, index) => {
    if (!skin.motion || (id === 'shen_diaochan' && index === 0)) return [];
    const pose = index === 0 ? originals[id]! : poses[id][index - 1];
    return [
      {
        key: id + index,
        pose: pose === 'scarlet' ? dancer : pose,
        width: index === 0 ? 300 : index === 5 ? 360 : 225,
        height: index === 0 ? 450 : index === 5 ? 240 : 300,
      },
    ];
  })
);

const distance = (a: Point, b: Point) => length(minus(a, b));

function transform(palette: Float32Array, index: number, [x, y]: XY): Point {
  const i = index * stride;
  const row = (k: number) => palette[i + k] * x + palette[i + k + 4] * y + palette[i + k + 8];
  return [row(0), row(1), row(2)];
}

function checkPart(part: Part, width: number, height: number) {
  const n = part.guide.length / 3;
  expect(Number.isInteger(n) && n >= 2).toBe(true);
  if (isLimb(part)) {
    expect(n).toBe(4);
    expect(part.turns.every(Number.isFinite)).toBe(true);
  } else {
    expect(bones).toContain(part.anchor);
    if (part.kind === 'cord') expect(bones).toContain(part.end);
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = point(part.guide, i);
    expect(x >= 0 && x <= width && y >= 0 && y <= height).toBe(true);
    expect(part.guide[i * 3 + 2]).toBeGreaterThanOrEqual(0);
    if (i && part.kind === 'silk') expect([x, y]).not.toEqual(point(part.guide, i - 1));
  }
}

describe('全武将分层动作', () => {
  it('每套动态立绘对应一个独立动作，天镜司月单独编舞', () => {
    expect(new Set(performances.keys())).toEqual(new Set(entries.map((e) => e.key)));
    expect(new Set(Array.from(performances.values(), (p) => p.title)).size).toBe(entries.length);
    expect(new Set(Array.from(performances.values(), (p) => JSON.stringify(p.parts))).size).toBe(entries.length);
  });

  it.each(entries)('$key 的动作、骨架与分片轮廓一一对应', async ({ key, width, height }) => {
    const { plan, paths } = await performanceFor(key);
    expect(plan.duration).toBeGreaterThan(0);
    expect(plan.parts[0].kind).toBe('arm');
    expect(plan.parts.some((p) => p.kind === 'silk')).toBe(true);
    expect(paths).toHaveLength(plan.parts.length);
    plan.parts.forEach((part, i) => {
      checkPart(part, width, height);
      expect(paths[i]).toMatch(/^(M\d+(?: \d+){5,}Z)+$/);
      for (const path of paths[i].split('Z').slice(0, -1)) {
        const points = path.slice(1).split(' ').map(Number);
        expect(points.length % 2).toBe(0);
        expect(points.every((x, j) => x <= 2 * (j % 2 ? height : width))).toBe(true);
      }
    });
  });

  it.each(entries)('$key 肩肘腕不脱节，手指相对躯干运动，武器保持握持', ({ key, pose }) => {
    const plan = performances.get(key)!;
    const animate = skeleton(plan, pose);
    const main = plan.parts[0];
    const fingers = point(main.guide, 3);
    const second = plan.parts.find((p) => p.kind === 'linked' || p.kind === 'other' || p.kind === 'braced');
    const intervals = second?.kind === 'linked' || second?.kind === 'braced' ? 90 : 32;
    let gap = 0,
      travel = 0;
    for (let i = 0; i < intervals; i++) {
      for (const age of [Infinity, 0.31, 0.96, 1.33]) {
        const stance = animate(i / intervals, age);
        const f = stance.frames;
        const testJoint = (a: Point, b: Point) => {
          gap = Math.max(gap, distance(a, b));
        };
        testJoint(f.spine.at(...point(main.guide, 0)), f.upper.at(...point(main.guide, 0)));
        testJoint(f.upper.at(...point(main.guide, 1)), f.fore.at(...point(main.guide, 1)));
        testJoint(f.fore.at(...point(main.guide, 2)), f.hand.at(...point(main.guide, 2)));
        testJoint(f.hand.at(...point(main.guide, 2)), f.grip.at(...point(main.guide, 2)));
        if (second) {
          const wrist = point(second.guide, 2);
          testJoint(f.spine.at(...point(second.guide, 0)), f.otherUpper.at(...point(second.guide, 0)));
          testJoint(f.otherUpper.at(...point(second.guide, 1)), f.otherFore.at(...point(second.guide, 1)));
          testJoint(f.otherFore.at(...wrist), f.otherHand.at(...wrist));
          if (second.kind === 'linked') testJoint(f.grip.at(...wrist), f.otherHand.at(...wrist));
          if (second.kind === 'braced') testJoint([...wrist, 0], f.otherHand.at(...wrist));
        }
        if (age === Infinity) {
          const [dx, dy] = minus(f.hand.at(...fingers), f.spine.at(...fingers));
          travel = Math.max(travel, Math.hypot(dx, dy));
        }
      }
    }
    expect(gap).toBeLessThan(0.001);
    expect(travel).toBeGreaterThan(1.6);
  });
});

describe('挂点与可见表面一致', () => {
  it('画幅边缘只截到一小缕头发时允许它移开，大片衣料仍贴住画框', () => {
    const coverage = new Uint8ClampedArray(100 * 100 * 4);
    coverage[4 * 47] = coverage[4 * 48] = 255;
    for (let x = 0; x < 100; x++) coverage[(9900 + x) * 4] = 255;
    const border = borderWeights(coverage, 100, 100);
    expect(border(47, 0)).toEqual([1, 1]);
    expect(border(47, 100)).toEqual([1, 0]);
    expect(border(47, 90)).toEqual([1, 0.5]);
    expect(border(47, 80)).toEqual([1, 1]);
  });

  it('发簪固定到所在三角形，考虑两层衣料权重和边界，坠子保留自己的转角', () => {
    // Two triangles sharing their upper-left to lower-right diagonal.
    const body: Body = {
      size: [4, 4],
      grid: { start: 0, cols: 1, rows: 1 },
      points: new Float32Array([
        0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 0, 0, 2, 2, 0, 0, 4, 0, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0.5, 2, 2, 0, 0.25, 0, 4,
        1, 1, 2, 2, 0, 1, 1, 1, 0, 0, 2, 2, 0, 0, 4, 4, 1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 2, 2, 0, 0,
      ]),
    };
    const palette = new Float32Array(4 * stride);
    [
      [4, 1, 0],
      [0, 5, 4],
      [-4, 1, 8],
    ].forEach((delta, i) => {
      palette.set([1, 0, 0, 0, 0, 1, 0, 0, ...delta, 0], i * stride);
    });
    palette.set([0, 1, 0, 0, -1, 0, 0, 0], 3 * stride);
    const move = pinToSurface(body, palette, 3, 3, 1);
    expect(surfacePoint(body, palette, 1, 3)()).toEqual([-1, 3.75, 5]);
    expect(surfacePoint(body, palette, 4, 4)()).toEqual([4, 4, 4]);
    move();
    expect(transform(palette, 3, [3, 1])).toEqual([3, 2.75, 3]);
    expect(transform(palette, 3, [3, 5])).toEqual([-1, 2.75, 3]);
    palette[stride + 8] += 4;
    move();
    expect(transform(palette, 3, [3, 1])).toEqual([5, 2.75, 3]);
    expect(transform(palette, 3, [3, 5])).toEqual([1, 2.75, 3]);
  });
});

describe('衣料、悬挂物和道具约束', () => {
  it.each(entries)('$key 固定点、布长、循环与点按恢复保持一致', ({ key, pose }) => {
    const plan = performances.get(key)!;
    const rig = createRig(plan, pose);
    const origin = rig.sample(0).palette.slice();
    expect(rig.joints * stride * Float32Array.BYTES_PER_ELEMENT).toBeLessThanOrEqual(16384);
    expect(rig.sample(plan.duration).palette).toEqual(origin);
    let drift = 0,
      stretch = 0,
      sweep = 0;
    const start = plan.duration - 0.84;
    const still = rig.sample(start + 1.4).palette.slice();
    let triggered = still;
    for (const age of [0, 0.32, 0.96, 1.4, 1.73, 2.24, 2.6, 2.74]) {
      const {
        palette,
        stance: { frames },
      } = rig.sample(start + age, age);
      expect(palette.every(Number.isFinite)).toBe(true);
      if (age === 1.4) triggered = palette.slice();
      for (const part of plan.parts) {
        const offset = rig.starts.get(part)!;
        if (part.kind !== 'silk' && part.kind !== 'cord' && part.kind !== 'pendant') continue;
        const pin = point(part.guide, 0);
        let previous = transform(palette, offset, pin);
        drift = Math.max(drift, distance(previous, frames[part.anchor].at(...pin)));
        const tip = point(part.guide, part.guide.length / 3 - 1);
        if (part.kind === 'cord') {
          const end = transform(palette, offset + 1, tip);
          drift = Math.max(drift, distance(end, frames[part.end!].at(...tip)));
        } else if (part.kind === 'silk') {
          for (let i = 1; i < part.guide.length / 3; i++) {
            const [x, y] = point(part.guide, i);
            const [a, b] = point(part.guide, i - 1);
            const p = transform(palette, offset + i, [x, y]);
            stretch = Math.max(stretch, Math.abs(distance(p, previous) - Math.hypot(a - x, b - y)));
            previous = p;
          }
          sweep = Math.max(sweep, distance(previous, frames[part.anchor].at(...tip)));
        }
      }
    }
    expect(drift).toBeLessThan(0.001);
    expect(stretch).toBeLessThan(0.001);
    expect(sweep).toBeGreaterThan(1);
    expect(triggered).not.toEqual(still);
    expect(rig.sample(start + 1.4, 1.4).palette).toEqual(triggered);
    expect(rig.sample(start + 1.4, 2.74).palette).toEqual(still);
  });

  it('只补齐被画框裁断的枪柄和枪尖，枪柄保持宽度，尖刃收拢', () => {
    const guide = [1, 50, 6, 224, 50, 3];
    const ends = toolEnds('M0 90 450 90 450 110 0 110Z', guide, [225, 300]);
    expect(ends).toHaveLength(2);
    const [shaft, blade] = ends;
    expect(shaft[0].tip[0]).toBeLessThan(0);
    expect(shaft[1].tip[1] - shaft[0].tip[1]).toBe(10);
    expect(blade[0].tip[0]).toBeGreaterThan(225);
    expect(blade[0].tip).toEqual(blade[1].tip);
    expect(toolEnds('M12 90 438 90 438 110 12 110Z', guide, [225, 300])).toEqual([]);
  });

  it('笛口和面具贴合头部，笔尖沿纸面滑动，弓箭始终穿过箭台', () => {
    const tested = new Set<string>();
    for (const { key, pose } of entries) {
      const plan = performances.get(key)!;
      const animate = skeleton(plan, pose);
      for (const part of plan.parts) {
        if (part.kind !== 'tool' || !(part.pivot || part.rest)) continue;
        for (const phase of [0.12, 0.3, 0.45, 0.71, 0.88]) {
          const { frames: f } = animate(phase, 0.96);
          if (part.pivot) {
            const { parent, at } = part.pivot;
            const reference = f[parent].at(...at);
            const [x, y, z] = f.grip.at(...at);
            expect(y).toBeCloseTo(reference[1], 6);
            expect(z).toBeCloseTo(reference[2], 6);
            if (parent === 'head') expect(x).toBeCloseTo(reference[0], 6);
            tested.add(parent);
          } else if (part.rest) {
            const nock = point(part.guide, 0);
            const start = f.otherHand.at(...nock);
            const guide = f.grip.at(...part.rest);
            const arrow = f.secondGrip.at(...part.rest);
            expect(distance(start, f.secondGrip.at(...nock))).toBeLessThan(0.001);
            expect(distance(unit(minus(guide, start)), unit(minus(arrow, start)))).toBeLessThan(1e-6);
            tested.add('arrow');
          }
        }
      }
    }
    expect(tested).toEqual(new Set(['head', 'hip', 'arrow']));
  });
});
