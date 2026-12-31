import { describe, expect, it } from 'vitest';
import { dance, length, minus, pearl, period, performanceTime, type Point } from './choreography';
import { layers } from './layers';
import { hz, secondaryMotion } from './silk';

const distance = (a: Point, b: Point) => length(minus(a, b));
const steps = period * hz;
const poses = Array.from({ length: steps }, (_, i) => dance(i / hz));

describe('天镜司月独立动作', () => {
  it('抬手、屈肘和转腕时保持手臂长度，支撑足固定在莲台上', () => {
    let low = Infinity,
      high = -Infinity;
    for (const { frames: f } of poses) {
      const shoulder = f.spine.at(466, 366);
      const elbow = f.farElbow.at(647, 421);
      const wrist = f.farPalm.at(775, 438);
      expect(distance(shoulder, elbow)).toBeCloseTo(Math.hypot(181, 55), 6);
      expect(distance(elbow, wrist)).toBeCloseTo(Math.hypot(128, 17), 6);
      expect(distance(f.spine.at(337, 340), f.highElbow.at(243, 239))).toBeCloseTo(Math.hypot(94, 101), 6);
      expect(distance(f.highElbow.at(243, 239), f.highPalm.at(230, 137))).toBeCloseTo(Math.hypot(13, 102), 6);
      expect(f.root.at(457, 1295)).toEqual([457, 1295, 0]);
      low = Math.min(low, wrist[1]);
      high = Math.max(high, wrist[1]);
    }
    expect(high - low).toBeGreaterThan(220);
  });

  it('月珠在两次抛接间跟随手指，越过头冠并平滑回到起点', () => {
    for (const t of [0, 1.1, 2.04, 6.86, 7.8]) expect(pearl(t)).toEqual(dance(t).frames.highPalm.at(328, 64));
    for (const t of [3.91, 4.6, 5.45]) expect(pearl(t)).toEqual(dance(t).frames.farPalm.at(893, 443));
    let previous = pearl(0);
    for (let i = 1; i <= steps; i++) {
      const t = i / hz;
      const p = pearl(performanceTime(t, t));
      expect(distance(previous, p)).toBeLessThan(12);
      if (p[0] > 446 && p[0] < 615) expect(p[1]).toBeLessThan(105);
      previous = p;
    }
    expect(previous).toEqual(pearl(0));
    expect(performanceTime(4.2, 0)).toBe(4.2);
    expect(performanceTime(4.2, 2.4)).toBeCloseTo(4.2, 8);
    expect(performanceTime(4.2)).toBeCloseTo(4.2, 8);
  });

  it('披帛和发梢受惯性牵引，缝合点、坠饰固定点不脱离，循环处不跳帧', () => {
    const tracks = secondaryMotion();
    let drift = 0,
      stretch = 0,
      step = 0;
    for (const layer of layers) {
      if (!layer.silk && !layer.pendant) continue;
      const line = layer.silk?.spine ?? [layer.pendant!];
      const track = tracks.get(layer)!;
      expect(track.length).toBe(steps);
      track.forEach((frames, i) => {
        const next = track[(i + 1) % steps];
        const pin = poses[i].frames[layer.bone].at(...line[0]);
        drift = Math.max(drift, distance(frames[0].at(...line[0]), pin));
        line.forEach(([x, y], j) => {
          const p = frames[j].at(x, y);
          step = Math.max(step, distance(p, next[j].at(x, y)));
          if (j > 0) {
            const [a, b] = line[j - 1];
            const actual = distance(p, frames[j - 1].at(a, b));
            stretch = Math.max(stretch, Math.abs(actual / Math.hypot(x - a, y - b) - 1));
          }
        });
      });
    }
    expect(drift).toBeLessThan(1e-6);
    expect(stretch).toBeLessThan(0.005);
    expect(step).toBeLessThan(6);

    const train = layers.find((l) => l.name === 'turquoise train')!;
    const tip = train.silk!.spine.at(-1)!;
    const track = tracks.get(train)!;
    const windPeak = Math.round(2.13 * hz);
    const offset = (i: number) => distance(track[i].at(-1)!.at(...tip), poses[i].frames.hip.at(...tip));
    expect(offset(windPeak + Math.round(0.52 * hz))).toBeGreaterThan(offset(windPeak) + 30);
  });
});
