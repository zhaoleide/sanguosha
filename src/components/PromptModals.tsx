import { assetUrl } from '../assets';
import { levels, recollection, temperament } from '../engine/counsel';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ScrollText, Shirt } from 'lucide-react';
import { CARD_META, SUIT_LABEL, SUIT_SYMBOL, isRedSuit } from '../engine/cards';
import { getHeroName, getPlayer, getAttackRange, getHandLimit, hasKongchengImmunity } from '../engine/gameEngine';
import { sideName } from '../engine/scenario';
import { HEROES, ROLE_META, FACTION_META } from '../engine/heroes';
import type { CardInstance, GameAction, GameState, Suit } from '../engine/types';
import { CardArt, PlayingCard } from './PlayingCard';
import { Dialog, Panel, SkillList, usePanel } from './Shared';
import { useSkins } from '../skins/SkinProvider';
import { Portrait } from './Portrait';
import { CardChoice } from './CampaignActions';
import { TrialGuide, MythDetails } from './MythGuide';
import { Captions, VoiceShelf } from './VoiceShelf';
import { Wardrobe } from './Wardrobe';

interface Props {
  state: GameState;
  onDispatch: (action: GameAction) => void;
  finaleDelay: number;
  captions: boolean;
  covered: boolean;
  onRematch: () => void;
  onBackToLobby: () => void;
}

function Guanxing({ cards, submit }: { cards: CardInstance[]; submit: (a: string[], b: string[]) => void }) {
  const skin = useSkins().current('zhugeliang');
  const [groups, setGroups] = useState([cards, [] as CardInstance[]]);
  function move(row: number, index: number, by: number) {
    const rows = groups.map(r => r.slice());
    const [card] = rows[row].splice(index, 1);
    if (by) rows[row].splice(index + by, 0, card);
    else rows[1 - row].push(card);
    setGroups(rows);
  }
  return <Dialog title="观星" className="guanxing" skill="guanxing" art={skin}>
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
  const { current } = useSkins();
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
        <img alt="" src={assetUrl(current(p.heroId).face)} />{getHeroName(p)}<small>{p.hp}/{p.maxHp}</small>
      </button>)}</div>
    <footer>
      <button className="secondary" onClick={() => give(null)}>自己保留</button>
      <button className="gold" disabled={!ids.length || !recipient} onClick={() => give(recipient)}>赠予手牌</button>
    </footer>
  </Dialog>;
}

