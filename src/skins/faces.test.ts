import { describe, expect, it } from 'vitest';
import { HERO_LIST } from '../engine/heroes';
import { choicesFor } from './catalog';
import { faceFor, blink, articulation } from './expression';

describe('席位表情', () => {
  it('每张内置脸图都有独立的眼角与唇线，不对自选图片猜测五官位置', () => {
    const all=new Set();
    for(const hero of HERO_LIST) for (const skin of choicesFor(hero.id)) {
      const anchors=faceFor(hero.id,skin.id)!;
      expect(anchors).toBeDefined();
      expect(faceFor(hero.id,'custom')).toBeUndefined();
      for (const feature of anchors) {
        const [x,y,x2,y2,mx,my,gap]=feature;
        expect(x>=0 && x2<=240 && y>=0 && y<=288 && y2>=0 && y2<=288).toBe(true);
        expect(mx>=0 && mx<=240 && my>=0 && my<=288 && gap>=0).toBe(true);
        expect(Math.hypot(x-x2,y-y2)).toBeLessThan(60);
      }
      all.add(JSON.stringify(anchors));
    }
    expect(all.size).toBe(312);
  });
  it('眼睛自然闭合后张开，音量驱动开口，张口呐喊的画像只做有限的下颌动作', () => {
    expect(blink(0)).toBe(0);
    expect(blink(.09)).toBe(1);
    expect(blink(.25)).toBe(0);
    expect(articulation(0,22,0)).toBe(0);
    expect(articulation(1,22,0)).toBeGreaterThan(2);
    expect(articulation(1,25,22)).toBeLessThan(articulation(1,25,2));
  });
});
