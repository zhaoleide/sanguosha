import { useState } from 'react';
import { ChevronLeft, ChevronRight, ScrollText } from 'lucide-react';
import { CARD_META, SUIT_LABEL, SUIT_SYMBOL, isRedSuit } from '../engine/cards';
import { getHeroName, getPlayer, getAttackRange, getHandLimit } from '../engine/gameEngine';
import { HEROES, ROLE_META, FACTION_META } from '../engine/heroes';
import type { CardInstance, GameAction, GameState, Suit } from '../engine/types';
import { CardArt, PlayingCard } from './PlayingCard';
import { Dialog, face, Panel, SkillList, usePanel } from './Shared';

interface Props {
  state: GameState;
  onDispatch: (action: GameAction) => void;
  onRematch: () => void;
  onBackToLobby: () => void;
}

function Guanxing({ cards, submit }: { cards: CardInstance[]; submit: (a: string[], b: string[]) => void }) {
  const [groups, setGroups] = useState([cards, [] as CardInstance[]]);
  function move(row: number, index: number, by: number) {
    const rows = groups.map(r => r.slice());
    const [card] = rows[row].splice(index, 1);
    if (by) rows[row].splice(index + by, 0, card);
    else rows[1 - row].push(card);
    setGroups(rows);
  }
  return <Dialog title="观星" className="guanxing" skill="guanxing">
    <p>点牌移到另一行，用左右箭头调整顺序。牌堆顶最左侧的牌最先使用。</p>
    {groups.map((line, row) => <div key={row} className="arrange-row">
      <h3>{row ? '牌堆底' : '牌堆顶'} · {line.length}</h3>
      <div className="choice-cards">
        {line.map((card, i) => <div key={card.id} className="arrange-card">
          <PlayingCard card={card} onClick={() => move(row, i, 0)} />
          <div>
            <button aria-label="左移" disabled={!i} onClick={() => move(row, i, -1)}><ChevronLeft /></button>
            <span>{i + 1}</span>
            <button aria-label="右移" disabled={i === line.length - 1} onClick={() => move(row, i, 1)}><ChevronRight /></button>
          </div>
        </div>)}
        {!line.length && <span className="muted">暂无置于此处的牌</span>}
      </div>
    </div>)}
    <footer><button className="gold" onClick={() => submit(groups[0].map(c => c.id), groups[1].map(c => c.id))}>确认牌序</button></footer>
  </Dialog>;
}

function Yiji({ state, limit, onDispatch }: Pick<Props, 'state' | 'onDispatch'> & { limit: number }) {
  const [ids, setIds] = useState<string[]>([]);
  const [recipient, choose] = useState<string | null>(null);
  const you = state.players[0];
  const give = (targetId: string | null) => onDispatch({
    type: 'SUBMIT_YIJI', playerId: you.id, cardIds: targetId ? ids : [], targetId,
  });
  return <Dialog title="遗计" className="tribute" skill="yiji">
    <p>将至多 {limit} 张手牌交给一名其他角色。已选 {ids.length} 张。</p>
    <div className="choice-cards">
      {you.hand.map(c => <PlayingCard key={c.id} card={c} selected={ids.includes(c.id)} onClick={() =>
        setIds(ids.includes(c.id) ? ids.filter(id => id !== c.id) : [...ids, c.id].slice(-limit))} />)}
    </div>
    <div className="recipients">{state.players.filter(p => p.alive && !p.isHuman).map(p =>
      <button className="secondary" key={p.id} onClick={() => choose(p.id)} aria-pressed={recipient === p.id}>
        <img alt="" src={face(p.heroId)} />{getHeroName(p)}<small>{p.hp}/{p.maxHp}</small>
      </button>)}</div>
    <footer>
      <button className="secondary" onClick={() => give(null)}>自己保留</button>
      <button className="gold" disabled={!ids.length || !recipient} onClick={() => give(recipient)}>赠予手牌</button>
    </footer>
  </Dialog>;
}

