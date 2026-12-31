import type { GameEvent, GameState, Sky } from '../engine/types';
import { skyOwner } from '../engine/mythState';
import { flightDelay, impactDelay } from './timing';

type Bond = { kind: 'pact' | 'puppet'; from: string; to: string };
type Rune = { kind: 'mirror' | 'hunt' | 'ember' | 'abyss' | 'wing' | 'sleep'; id: string; full?: boolean };
export interface Field {
  bonds: Bond[];
  runes: Rune[];
  sky?: Sky;
  dream: boolean;
}

export function readField(state: GameState): Field {
  const field: Field = {
    bonds: [],
    runes: [],
    sky: skyOwner(state)?.myth.sky,
    dream: state.dreamSeat !== undefined,
  };
  const live = state.players.filter((p) => p.alive);
  const present = (id?: string) => id && live.find((p) => p.id === id && !p.skillsLost);
  const hearts = new Map<string, string>();
  for (const { id, myth } of live) {
    const owner = present(myth.moonOwner);
    if (owner) field.runes.push({ kind: 'mirror', id, full: owner.myth.moon === 2 });
    if (myth.bloodOwner && present(myth.bloodOwner)) {
      const partner = hearts.get(myth.bloodOwner);
      if (partner) field.bonds.push({ kind: 'pact', from: partner, to: id });
      else hearts.set(myth.bloodOwner, id);
    }
    if (myth.puppetOwner && present(myth.puppetOwner))
      field.bonds.push({ kind: 'puppet', from: myth.puppetOwner, to: id });
    if (myth.preyId && live.some((p) => p.id === myth.preyId)) field.runes.push({ kind: 'hunt', id: myth.preyId });
    if (present(myth.emberOwner)) field.runes.push({ kind: 'ember', id });
    if (present(myth.abyssOwner)) field.runes.push({ kind: 'abyss', id });
    if (present(myth.wingOwner)) field.runes.push({ kind: 'wing', id });
    if (present(myth.sleepOwner)) field.runes.push({ kind: 'sleep', id });
  }
  return field;
}

const rituals = {
  fenhui: 'moon',
  yueying: 'moon',
  suyue: 'reverse',
  duopo: 'mirror',
  tongming: 'mirror',
  qijin: 'dragon',
  yunteng: 'dragon',
  longxiang: 'dragon',
  gulong: 'bone',
  suoming: 'bone',
  liubi: 'arms',
  tianzheng: 'arms',
  bengshan: 'inferno',
  yuhuo: 'inferno',
  xingpan: 'seven',
  xingluo: 'seven',
  gaitian: 'seven',
  kuilei: 'puppeteer',
  xuansi: 'puppeteer',
  lingxi: 'river',
  yichao: 'river',
  luoshui: 'river',
  xuanchao: 'vortex',
  chenyuan: 'vortex',
  chaoyang: 'phoenix',
  fengyu: 'phoenix',
  niepan: 'rebirth',
  dieyu: 'swarm',
  youmeng: 'night',
} as const;
type Ritual = (typeof rituals)[keyof typeof rituals];
type CueKind =
  | Ritual
  | 'bleed'
  | 'pull'
  | 'descend'
  | 'charge'
  | 'draw'
  | 'heavy'
  | 'burn'
  | 'lightning'
  | 'miss'
  | 'shatter';
export interface Cue {
  kind: CueKind;
  from: string;
  to: string;
  delay: number;
  duration: number;
}

export function fieldCues(state: GameState, events: GameEvent[], speed: number): Cue[] {
  const result: Cue[] = [];
  const add = (kind: CueKind, from: string, to: string, duration: number, delay = 0) =>
    result.push({ kind, from, to, duration: duration / speed, delay: delay / speed });
  const shots = events.filter((e) => e.type === 'VFX_SHOT');
  const skills = events.filter((e) => e.type === 'SKILL_CUTIN');
  const seen = new Set<string>();
  for (const e of events) {
    if (e.type === 'SKILL_CUTIN' && e.major) {
      const kind = rituals[e.skillId as keyof typeof rituals];
      if (!kind || (kind === 'moon' && skills.some((s) => s.skillId === 'suyue'))) continue;
      if (seen.has(e.actorId + kind)) continue;
      seen.add(e.actorId + kind);
      const path =
        kind === 'river' ? shots.find((s) => s.style === 'tide') : shots.find((s) => s.fromId === e.actorId);
      const pit = kind === 'vortex' && shots.find((s) => s.style === 'abyss' && s.toId === e.actorId);
      const from = kind === 'river' && path ? path.fromId : e.actorId;
      const target = pit ? pit.fromId : e.skillId === 'yichao' ? path?.toId : (e.targetIds?.[0] ?? path?.toId);
      add(kind, from, target ?? from, kind === 'dragon' ? 840 : 1430);
    } else if (e.type === 'VFX_SHOT') {
      const delay = flightDelay(events, e, 1);
      if (e.charged && !seen.has('charge' + e.fromId)) {
        seen.add('charge' + e.fromId);
        add('charge', e.fromId, e.toId, 290);
      }
      if (['slash', 'spear', 'fire', 'thunder', 'fang', 'phoenix'].includes(e.style))
        add('draw', e.fromId, e.toId, 405, delay);
      if (e.style === 'halberd') add('descend', e.fromId, e.toId, 670, delay);
      if (e.style === 'blood' && skills.some((s) => s.skillId === 'tongming' && s.major))
        add('bleed', e.fromId, e.toId, 770);
      if (e.style === 'strings' && events.some((s) => s.type === 'DAMAGE' && s.targetId === e.toId))
        add('pull', e.fromId, e.toId, 685);
      if (
        e.style === 'spear' &&
        state.players.some((p) => p.id === e.fromId && p.heroId === 'shen_zhaoyun') &&
        !result.some((c) => c.kind === 'dragon' && c.from === e.fromId)
      )
        add('dragon', e.fromId, e.toId, 710);
    } else if (e.type === 'DAMAGE' && !e.isHpLoss) {
      const from = e.sourceId ?? e.targetId;
      const delay = impactDelay(events, e.targetId, 1, e);
      if (e.charged) add('heavy', from, e.targetId, 580, delay);
      if (e.element === 'thunder') add('lightning', from, e.targetId, 630, delay);
      if (e.element === 'fire') add('burn', from, e.targetId, 810, delay);
    } else if (e.type === 'DEFENSE' && e.outcome === 'dodge') {
      add('miss', e.targetId, e.targetId, 480, impactDelay(events, e.targetId, 1, e));
    } else if (e.type === 'DEATH') {
      add('shatter', e.playerId, e.playerId, 1140, 170 + impactDelay(events, e.playerId, 1, e));
    }
  }
  return result;
}
