import { expect, it } from 'vitest';
import { HERO_LIST } from '../engine/heroes';
import { recordings } from './recordings';
import { repertoire } from './voiceBook';

it('语音索引逐句覆盖所有武将，同一音包的片段连续且不重叠', () => {
  expect(Object.keys(recordings)).toHaveLength(HERO_LIST.length);
  const offsets = new Map<number, number>();
  for (const { id } of HERO_LIST) {
    const [pack, start, ...ends] = recordings[id]!;
    expect(start, id).toBe(offsets.get(pack) ?? 0);
    expect(ends, id).toHaveLength(repertoire(id).length);
    let position = start;
    for (const end of ends) {
      expect(end - position, id).toBeGreaterThan(2000);
      position = end;
    }
    offsets.set(pack, position);
  }
  expect(offsets.size).toBe(13);
});