export function PromptModals({ state, onDispatch, onRematch, onBackToLobby }: Props) {
  const { prompt, winner, players } = state;
  const open = usePanel();
  const playerId = players[0].id;
  if (winner) {
    const won = winner.winnerIds.includes(playerId);
    return <Dialog title={won ? '此战告捷' : '惜败沙场'} className={'verdict ' + (won ? 'won' : '')}>
      <p>{winner.summary} · 第 {state.round} 轮</p>
      <div className="final-lineup">{players.map(p => <div key={p.id} data-won={winner.winnerIds.includes(p.id)}>
        <img src={face(p.heroId)} alt="" />
        <strong>{getHeroName(p)}{p.isHuman && ' · 你'}</strong>
        <span>{ROLE_META[p.role].label}</span><small>{p.alive ? '存活' : '阵亡'}</small>
      </div>)}</div>
      <footer>
        <button className="secondary" onClick={() => open({ kind: 'log' })}><ScrollText size={16} />战报</button>
        <button className="secondary" onClick={onBackToLobby}>返回选将</button>
        <button className="gold" onClick={onRematch}>再来一局</button>
      </footer>
    </Dialog>;
  }
  if (!prompt || prompt.playerId !== playerId) return null;
  switch (prompt.type) {
    case 'GUANXING_ARRANGE':
      return <Guanxing cards={prompt.cards} submit={(topCardIds, bottomCardIds) =>
        onDispatch({ type: 'SUBMIT_GUANXING', playerId, topCardIds, bottomCardIds })} />;
    case 'YIJI_GIVE':
      return <Yiji state={state} limit={prompt.maxCards} onDispatch={onDispatch} />;
    case 'PICK_TARGET_CARD':
      return <Dialog title="选择区域牌" className="zones">
        <p>{prompt.promptText}</p>
        {prompt.options.map(o => <button className="secondary" key={o.cardId}
          onClick={() => onDispatch({ type: 'SUBMIT_TARGET_CARD', playerId, zone: o.zone, cardId: o.cardId })}>
          {o.label}<ChevronRight size={18} />
        </button>)}
      </Dialog>;
    case 'FANJIAN_PICK_SUIT':
      return <Dialog title="反间" className="guess-suit" skill="fanjian">
        <p>{getHeroName(getPlayer(state, prompt.sourceId))} 交给你一张牌。猜错花色将受到 1 点伤害。</p>
        <div>{(Object.keys(SUIT_SYMBOL) as Suit[]).map(suit =>
          <button key={suit} onClick={() => onDispatch({ type: 'SUBMIT_FANJIAN_SUIT', playerId, suit })}>
            <strong className={isRedSuit(suit) ? 'red' : ''}>{SUIT_SYMBOL[suit]}</strong>{SUIT_LABEL[suit]}
          </button>)}</div>
      </Dialog>;
    default: return null;
  }
}

function Rules({ close }: { close: () => void }) {
  const [tab, select] = useState(0);
  return <Dialog title="规则与牌谱" close={close} className="rules">
    <div className="segments">{['身份与玩法', '基本牌', '锦囊', '装备'].map((t, i) =>
      <button key={i} aria-pressed={tab === i} onClick={() => select(i)}>{t}</button>)}</div>
    {!tab ? <>
      <p>五人身份局，主公先行。主公明牌，其余身份在阵亡时揭晓。点击对手的「？」可以给自己标记推测的身份。</p>
      {Object.values(ROLE_META).map(r => <p key={r.short}><b>{r.label}{r.short === '反' ? ' × 2' : ''}</b>　{r.goal}</p>)}
      <h3>一回合怎么玩</h3>
      <p>准备、判定、摸牌后进入出牌阶段。点击可用牌，按提示选择高亮目标。无需目标的牌会立即打出。响应时点牌即可打出，牌角的信息按钮可以查看用途。</p>
      <p>每回合通常可以出一张杀。相邻距离为 1，出杀距离受武器、坐骑和技能影响。点结束出牌后，按提示弃至手牌上限。濒死时可用桃救援，自己还可用酒。</p>
      <p>主公击杀忠臣会失去全部手牌和装备。你阵亡后可以旁观或快进至结算。</p>
    </> : <div className="catalog">{Object.values(CARD_META).filter(c =>
      tab === 1 ? c.category === 'basic' : tab === 2 ? c.category.includes('trick') : c.category === 'equip'
    ).map(c => <div key={c.name}>
      <CardArt name={c.name} /><div><b>{c.title}</b><p>{c.description}</p></div>
    </div>)}</div>}
  </Dialog>;
}

export function Panels({ panel, state, close, leave }: { panel: Panel; state?: GameState; close: () => void; leave: () => void }) {
  if (panel.kind === 'rules') return <Rules close={close} />;
  if (panel.kind === 'log' && state) return <Dialog title="战报 · 最近行动在前" close={close} className="records">
    {state.logs.slice().reverse().map(l => <p key={l.id} className={l.tone}><small>第 {l.round} 轮</small>{l.text}</p>)}
  </Dialog>;
  if (panel.kind === 'leave') return <Dialog title="返回选将" close={close}>
    <p>离开后本局进度会丢失，确定返回点将台吗？</p>
    <footer><button className="secondary" onClick={close}>继续对局</button><button className="gold" onClick={leave}>确认离开</button></footer>
  </Dialog>;
  if (panel.kind === 'hero') {
    const hero = HEROES[panel.heroId];
    const seat = state?.players.find(p => p.heroId === hero.id);
    return <Dialog title={FACTION_META[hero.faction].label + ' · ' + hero.name + '　' + hero.epithet} close={close} className="inspect-hero">
      <img src={hero.portrait} alt={hero.name + '完整立绘'} />
      <div className="inspect-stats">
        {seat ? <>体力 {seat.hp}/{seat.maxHp}　攻击范围 {getAttackRange(seat)}　手牌 {seat.hand.length}/{getHandLimit(seat)}
          {seat.skillsLost && <b>　已失去武将技能</b>}</> : <>基础体力 {hero.maxHp}</>}
      </div>
      <SkillList hero={hero} />
    </Dialog>;
  }
  if (panel.kind === 'card') {
    const { card, effective = card.asDelayedTrick ?? card.name } = panel;
    const meta = CARD_META[effective];
    return <Dialog title={meta.title} close={close} className="inspect-card">
      <div><PlayingCard card={card} effective={effective} staticFace />
        <div><b>{panel.play || meta.title}</b><p>{meta.description}</p>
          {effective !== card.name && <p>原牌为{CARD_META[card.name].title}，本次作为{meta.title}结算。</p>}
        </div>
      </div>
    </Dialog>;
  }
  return null;
}
