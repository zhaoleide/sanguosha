import type { GameEvent } from '../engine/types';

type Skill = Extract<GameEvent, { type: 'SKILL_CUTIN' }>;

// When several triggers share a resolution (e.g. shield, full moon,
// reversal), keep the decisive action on screen instead of its setup.
const decisive = new Set(['suyue', 'tongming', 'gulong', 'tianzheng', 'gaitian', 'xuansi',
  'chenyuan', 'yichao', 'niepan', 'fengyu', 'youmeng']);

export function selectCutin(events: GameEvent[], humanId: string, responder?: string) {
  const skills = events.filter((e): e is Skill => e.type === 'SKILL_CUTIN' && e.major);
  return skills.find(s => s.skillId === 'suyue' || s.skillId === 'niepan') ??
    skills.find(s => decisive.has(s.skillId)) ?? skills.find(s => s.actorId === responder) ??
    skills.find(s => s.actorId === humanId) ?? skills[0];
}
