import { useLayoutEffect, useRef } from 'react';
import type { GameAction, GameEvent, PlayerState } from '../engine/types';
import { cardMoves } from './cardMoves';
import { impactDelay } from './timing';

function center(el: Element) {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, width };
}
type Point = ReturnType<typeof center>;

function flight(x: number, y: number, scale: number, tilt: number, turn: number) {
  return 'perspective(800px) translate(' + x + 'px,' + y + 'px) rotate(' + tilt +
    'deg) rotateY(' + turn + 'deg) scale(' + scale + ')';
}

// Capture only the cards committed by a local action, before React removes
// them from the scrollable strip. No pointer tracking or continuous layout.
export function useCardMotion(players: PlayerState[], events: GameEvent[], speed: number, disabled: boolean) {
  const table = useRef<HTMLElement>(null);
  const sources = useRef(new Map<string, Point>());
  const previous = useRef({ players, events: [] as GameEvent[] });
  const active = useRef(new Set<Animation>());

  function capture(action: GameAction) {
    sources.current.clear();
    if (disabled) return;
    const ids = 'cardIds' in action ? action.cardIds : 'cardId' in action ? [action.cardId] : [];
    for (const id of ids) {
      const el = id && table.current?.querySelector('.hand [data-card-id="' + id + '"]');
      if (el) sources.current.set(id, center(el));
    }
  }

  useLayoutEffect(() => {
    const animations = active.current;
    return () => {
      for (const animation of animations) animation.cancel();
      animations.clear();
    };
  }, [disabled]);

  useLayoutEffect(() => {
    const { players: before, events: lastBatch } = previous.current;
    previous.current = { players, events };
    const root = table.current;
    // Fast-forward commits its final batch with no events, including the
    // frame where the verdict switches the UI back to normal speed.
    if (!root || disabled || !events.length || events === lastBatch) return;
    const shows = events.filter(e => e.type === 'CARD_SHOWCASE').slice(-3);
    const moves = cardMoves(before, players, events).slice(0, 8);
    if (!shows.length && !moves.length) return;
    const deck = center(root.querySelector('.piles')!);
    const seats = new Map(Array.from(root.querySelectorAll<HTMLElement>('[data-seat-id]'),
      el => [el.dataset.seatId!, center(el)]));
    const origin = root.getBoundingClientRect();
    const play = (el: Element, frames: Keyframe[], duration: number, delay = 0, cleanup?: () => void) => {
      const a = el.animate(frames, { duration: duration / speed, delay: delay / speed, fill: 'backwards' });
      active.current.add(a);
      a.onfinish = a.oncancel = () => { active.current.delete(a); cleanup?.(); };
    };

    for (const [i, show] of shows.entries()) {
      const el = root.querySelector<HTMLElement>('[data-show-id="' + show.id + '"] .cast');
      if (!el) continue;
      const source = show.reveal === 'deck' ? deck : sources.current.get(show.card.id) ?? seats.get(show.actorId)!;
      const dest = center(el);
      const x = source.x - dest.x, y = source.y - dest.y;
      const flip = !!el.querySelector('.cast-reverse');
      const tilt = x < 0 ? -1 : 1;
      const delay = i * 55;
      // Opacity on preserve-3d flattens both faces into a mirrored front.
      // Keep the physical card visible at launch and turn it in mid-air.
      el.classList.add('in-flight');
      play(el, [
        { transform: flight(x, y, Math.min(1, source.width / dest.width), 7 * tilt, flip ? 180 : 0) },
        { transform: flight(x * .71, y * .7 - dest.width * .32, 1.09, 0, flip ? 159 : 0), offset: .21 },
        { transform: flight(x * .39, y * .38 - dest.width * .45, 1.15, -8 * tilt, flip ? 90 : 0), offset: .41 },
        { transform: flight(x * .07, y * .09 - 5, 1.18, -4 * tilt, 0), offset: .67 },
        { transform: flight(0, 1, .96, 1, 0), offset: .86 },
        { transform: 'none' },
      ], 340, delay, () => el.classList.remove('in-flight'));
      el.parentElement?.querySelectorAll(':scope > :is(span,b)').forEach(label =>
        play(label, [{ opacity: 0 }, { opacity: 1 }], 140, delay + 218));
      const slot = root.querySelector('[data-installed="' + show.card.id + '"]');
      if (slot) play(slot, [
        { transform: 'scale(.6)', opacity: .3 },
        { transform: 'scale(1.26)', boxShadow: '0 0 16px #ffcc65', opacity: 1, offset: .4 },
        { transform: 'none' },
      ], 330, delay + 205);
    }

    const fragment = document.createDocumentFragment();
    for (const [i, move] of moves.entries()) {
      const from = move.from === 'deck' ? deck : sources.current.get(move.spentId ?? '') ?? seats.get(move.from)!;
      let to = move.to === 'discard' ? deck : seats.get(move.to)!;
      if (move.handId) {
        const el = root.querySelector('.hand [data-card-id="' + move.handId + '"]');
        if (el) {
          const point = center(el);
          const strip = el.parentElement!.getBoundingClientRect();
          if (point.x > strip.left && point.x < strip.right) to = point;
        }
      }
      const delay = Math.max(shows.length ? 170 : 0, impactDelay(events, move.to, 1)) + i * 53;
      const card = document.createElement('i');
      card.className = 'flying-card';
      card.ariaHidden = 'true';
      card.style.left = from.x - origin.left + 'px';
      card.style.top = from.y - origin.top + 'px';
      fragment.appendChild(card);
      const x = to.x - from.x, y = to.y - from.y;
      const sign = x >= 0 ? 1 : -1;
      play(card, [
        { transform: flight(0, 0, .52, -35 * sign, 60), opacity: 0 },
        { transform: flight(x * .45, y * .45 - 27, 1, -18 * sign, 0), opacity: 1, offset: .42 },
        { transform: flight(x * .88, y * .87 - 9, .84, 6 * sign, 4), opacity: 1, offset: .8 },
        { transform: flight(x, y, .3, 18 * sign, 16), opacity: 0 },
      ], move.to === 'discard' ? 280 : 380, delay, () => card.remove());
    }
    root.appendChild(fragment);
    sources.current.clear();
  }, [players, events, speed, disabled]);

  return { table, capture };
}
