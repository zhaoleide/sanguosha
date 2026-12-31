import { useLayoutEffect, useRef } from 'react';
import type { GameEvent, GameState } from '../engine/types';
import { atmosphere, type Stage } from './atmosphere';
import { fieldCues, readField, type Cue, type Field } from './field';
import { legend } from './legends';
import { reaction, reactSeats } from './reactions';

const local = new Set<Cue['kind']>(['charge', 'draw', 'miss', 'burn', 'shatter', 'heavy']);

function director(canvas: HTMLCanvasElement, c: CanvasRenderingContext2D) {
  const root = canvas.parentElement!;
  const arena = root.querySelector<HTMLElement>('.arena')!;
  const stage: Stage = { c, w: 0, h: 0, unit: 1, seats: new Map() };
  let dirty = true;
  let height = 0;
  let pending = 0;
  let effects: (Cue & { start: number })[] = [];
  let field: Field = { dream: false, runes: [], bonds: [] };
  let prev = 0;
  let alive = false;
  const animations = new Set<Animation>();
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  resize.observe(root);
  resize.observe(arena);

  function layout() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const r = Math.min(devicePixelRatio || 1, 1.55, Math.sqrt(1840000 / (box.width * box.height)));
    const w = Math.round(box.width * r),
      h = Math.round(box.height * r);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    c.setTransform(r, 0, 0, r, 0, 0);
    height = box.height;
    stage.w = box.width;
    stage.h = arena.getBoundingClientRect().height;
    stage.seats.clear();
    for (const el of root.querySelectorAll<HTMLElement>('[data-seat-id]')) {
      const b = el.getBoundingClientRect();
      const face = el.querySelector('img') ?? undefined;
      stage.seats.set(el.dataset.seatId!, {
        x: b.left - box.left + b.width / 2,
        y: b.top - box.top + b.height / 2,
        radius: b.width / 2,
        face,
      });
    }
    stage.unit = Math.max(0.44, Math.min(1.35, stage.h / 495, stage.w / 799));
    dirty = false;
  }
  function draw(now: number) {
    pending = 0;
    effects = effects.filter((e) => now < e.start + e.duration);
    if (dirty) layout();
    const interval = effects.length ? 1000 / 62 : 1000 / 26;
    if (now - prev >= interval || (!alive && !effects.length)) {
      prev = now;
      c.clearRect(0, 0, stage.w, height);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      if (alive) atmosphere(stage, field, now / 1000);
      for (const cue of effects) {
        if (now < cue.start || !stage.seats.has(cue.from) || !stage.seats.has(cue.to)) continue;
        c.save();
        const t = (now - cue.start) / cue.duration;
        if (local.has(cue.kind)) reaction(stage, cue, t);
        else legend(stage, cue, t);
        c.restore();
      }
    }
    if (alive || effects.length) pending = requestAnimationFrame(draw);
  }
  function wake() {
    if (!pending) pending = requestAnimationFrame(draw);
  }
  return {
    refresh(state: GameState) {
      field = readField(state);
      const had = alive;
      alive = !!(field.sky || field.dream || field.runes.length || field.bonds.length);
      if (alive || had) wake();
    },
    play(state: GameState, events: GameEvent[], speed: number) {
      if (!events.length) return;
      const now = performance.now();
      for (const anim of reactSeats(root, events, speed)) {
        animations.add(anim);
        anim.onfinish = anim.oncancel = () => animations.delete(anim);
      }
      const cues = fieldCues(state, events, speed);
      if (!cues.length) return;
      dirty = true;
      // If the player acts during a cut-in, retain impacts already in flight
      // but let the new full-table performance take the foreground.
      const ritual = cues.some((k) => k.duration * speed >= 1400);
      if (ritual) effects = effects.filter((e) => e.duration * speed < 1400);
      effects = effects.concat(cues.map((cue) => ({ ...cue, start: now + cue.delay }))).slice(-32);
      wake();
    },
    dispose() {
      resize.disconnect();
      cancelAnimationFrame(pending);
      for (const anim of animations) anim.cancel();
      canvas.width = canvas.height = 1;
    },
  };
}

type Props = { state: GameState; events: GameEvent[]; reduced: boolean; speed: number };
export function RealmCanvas({ state, events, reduced, speed }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fx = useRef<ReturnType<typeof director> | null>(null);
  // Identity guessing changes state without a new batch of game events.
  const last = useRef<GameEvent[] | null>(null);
  useLayoutEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!ref.current || !c || reduced) return;
    fx.current = director(ref.current, c);
    return () => {
      fx.current?.dispose();
      fx.current = null;
      last.current = null;
    };
  }, [reduced]);
  useLayoutEffect(() => {
    fx.current?.refresh(state);
    if (events !== last.current) fx.current?.play(state, events, speed);
    last.current = events;
  }, [state, events, speed, reduced]);
  return <canvas className="realm" width="1" height="1" ref={ref} aria-hidden="true" />;
}
