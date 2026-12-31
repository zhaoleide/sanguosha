import { useLayoutEffect, useState } from 'react';
import { Crosshair, Info, Layers, Scan, Swords } from 'lucide-react';
import { CARD_META } from '../engine/cards';
import { effectiveDelayedName, getAttackRange, getHandLimit, hasKongchengImmunity } from '../engine/gameEngine';
import { HEROES, ROLE_META } from '../engine/heroes';
import type { CardInstance, GameEvent, PlayerState, RoleId } from '../engine/types';
import { impactDelay } from '../vfx/timing';
import { Banner, face, Hp, usePanel } from './Shared';

export const GUESS_ORDER: Array<RoleId | 'unknown'> = ['unknown', 'loyalist', 'rebel', 'renegade'];

interface Props {
  player: PlayerState;
  current: boolean;
  response: boolean;
  targetable: boolean;
  selected: number;
  distance?: number;
  inRange: boolean;
  events: GameEvent[];
  speed: number;
  reduced: boolean;
  fast: boolean;
  onTarget: () => void;
  onGuess: () => void;
  onEquip?: (card: CardInstance) => void;
  equipSelections: string[];
}

function feedback(ev: GameEvent, id: string) {
  if (ev.type === 'DEATH' && ev.playerId === id) return ['阵亡', 'death'];
  if (ev.type === 'SKILL_CUTIN' && ev.actorId === id) return [ev.skillName, 'skill'];
  if (!('targetId' in ev) || ev.targetId !== id) return;
  if (ev.type === 'HEAL') return ['+' + ev.amount, 'heal'];
  if (ev.type === 'DAMAGE') {
    const prefix = ev.isHpLoss ? '流失 ' : ev.element === 'fire' ? '火 ' : ev.element === 'thunder' ? '雷 ' : '';
    return [prefix + '−' + ev.amount, ev.isHpLoss ? 'loss' : 'damage', ev.element];
  }
  if (ev.type === 'DEFENSE') return [{ dodge: '闪避', guard: '格挡', counter: '抵消' }[ev.outcome], 'guard', ev.outcome];
}

interface Hit {
  id: string;
  text: string;
  kind: string;
  cue?: string;
  delay: number;
}

function SeatFeedback({ events, id, speed, reduced }: Pick<Props, 'events' | 'speed' | 'reduced'> & { id: string }) {
  const [hits, setHits] = useState<Hit[]>([]);
  useLayoutEffect(() => {
    const incoming: Hit[] = [];
    for (const ev of events) {
      const data = feedback(ev, id);
      if (!data) continue;
      const delay = reduced || ev.type === 'SKILL_CUTIN' ? 0 : impactDelay(events, id, speed);
      incoming.push({ id: ev.id, text: data[0], kind: data[1], cue: data[2], delay });
    }
    if (incoming.length) setHits(prev => [
      ...prev.filter(hit => !incoming.some(next => next.id === hit.id)), ...incoming,
    ].slice(-3));
  }, [events, id, reduced]);
  return <div className="feedback" aria-hidden="true">
    {hits.map(hit => <b key={hit.id} className={hit.kind} data-cue={hit.cue}
      style={{ animationDelay: hit.delay + 'ms' }}
      onAnimationStart={e => {
        if (reduced || (hit.kind !== 'damage' && hit.kind !== 'guard')) return;
        const art = e.currentTarget.closest('.portrait')?.querySelector('.seat-art');
        const frames = hit.cue === 'dodge' ? [0, -16, 6, 0] : hit.kind === 'guard' ? [0, -3, 1, 0] : [0, -6, 7, -3, 0];
        art?.animate(frames.map(x => ({ transform: 'translateX(' + x + '%)' })),
          { duration: 280 / speed, easing: 'ease-out' });
      }}
      onAnimationEnd={() => setHits(prev => prev.filter(item => item.id !== hit.id))}
    >{hit.text}</b>)}
  </div>;
}

export function HeroSeatCard({ player: p, current, response, targetable, selected, distance, inRange,
  events, speed, reduced, fast, onTarget, onGuess, onEquip, equipSelections }: Props) {
  const open = usePanel();
  const hero = HEROES[p.heroId];
  const guessed = p.guessedRole ?? 'unknown';
  const revealed = p.isHuman || p.roleRevealed;
  const role = revealed ? p.role : guessed;
  const inspect = () => open({ kind: 'hero', heroId: hero.id });
  const equipment = Object.values(p.equips).filter((c): c is CardInstance => !!c);
  return <section className={'seat s' + p.seat} aria-label={hero.name + '席位'}
    data-active={current && p.alive} data-responding={response} data-dead={!p.alive}
    data-target={targetable} data-picked={selected > 0}>
    <div className="portrait" data-seat-id={p.id}>
      <button className="seat-art" data-aim-id={targetable ? p.id : undefined} aria-label={(targetable ? '选择目标 ' : '查看武将 ') + hero.name}
        onClick={targetable ? onTarget : inspect}>
        <img src={face(hero.id)} alt="" draggable={false} />
        <Banner faction={hero.faction} />
        {!p.alive && <span className="fallen">阵亡</span>}
        {(targetable || selected > 0) && <span className="aim">{selected > 0 ? selected : <Crosshair />}</span>}
        <span className="seat-name">{hero.name}</span>
        <Hp hp={p.hp} max={p.maxHp} />
      </button>
      {revealed ? <span className={'role-token ' + role}>{ROLE_META[p.role].label}</span> :
        <button className={'role-token hidden-role ' + role} onClick={onGuess}
          aria-label={'标记' + hero.name + '身份，当前' + (role === 'unknown' ? '未知' : '猜测' + ROLE_META[role].label)}
          title="点击循环标记推测的身份">{role === 'unknown' ? '？' : '猜' + ROLE_META[role].short}</button>}
      {targetable && <button className="inspect-seat" aria-label={'查看武将 ' + hero.name} onClick={inspect}><Info /></button>}
      <div className="conditions">
        {p.judges.map(c => <button key={c.id} data-installed={c.id} onClick={() => open({ kind: 'card', card: c })}
          title={CARD_META[effectiveDelayedName(c)].title}>{effectiveDelayedName(c) === 'lebusishu' ? '乐' : '兵'}</button>)}
        {p.jiuActive && <span>酒</span>}{p.skillsLost && <span>断肠</span>}
        {p.alive && hasKongchengImmunity(p) && <span>空城</span>}
      </div>
      {!fast && <SeatFeedback key={reduced ? 'still' : 'full'} id={p.id}
        events={events} speed={speed} reduced={reduced} />}
    </div>
    <div className="seat-stats">
      <span title="手牌数"><Layers />{p.hand.length}{p.isHuman && '/' + getHandLimit(p)}</span>
      {p.isHuman ? <span title="攻击范围"><Swords />{p.unlimitedRangeThisTurn ? '∞' : getAttackRange(p)}</span> :
        distance !== undefined && <span className={inRange ? 'in-range' : ''} title="与你的距离"><Scan />{distance}</span>}
    </div>
    {!!equipment.length && <div className="equipment">{equipment.map(c =>
      <button key={c.id} data-installed={c.id} title={CARD_META[c.name].title} aria-label={(onEquip ? '选择装备 ' : '查看装备 ') + CARD_META[c.name].title}
        aria-pressed={onEquip ? equipSelections.includes(c.id) : undefined}
        onClick={() => onEquip ? onEquip(c) : open({ kind: 'card', card: c })}>
        <i>{CARD_META[c.name].glyph}</i><span>{CARD_META[c.name].title}</span>
      </button>)}
    </div>}
  </section>;
}
