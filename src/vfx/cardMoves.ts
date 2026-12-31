import type { GameEvent, PlayerState } from '../engine/types';

export interface CardMove {
  from: string;
  to: string;
  handId?: string;
  spentId?: string;
}

// Compare zones only after a step is committed. For other players no face or
// hand index is ever passed to the renderer, even for steals and exchanges.
export function cardMoves(before: PlayerState[], after: PlayerState[], events: GameEvent[]): CardMove[] {
  const shown = new Set(events.flatMap(e => e.type === 'CARD_SHOWCASE' ? [e.card.id] : []));
  const owners = new Map<string, string>();
  const moves: CardMove[] = [];
  for (const p of before) {
    for (const card of [...p.hand, ...p.stored, ...p.stars, ...p.judges, ...Object.values(p.equips)]) {
      if (card) owners.set(card.id, p.id);
    }
  }
  for (const p of after) {
    for (const card of p.hand) {
      const from = owners.get(card.id) ?? 'deck';
      owners.delete(card.id);
      if (from !== p.id) moves.push({ from, to: p.id, handId: p.isHuman ? card.id : undefined });
    }
    for (const card of [...p.stored, ...p.stars, ...p.judges, ...Object.values(p.equips)]) {
      if (card) owners.delete(card.id);
    }
  }
  for (const [id, from] of owners) {
    if (!shown.has(id)) moves.push({ from, to: 'discard', spentId: from === before[0].id ? id : undefined });
  }
  return moves;
}
