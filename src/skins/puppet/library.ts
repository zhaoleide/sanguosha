import type { Plan } from './notation';
import { first } from './marks/first';
import { ladies } from './marks/ladies';
import { vanguard } from './marks/vanguard';
import { eclipse } from './marks/eclipse';
import { founders } from './marks/founders';
import { river } from './marks/river';
import { dynasty } from './marks/dynasty';
import { scarlet } from './marks/scarlet';

// The portrait and its contours are requested together. Keeping the large
// lists of path vertices in separate chunks avoids loading the whole gallery
// for the first skin, and works on the static site without a data service.
const volumes: [Record<string, Plan>, () => Promise<{ default: Record<string, string[]> }>][] = [
  [first, () => import('./paths/first.json')],
  [ladies, () => import('./paths/ladies.json')],
  [vanguard, () => import('./paths/vanguard.json')],
  [eclipse, () => import('./paths/eclipse.json')],
  [founders, () => import('./paths/founders.json')],
  [river, () => import('./paths/river.json')],
  [dynasty, () => import('./paths/dynasty.json')],
  [scarlet, () => import('./paths/scarlet.json')],
];

export const performances = new Map<string, Plan>();
const drawings = new Map<string, (typeof volumes)[number][1]>();
for (const [plans, load] of volumes) {
  for (const [key, plan] of Object.entries(plans)) {
    if (performances.has(key)) throw new Error('Duplicate animation: ' + key);
    performances.set(key, plan);
    drawings.set(key, load);
  }
}

export async function performanceFor(key: string) {
  const plan = performances.get(key);
  const load = drawings.get(key);
  if (!plan || !load) throw new Error('Missing animation: ' + key);
  const paths = (await load()).default[key];
  return { plan, paths };
}
