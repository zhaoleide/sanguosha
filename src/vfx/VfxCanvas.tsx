import { useLayoutEffect, useRef } from 'react';
import type { GameEvent } from '../engine/types';
import { flightDelay, impactDelay } from './timing';
import { impact, type Impact } from './impacts';
import { cardArt, preloadMotif } from './motifs';
import type { Point } from './paint';
import { shot, trailDuration } from './projectiles';

type Effect = Impact | Extract<GameEvent, { type: 'VFX_SHOT' }>;

interface Clip { ev: Effect; start: number; duration: number }
type Props = { events: GameEvent[]; reduced: boolean; speed: number };

function timeline(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d');
  preloadMotif('cut');
  preloadMotif('dragon');
  preloadMotif('arrows');
  let clips: Clip[] = [];
  let raf = 0;
  let dirty = true;
  let scale = 1;
  const seats = new Map<string, Point>();
  const observer = new ResizeObserver(() => { dirty = true; });
  if (canvas.parentElement) observer.observe(canvas.parentElement);

  function layout() {
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2600000 / Math.max(1,bounds.width*bounds.height)));
    const w = Math.round(bounds.width * ratio), h = Math.round(bounds.height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
    }
    c?.setTransform(ratio,0,0,ratio,0,0);
    seats.clear();
    for (const el of canvas.parentElement!.querySelectorAll<HTMLElement>('[data-seat-id]')) {
      const box = el.getBoundingClientRect();
      scale = Math.min(1.25,box.width / 135);
      seats.set(el.dataset.seatId!, { x:box.left + box.width/2-bounds.left, y:box.top + box.height/2-bounds.top });
    }
    dirty = false;
  }

  function paint(now: number) {
    raf = 0;
    if (!c) return;
    if (dirty) layout();
    c.clearRect(0,0,canvas.width/c.getTransform().a,canvas.height/c.getTransform().d);
    clips = clips.filter(clip => now < clip.start + clip.duration);
    for (const { ev, start, duration } of clips) {
      if (now < start) continue;
      const time = (now-start)/duration;
      const t = ev.type === 'DAMAGE' && ev.charged
        ? time < .11 ? time : time < .25 ? .11 : .11 + (time - .25) * .89 / .75 : time;
      c.save();
      c.lineCap = 'round';
      if (ev.type === 'VFX_SHOT') {
        const from = seats.get(ev.fromId), to = seats.get(ev.toId);
        if (from && to) shot(c, from, to, ev.style, t, scale);
      } else {
        const at = seats.get(ev.type === 'JUDGE' ? ev.playerId : 'actorId' in ev ? ev.actorId : ev.targetId);
        if (at) impact(c,at,ev,t,scale);
      }
      c.restore();
    }
    if (clips.length) raf = requestAnimationFrame(paint);
  }
  return {
    push(events: GameEvent[], speed: number) {
      const now = performance.now();
      for (const ev of events) {
        if (ev.type === 'LOG' || ev.type === 'DEATH') continue;
        if (ev.type === 'CARD_SHOWCASE' && (ev.reveal || !cardArt[ev.effectiveName] ||
          events.some(e => e.type === 'SKILL_CUTIN' && e.actorId === ev.actorId))) continue;
        const delay = ev.type === 'VFX_SHOT' ? flightDelay(events, ev, speed)
          : 'targetId' in ev ? impactDelay(events, ev.targetId, speed, ev) : 0;
        const duration = ev.type === 'VFX_SHOT' ? trailDuration : ev.type === 'SKILL_CUTIN' && ev.major ? 870 : 565;
        clips.push({ ev, start: now + delay, duration: duration / speed });
      }
      if (clips.length > 32) clips = clips.slice(-32);
      if (clips.length && !raf) {
        dirty = true;
        raf = requestAnimationFrame(paint);
      }
    },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(raf);
      canvas.width = canvas.height = 1;
    },
  };
}

export function VfxCanvas({ events, reduced, speed }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fx = useRef<ReturnType<typeof timeline> | null>(null);
  const rate = useRef(speed);
  useLayoutEffect(() => { rate.current = speed; }, [speed]);
  useLayoutEffect(() => {
    if (reduced || !ref.current) return;
    fx.current = timeline(ref.current);
    return () => { fx.current?.dispose(); fx.current = null; };
  }, [reduced]);
  useLayoutEffect(() => { fx.current?.push(events,rate.current); }, [events]);
  return <canvas ref={ref} aria-hidden="true" className="fx" width="1" height="1" />;
}
