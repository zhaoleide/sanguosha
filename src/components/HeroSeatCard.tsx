import { Children, useLayoutEffect, useState, type ReactNode } from 'react';
import { Crosshair, Info, Layers, Scan, Swords } from 'lucide-react';
import { CARD_META } from '../engine/cards';
import { effectiveDelayedName, getAttackRange, hasKongchengImmunity } from '../engine/gameEngine';
import { HEROES, ROLE_META } from '../engine/heroes';
import type { CardInstance, GameEvent, PlayerState, RoleId } from '../engine/types';
import { impactDelay } from '../vfx/timing';
import type { omens } from './MythGuide';
import { Banner, Hp, usePanel } from './Shared';
import { SeatPortrait } from './SeatPortrait';

export const GUESS_ORDER: Array<RoleId | 'unknown'> = ['unknown', 'loyalist', 'rebel', 'renegade'];

interface Props {
  player: PlayerState;
  side: string;
  marked?:boolean;
  handLimit: number;
  marks: ReturnType<typeof omens>;
  current: boolean;
  response: boolean;
  targetable: boolean;
  forecast?: string;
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
  series: boolean;
  count?: number;
}

function SeatFeedback({ events, id, speed, reduced }: Pick<Props, 'events' | 'speed' | 'reduced'> & { id: string }) {
  const [hits, setHits] = useState<Hit[]>([]);
  useLayoutEffect(() => {
    const incoming: Hit[] = [];
    const repeat = events.filter(e => e.type === 'VFX_SHOT' && e.style === 'halberd' && e.toId === id).length > 1;
    for (const ev of events) {
      const data = feedback(ev, id);
      if (!data || (data[1] === 'skill' && incoming.some(hit => hit.kind === 'skill' && hit.text === data[0]))) continue;
      const delay = reduced || ev.type === 'SKILL_CUTIN' ? 0 : impactDelay(events, id, speed, ev);
      const series = repeat && (ev.type === 'DAMAGE' || ev.type === 'DEFENSE');
      if (series && reduced) {
        const prior = incoming.find(hit => hit.count && hit.text === data[0]);
        if (prior) {
          prior.count = (prior.count ?? 1) + 1;
          continue;
        }
      }
      incoming.push({ id: ev.id, text: data[0], kind: data[1], cue: data[2], delay, series: series && !reduced,
        count: series && reduced ? 1 : undefined });
    }
    if (incoming.length) setHits(prev => [
      ...prev.filter(hit => !incoming.some(next => next.id === hit.id)), ...incoming,
    ].slice(-3));
  }, [events, id, reduced]);
  return <div className="feedback" aria-hidden="true">
    {hits.map(hit => <b key={hit.id} className={hit.kind} data-cue={hit.cue} data-series={hit.series || undefined}
      style={{ animationDelay: hit.delay + 'ms' }}
      onAnimationEnd={() => setHits(prev => prev.filter(item => item.id !== hit.id))}
    >{hit.text}{hit.count && hit.count > 1 ? ' ×' + hit.count : ''}</b>)}
  </div>;
}

function Conditions({ children, name, inspect }: { children: ReactNode; name: string; inspect: () => void }) {
  const marks = Children.toArray(children);
  if (!marks.length) return null;
  return <div className="conditions" data-many={marks.length > 3}>
    {marks}
    {marks.length > 1 && <button className="more-conditions" title="查看全部状态和场上牌"
      aria-label={'查看' + name + '的全部' + marks.length + '项状态'} onClick={inspect}>+{marks.length - 1}</button>}
  </div>;
}

