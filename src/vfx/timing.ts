import type { GameEvent } from '../engine/types';

export const shotDuration = 355;
export const arrival = .8;
export const strikeInterval = 335;
type Shot = Extract<GameEvent, { type: 'VFX_SHOT' }>;

// 天征 resolves up to three strikes in one step. A rescue, dodge or other
// response starts a new batch, so it never waits for an earlier animation.
export function flightDelay(events: GameEvent[], shot: Shot, speed: number): number {
  if (shot.charged) return 185 / speed;
  if (shot.style !== 'halberd') return 0;
  let prior = 0;
  for (const e of events) {
    if (e.id === shot.id) break;
    if (e.type === 'VFX_SHOT' && e.style === 'halberd') prior++;
  }
  return prior * strikeInterval / speed;
}

export function impactDelay(events: GameEvent[], targetId: string, speed: number, impact?: GameEvent): number {
  let incoming: Shot | undefined;
  for (const e of events) {
    if (e.id === impact?.id) break;
    if (e.type === 'VFX_SHOT' && e.toId === targetId && e.fromId !== targetId) incoming = e;
  }
  return incoming ? flightDelay(events, incoming, speed) + shotDuration * arrival / speed : 0;
}
