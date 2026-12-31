import { describe, expect, it } from 'vitest';
import { HERO_LIST } from '../../engine/heroes';
import { choicesFor } from '../catalog';
import { auras } from './aura';
import { poses, originals } from './poses';
import { blinkAt, period, poseAt } from './timing';

describe('武将动态立绘', () => {
  it.each(HERO_LIST)('$name 的五套皮肤有匹配动作，神魔原画有独立动作，导入立绘保持静态', ({ id, faction }) => {
    const skins = choicesFor(id, { portrait: 'local', face: 'thumb' });
    const myth = faction === 'shen' || faction === 'mo';
    expect(!!originals[id]).toBe(myth);
    expect(!!auras[id]).toBe(myth);
    if (myth) expect(auras[id]!.arcs.length).toBeGreaterThanOrEqual(5);
    expect(skins[0].motion).toBe(myth ? id : undefined);
    expect(skins[6].motion).toBeUndefined();
    for (const skin of skins.slice(myth ? 0 : 1, 6)) {
      expect(skin.motion).toBe(id);
      const pose = skin.id === 'original' ? originals[id]! : poses[id][Number(skin.id) - 1];
      if (id === 'diaochan' && skin.id === '5') {
        expect(pose).toBe('scarlet');
        continue;
      }
      if (pose === 'scarlet') throw new Error('动作与原画不符');
      const [width, height] = skin.id === 'original' ? [300, 450] : skin.id === '5' ? [360, 240] : [225, 300];
      for (const point of [pose.shoulder, pose.hand, pose.tail, pose.prop, pose.waist, pose.left, pose.right]) {
        point.forEach((value, i) => {
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(i % 2 ? height : width);
        });
      }
      expect(pose.left[0]).toBeLessThan(pose.left[2]);
      expect(pose.right[0]).toBeLessThan(pose.right[2]);
      const inverted = (id === 'shen_zhaoyun' && skin.id === '1') || (id === 'mo_zhugeliang' && skin.id === '4');
      expect((pose.waist[1] - pose.left[1]) * (inverted ? -1 : 1)).toBeGreaterThan(1.65 * pose.radius);
    }
  });

  it('先蓄势再扬袖，腰身和飘带依次跟随，结束后回到待机', () => {
    const idle = { sweep: 0, lean: 0, gust: 0, flourish: 0 };
    expect(poseAt(0)).toEqual(idle);
    expect(poseAt(.3).sweep).toBeLessThan(0);
    const high = poseAt(.96);
    expect(high.sweep).toBeCloseTo(1);
    expect(high.lean).toBeLessThan(poseAt(1.18).lean);
    expect(poseAt(1.18).gust).toBeLessThan(poseAt(1.41).gust);
    expect(poseAt(1.9).sweep).toBeLessThan(0);
    expect(poseAt(2.75)).toEqual(idle);
    expect(poseAt(Infinity)).toEqual(idle);
  });

  it('循环首尾均睁眼，闭眼后自然睁开', () => {
    expect(blinkAt(0)).toBe(0);
    expect(blinkAt(period)).toBe(0);
    for (const start of [1.22, 4.63, 7.86]) {
      expect(blinkAt(start + .04)).toBeGreaterThan(0);
      expect(blinkAt(start + .09)).toBe(1);
      expect(blinkAt(start + .19)).toBeLessThan(1);
      expect(blinkAt(start + .25)).toBe(0);
    }
  });
});