export function HeroSeatCard({ player: p, side, marked, handLimit, marks, current, response, targetable, forecast, selected, distance, inRange,
  events, speed, reduced, fast, onTarget, onGuess, onEquip, equipSelections }: Props) {
  const open = usePanel();
  const hero = HEROES[p.heroId];
  const guessed = p.guessedRole ?? 'unknown';
  const revealed = p.isHuman || p.roleRevealed;
  const role = revealed ? p.role : guessed;
  const inspect = () => open({ kind: 'hero', heroId: hero.id });
  const equipment = Object.values(p.equips).filter((c): c is CardInstance => !!c);
  return <section className={'seat s' + p.seat} data-chain={p.chained} data-face-down={p.faceDown} data-long={hero.name.length > 3} aria-label={hero.name + '席位'}
    data-locked={marked&&p.alive} data-active={current && p.alive} data-responding={response} data-dead={!p.alive}
    data-target={targetable} data-picked={selected > 0}>
    <div className="portrait" data-seat-id={p.id}>
      <button className="seat-art" data-aim-id={targetable ? p.id : undefined} aria-label={(targetable ? '选择目标 ' : '查看武将 ') + hero.name}
        onClick={targetable ? onTarget : inspect}>
        <SeatPortrait player={p} fast={fast} />
        <Banner faction={hero.faction} />
        {!p.alive && <span className="fallen">阵亡</span>}
        {(targetable || selected > 0) && <span className="aim">{selected > 0 ? selected : <Crosshair />}</span>}
        {forecast && <span className="forecast" title="预计命中效果，未计闪避、转移或回应">预计 {forecast}</span>}
        <span className="seat-name">{hero.name}</span>
        <Hp hp={p.hp} max={p.maxHp} />
        {marked&&p.alive&&<span className="target-omen" title="已被首领蓄势锁定"><Crosshair size={14}/></span>}
      </button>
      {revealed ? <span className={'role-token ' + role}>{side}</span> :
        <button className={'role-token hidden-role ' + role} onClick={onGuess}
          aria-label={'标记' + hero.name + '身份，当前' + (role === 'unknown' ? '未知' : '猜测' + ROLE_META[role].label)}
          title="点击循环标记推测的身份">{role === 'unknown' ? '？' : '猜' + ROLE_META[role].short}</button>}
      {targetable && <button className="inspect-seat" aria-label={'查看武将 ' + hero.name} onClick={inspect}><Info /></button>}
      <Conditions name={hero.name} inspect={inspect}>
        {marks.map(mark => <button key={mark.name} data-form={mark.form} className="omen" title={mark.detail}
          aria-label={hero.name + ' · ' + mark.name + '，查看详情'} onClick={inspect}>{mark.name}</button>)}
        {p.judges.map(c => <button key={c.id} data-installed={c.id} onClick={() => open({ kind: 'card', card: c })}
          title={CARD_META[effectiveDelayedName(c)].title}>{effectiveDelayedName(c) === 'lebusishu' ? '乐' : effectiveDelayedName(c) === 'shandian' ? '雷' : '兵'}</button>)}
        {p.chained && <span className="chain" title="属性伤害会在连环成员间传导">连</span>}
        {p.faceDown && <span title="下个回合翻回正面并跳过该回合">翻</span>}
        {p.silenced && <span title="当前回合武将技能失效">封</span>}
        {!!p.shield && <span className="ward" title={'剩余 '+p.shield+' 层，每次抵消 1 点伤害'}>盾{p.shield>1?p.shield:''}</span>}
        {!!p.rage && <span title="战意">战{p.rage}</span>}
        {!!p.stars.length && <span title="星盘">星{p.stars.length}</span>}
        {!!p.stored.length && <span title="木牛流马">储{p.stored.length}</span>}
        {p.awakened && <span title="已觉醒">醒</span>}
        {p.jiuActive && <span>酒</span>}{p.skillsLost && <span>断肠</span>}
        {p.alive && hasKongchengImmunity(p) && <span>空城</span>}
      </Conditions>
      {!fast && <SeatFeedback key={reduced ? 'still' : 'full'} id={p.id}
        events={events} speed={speed} reduced={reduced} />}
    </div>
    <div className="seat-stats">
      <span title="手牌数"><Layers />{p.hand.length}{p.isHuman && '/' + handLimit}</span>
      {p.isHuman ? <span title="攻击范围"><Swords />{getAttackRange(p) >= 99 ? '∞' : getAttackRange(p)}</span> :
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