export function PromptModals({ state, onDispatch, onRematch, onBackToLobby, finaleDelay, captions, covered }: Props) {
  const { current } = useSkins();
  const { prompt, winner, players } = state;
  const open = usePanel();
  const playerId = players[0].id;
  // The last impact is already settled. Only defer its modal, never the save.
  const [finished,finish]=useState(false);
  useEffect(()=>{
    if (!winner || !finaleDelay || finished) return;
    const timer=window.setTimeout(()=>finish(true),finaleDelay);
    return ()=>clearTimeout(timer);
  },[winner,finaleDelay,finished]);
  if (winner) {
    if (covered) return null;
    if (!finished && finaleDelay) return <button className="show-verdict" onClick={()=>finish(true)}>查看结算<ChevronRight size={14}/></button>;
    const won = winner.winnerIds.includes(playerId);
    return <Dialog title={won ? '此战告捷' : '惜败沙场'} className={'verdict ' + (won ? 'won' : '')}>
      <p>{winner.summary} · 第 {state.round} 轮</p>
      {captions && <div className="last-words"><Captions/></div>}
      <div className="final-lineup" data-count={players.length}>{players.map(p => <div key={p.id} data-won={winner.winnerIds.includes(p.id)}>
        <img src={assetUrl(current(p.heroId).face)} alt="" />
        <strong>{getHeroName(p)}{p.isHuman && ' · 你'}</strong>
        <span>{sideName(state,p)}</span><small>{p.alive ? '存活' : '阵亡'}</small>
      </div>)}</div>
      <footer>
        <button className="secondary" onClick={() => open({ kind: 'log' })}><ScrollText size={16} />战报</button>
        <button className="secondary" onClick={onBackToLobby}>返回选将</button>
        <button className="gold" onClick={onRematch}>{state.scenario?.kind==='journey'?won&&state.scenario.index<6?'选取战利品':'查看战绩':'再来一局'}</button>
      </footer>
    </Dialog>;
  }
  if (!prompt || prompt.playerId !== playerId) return null;
  switch (prompt.type) {
    case 'FARMER_RELIEF':
      return <Dialog title="同袍遗志">
        <p>{prompt.promptText}</p>
        <footer>{(['draw','heal'] as const).map(benefit=><button className={benefit==='draw'?'secondary':'gold'}
          key={benefit} onClick={()=>onDispatch({type:'ACCEPT_RELIEF',playerId:prompt.playerId,benefit})}>
          {benefit==='draw'?'摸两张牌':'回复 1 点体力'}</button>)}</footer>
      </Dialog>;
    case 'CHOOSE_CARDS':
      return <CardChoice key={prompt.reason} prompt={prompt} dispatch={onDispatch} player={players[0]} />;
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
      <p><b>身份局</b>　五人局一主、一忠、两反、一内。八人局一主、两忠、四反、一内。主公先行。主公明牌，其余身份在阵亡时揭晓。点击对手的「？」可以给自己标记推测的身份。</p>
      {Object.values(ROLE_META).map(r => <p key={r.short}><b>{r.label}</b>　{r.goal}</p>)}
      <h3>明置阵营</h3>
      <p><b>神魔讨伐</b>　三位普通武将联手讨伐神魔。你可以当首领或加入讨伐军。头像上的准星会标出首领下次出招的目标。</p>
      <p><b>斗地主</b>　一名地主与两名农民对决。地主先手、多摸牌、可多出杀，农民共同对敌。</p>
      <p><b>六关远征</b>　自选武将，探路迎敌，每次过关挑选一件战利品，最后与神魔首领单挑。进度保存在当前浏览器。</p>
      <p>以上三种玩法皆公开阵营，点击点将台的「玩法」或牌桌上方的玩法按钮查看本局规则。</p>
      <h3>牌组与武将</h3>
      <p>经典牌组有 109 张。扩展牌组有 161 张，加入火攻、铁索连环、闪电等锦囊及新装备。两种牌组均可在五人或八人场中使用。</p>
      <p>选将时可切换本体、神将和魔将，三种形态各有体力和技能。身份局中，每位人物只出现一种形态。换肤保留该形态的技能。</p>
      <h3>一回合怎么玩</h3>
      <p>准备、判定、摸牌后进入出牌阶段。点击可用牌，按提示选择高亮目标。单目标牌可直接拖到目标身上。无需目标的牌可双击、拖到牌桌或选中后确认。设置中可开启单击使用。响应时点牌即可打出，牌角的信息按钮可以查看用途。</p>
      <p>每回合通常可以出一张杀。相邻距离为 1，出杀距离受武器、坐骑和技能影响。点结束出牌后，按提示弃至手牌上限。濒死时可用桃救援，自己还可用酒。</p>
      <p>身份局中主公击杀忠臣会失去全部手牌和装备。你阵亡后可以旁观或快进至结算。</p>
      <h3>状态与结算</h3>
      <p><b>连环</b>　火焰、雷电伤害会解除连环，并向其余连环角色依次传导同等伤害。每人单独结算防具、减伤和濒死救援。体力流失不会传导。</p>
      <p><b>拼点</b>　双方各选一张手牌，同时亮出。A 最小、K 最大，同点由发起方输。通常两张牌均弃置，魔小乔以蝶狱获胜时夺走对方拼点牌。</p>
      <p><b>翻面</b>　背面朝上的武将跳过下一回合并翻回正面。再次翻面能提前解除。被封的技能在本回合结束后恢复。</p>
      <p><b>护盾</b>　每次受伤消耗一层，抵消 1 点伤害，不能阻挡体力流失。部分首领招式与远征战利品可提供多层护盾。</p>
      <p><b>神魔试招</b>　点将台切到神或魔，点击「试招」进入预设残局。对局内点「试招指引」可重试。普通开局不使用这些预设。</p>
      <p><b>天象与契约</b>　点头像看状态的来源与解法。神诸葛亮的天象影响全场。解除连环可脱离沉渊，红牌可灭火或割断牵丝。施术者死亡或断肠会解除其持续效果。</p>
      <p><b>标记与储牌</b>　战意和星数显示在头像旁。木牛流马的储牌标有「储牌」，可以正常使用和打出，不计入手牌上限。点武将头像查看详情。</p>
    </> : <div className="catalog">{Object.values(CARD_META).filter(c =>
      tab === 1 ? c.category === 'basic' : tab === 2 ? c.category.includes('trick') : c.category === 'equip'
    ).map(c => <div key={c.name}>
      <CardArt name={c.name} /><div><b>{c.title}</b><p>{c.description}</p></div>
    </div>)}</div>}
  </Dialog>;
}

