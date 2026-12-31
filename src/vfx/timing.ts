import type { GameEvent } from '../engine/types';

export const shotDuration = 355;
export const arrival = .8;

// A newly resolved response belongs to a new step, even if the previous
// projectile is still fading. Only a shot in this batch can delay this hit.
export function impactDelay(events: GameEvent[], targetId: string, speed: number): number {
  const incoming = events.some(e =>
    e.type === 'VFX_SHOT' && e.toId === targetId && e.fromId !== targetId);
  return incoming ? shotDuration * arrival / speed : 0;
}
