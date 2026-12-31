import { describe, expect, it } from 'vitest';
import { HERO_LIST } from '../engine/heroes';
import { choicesFor, resolveSkin, readSelection } from './catalog';

describe('武将皮肤', () => {
  it('每人保留原画和五套独立皮肤，立绘与头像一一对应', () => {
    const paths = new Set<string>();
    for (const hero of HERO_LIST) {
      const skins = choicesFor(hero.id);
      expect(skins).toHaveLength(6);
      expect(skins[0].portrait).toBe(hero.portrait);
      expect(new Set(skins.map(s => s.name)).size).toBe(6);
      expect(new Set(skins.map(s => s.id)).size).toBe(6);
      for (const skin of skins) {
        expect(resolveSkin(hero.id, skin.id)).toEqual(skin);
        expect(skin.focus).toMatch(/^\d+% \d+%$/);
        paths.add(skin.face);
        paths.add(skin.portrait);
      }
    }
    expect(paths.size).toBe(HERO_LIST.length * 12);
  });

  it('读取有效的武将选择，忽略失效数据和陌生武将', () => {
    expect(readSelection('{"diaochan":"5","daqiao":4,"zhurong":"bad","lubu":"custom","ghost":"2"}'))
      .toEqual({ diaochan: '5', lubu: 'custom' });
    for (const invalid of [null, '{', 'null', '[]', '1']) expect(readSelection(invalid)).toEqual({});
    expect(resolveSkin('diaochan', 'bad').id).toBe('original');
  });

  it('自定义立绘独立于内置皮肤，找不到本地图时回退到原画', () => {
    const local = { portrait: 'local', face: 'thumb' };
    expect(choicesFor('zhenji', local)).toHaveLength(7);
    expect(resolveSkin('zhenji', 'custom', local).face).toBe('thumb');
    expect(resolveSkin('zhenji', 'custom').id).toBe('original');
    expect(resolveSkin('zhenji', '1', local)).toEqual(resolveSkin('zhenji', '1'));
  });
});
