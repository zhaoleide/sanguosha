import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERO_LIST } from '../engine/heroes';
import { choicesFor } from './catalog';

describe('内置皮肤资源', () => {
  it.each(HERO_LIST)('$name 的立绘和头像均为独立的 WebP 文件', hero => {
    const images = new Set();
    for (const skin of choicesFor(hero.id)) {
      for (const path of [skin.portrait, skin.face]) {
        const url = new URL(path, 'https://example.org/sanguosha/');
        expect(url.pathname, path).toMatch(/^\/sanguosha\/assets\//);
        const file = readFileSync(join('public/game', path));
        expect(file.toString('ascii', 8, 12), path).toBe('WEBP');
        images.add(file.toString('base64'));
      }
    }
    expect(images.size).toBe(12);
  });
});

it.each(['moon', 'silk'])('绯月倾城动态贴图 %s 已打包为 WebP', name => {
  const file = readFileSync('public/game/assets/skins/diaochan/' + name + '.webp');
  expect(file.toString('ascii', 8, 12)).toBe('WEBP');
});

it.each(HERO_LIST)('$name 的动态贴图为与画幅匹配的无损 WebP', ({ id }) => {
  for (const skin of choicesFor(id)) {
    if (!skin.motion || (id === 'diaochan' && skin.id === '5')) continue;
    const path = join('public/game', skin.portrait.replace(/\.webp$/, '-rig.webp'));
    const rig = readFileSync(path);
    expect(rig.toString('ascii', 12, 16), path).toBe('VP8L');
    const bits = rig.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >>> 14) & 0x3fff) + 1;
    expect([width, height], path).toEqual(skin.id === 'original' ? [512, 768] : skin.id === '5' ? [540, 360] : [360, 480]);
  }
});

it.each(['sky', 'silk'])('天镜司月的分层贴图 %s 可随原画加载', name => {
  const path = choicesFor('shen_diaochan')[0].portrait.replace(/\.webp$/, '-' + name + '.webp');
  const file = readFileSync(join('public/game', path));
  expect(file.toString('ascii', 8, 12)).toBe('WEBP');
});
