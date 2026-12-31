import { useLayoutEffect, useRef, type RefObject } from 'react';
import { CARD_META } from '../engine/cards';
import type { CardInstance, GameAction, GameState } from '../engine/types';

export interface DragPlay {
  card: CardInstance;
  // No seats means the card can be dropped on the table itself.
  targets: string[];
  play: (id?: string) => GameAction | undefined;
}

interface Controls {
  state: GameState;
  drag: (id: string) => DragPlay | undefined;
  select: (id: string | null) => void;
  dispatch: (action: GameAction) => void;
  cancel: () => void;
  shortcut: (key: string) => void;
}

// Pointer capture keeps touch and mouse on the same path. Horizontal swipes
// belong to the scrollable hand. An unconfirmed drop never spends a card.
export function useBattleControls(root: RefObject<HTMLElement | null>, controls: Controls) {
  const current = useRef(controls);
  const marker = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    current.current = controls;
  });
  useLayoutEffect(() => {
    const table = root.current!;
    const ghost = marker.current!;
    let held:
      | (DragPlay & { x: number; y: number; id: number; state: GameState; active: boolean; el: HTMLElement })
      | undefined;
    let aimed: HTMLElement | null = null;
    let suppress: number | undefined;

    function end(clear: boolean) {
      if (held?.active) {
        if (clear) current.current.select(null);
        ghost.hidden = true;
        delete table.dataset.drag;
        if (aimed) delete aimed.dataset.drop;
        aimed = null;
        suppress = held.id;
      }
      if (held?.el.hasPointerCapture(held.id)) held.el.releasePointerCapture(held.id);
      held = undefined;
    }
    function stop() {
      end(true);
    }
    function down(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary) return;
      suppress = undefined;
      if (!(e.target instanceof Element)) return;
      const el = e.target.closest<HTMLElement>('.hand .card-paper:enabled');
      const id = el?.parentElement?.dataset.cardId;
      if (!el || !id) return;
      const action = current.current.drag(id);
      if (action)
        held = {
          ...action,
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          el,
          state: current.current.state,
          active: false,
        };
    }
    function hit(x: number, y: number) {
      const el = document.elementFromPoint(x, y);
      const seat = el?.closest<HTMLElement>('[data-aim-id], [data-seat-id]');
      const id = seat?.dataset.aimId ?? seat?.dataset.seatId;
      if (id && held?.targets.includes(id)) return id;
      if (!held?.targets.length && el?.closest('.arena')) return '';
    }
    function move(e: PointerEvent) {
      if (!held || held.id !== e.pointerId) return;
      if (held.state !== current.current.state || document.querySelector('dialog[open]')) return stop();
      const x = e.clientX,
        y = e.clientY;
      if (!held.active) {
        const dx = Math.abs(x - held.x),
          dy = Math.abs(y - held.y);
        if (Math.hypot(dx, dy) < 9) return;
        if (e.pointerType === 'touch' && dx > dy) {
          held = undefined;
          return;
        }
        held.el.setPointerCapture(e.pointerId);
        held.active = true;
        table.dataset.drag = 'true';
        current.current.select(held.card.id);
        ghost.textContent = CARD_META[held.card.name].title;
        ghost.hidden = false;
      }
      const target = hit(x, y);
      if (aimed) delete aimed.dataset.drop;
      aimed = target ? table.querySelector('[data-seat-id="' + target + '"]') : null;
      if (aimed) aimed.dataset.drop = 'true';
      ghost.dataset.ready = String(target !== undefined);
      ghost.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%, -135%)';
    }
    function up(e: PointerEvent) {
      if (!held || held.id !== e.pointerId) return;
      const target = hit(e.clientX, e.clientY);
      const action =
        held.active &&
        held.state === current.current.state &&
        !document.querySelector('dialog[open]') &&
        target !== undefined &&
        held.play(target || undefined);
      end(!action);
      if (action) current.current.dispatch(action);
    }
    function click(e: MouseEvent) {
      // A captured pointer may emit a synthetic click even after releasing on a seat.
      if (suppress === undefined || !e.detail) return;
      suppress = undefined;
      e.preventDefault();
      e.stopPropagation();
    }
    function cancel(e: MouseEvent) {
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      stop();
      current.current.cancel();
    }
    function key(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.isComposing ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey ||
        e.defaultPrevented ||
        document.querySelector('dialog[open]') ||
        (e.target instanceof Element && e.target.closest('input, select, textarea, [contenteditable]'))
      )
        return;
      const key = e.key.toLowerCase();
      if (!['a', 's', 'e', 'escape'].includes(key)) return;
      e.preventDefault();
      if (key === 'escape') {
        stop();
        current.current.cancel();
      } else if (!held) current.current.shortcut(key);
    }
    table.addEventListener('pointerdown', down);
    table.addEventListener('contextmenu', cancel);
    table.addEventListener('click', click, true);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    window.addEventListener('keydown', key);
    return () => {
      end(false);
      table.removeEventListener('pointerdown', down);
      table.removeEventListener('contextmenu', cancel);
      table.removeEventListener('click', click, true);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
      window.removeEventListener('keydown', key);
    };
  }, [root]);
  return marker;
}