function TableCards({ zone, cards }: { zone: string; cards: CardInstance[] }) {
  const open = usePanel();
  if (!cards.length) return null;
  return <div className="inspect-zone">
    <b>{zone}</b>
    {cards.map(card => <button key={card.id} className="secondary" onClick={() => open({ kind: 'card', card })}>
      {CARD_META[card.asDelayedTrick ?? card.name].title}
    </button>)}
  </div>;
}

export function Panels({ panel, state, close, leave, practice, cleared }: {
  panel: Panel; cleared: boolean; state?: GameState; close: () => void; leave: () => void; practice: () => void;
}) {
  const open = usePanel();
  const { current } = useSkins();
  if (panel.kind === 'trial') return <TrialGuide id={panel.heroId} close={close} start={practice} active={!!state} cleared={!!state && cleared} />;
  if (panel.kind === 'skins') return <Wardrobe hero={panel.heroId} close={close} />;
  if (panel.kind === 'rules') return <Rules close={close} />;
  if (panel.kind === 'log' && state) return <Dialog title="战报 · 最近行动在前" close={close} className="records">
    {state.logs.slice().reverse().map(l => <p key={l.id} className={l.tone}><small>第 {l.round} 轮</small>{l.text}</p>)}
  </Dialog>;
  if (panel.kind === 'leave') return <Dialog title="返回选将" close={close}>
    <p>{state?.scenario?.kind==='journey'?'将保留远征进度，可从点将台继续本关。':'离开后本局进度会丢失，确定返回点将台吗？'}</p>
    <footer><button className="secondary" onClick={close}>继续对局</button><button className="gold" onClick={leave}>确认离开</button></footer>
  </Dialog>;
  if (panel.kind === 'hero') {
    const hero = HEROES[panel.heroId];
    const seat = state?.players.find(p => p.heroId === hero.id);
    const style = temperament(hero.id);
    const memory = seat && state && recollection(state,seat,state.players[0]);
    return <Dialog title={FACTION_META[hero.faction].label + ' · ' + hero.name + '　' + hero.epithet} close={close} className="inspect-hero">
      <Portrait placement="detail" skin={current(hero.id)} alt={hero.name + '完整立绘'} />
      <div className="inspect-stats">
        <button className="secondary" onClick={() => open({ kind: 'skins', heroId: hero.id })}><Shirt />换肤</button>
        {seat ? <>体力 {seat.hp}/{seat.maxHp}　攻击范围 {getAttackRange(seat) >= 99 ? '无限' : getAttackRange(seat)}　手牌 {seat.hand.length}/{getHandLimit(seat, state)}
          {seat.chained && <b>连环</b>}{seat.faceDown && <b>翻面</b>}{seat.silenced && <b>封技</b>}
          {seat.jiuActive && <b>酒</b>}{seat.alive && hasKongchengImmunity(seat) && <b>空城</b>}
          {!!seat.shield && <b>护盾 {seat.shield}</b>}{!!seat.stored.length && <b>储牌 {seat.stored.length}</b>}
          {seat.awakened && <b>已觉醒</b>}{seat.limitedUsed && <b>限定技已用</b>}
          {!!seat.stars.length && <b>星 {seat.stars.length}</b>}{!!seat.rage && <b>战意 {seat.rage}</b>}
          {seat.skillsLost && <b>　已失去武将技能</b>}</> : <>基础体力 {hero.maxHp}</>}
      </div>
      {seat && !seat.isHuman && state && <div className="ai-note">
        <b>{levels[state.difficulty].name} · {style.name}</b>　{style.hint}
        {state.difficulty !== 'casual' && !!memory && <span>{memory>0?'记得你的援手':'记得你的攻击'}</span>}
      </div>}
      {seat && <>
        <TableCards zone="判定区" cards={seat.judges} />
        <TableCards zone="装备区" cards={Object.values(seat.equips).filter((c): c is CardInstance => !!c)} />
      </>}
      {seat?.isHuman && !!seat.stars.length && <div className="choice-cards private-stars">
        {seat.stars.map(c => <PlayingCard key={c.id} card={c} />)}
      </div>}
      <MythDetails hero={hero} state={state} seat={seat} />
      <SkillList hero={hero} />
      <VoiceShelf hero={hero.id} />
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
