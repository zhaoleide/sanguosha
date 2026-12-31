import { assetUrl } from '../assets';
import { useState } from 'react';
import { CARD_META } from '../engine/cards';
import {
  conversionsFor, forcedTargets, getHeroName, getLegalTargetsForCard, getPlayer,
  maxTargets, playableCards,
} from '../engine/rules';
import { HEROES } from '../engine/heroes';
import { dreamRank, phases, skyFor, skyNames, spearCount, transferAmount } from '../engine/mythState';
import { weatherRules } from './MythGuide';
import { techniqueAction, type Technique } from '../engine/techniques';
import type { CardInstance, CardName, ChoicePrompt, GameAction, GameState, PlayerState } from '../engine/types';
import { useSkins } from '../skins/SkinProvider';
import { PlayingCard } from './PlayingCard';
import { Dialog } from './Shared';

type Dispatch = (action: GameAction) => void;
interface Option {
  cards: CardInstance[];
  targets: PlayerState[];
  action: GameAction;
}
export interface Picker {
  title: string;
  text: string;
  ordered?: string[];
  options: Option[];
  skill?: string;
  as?: CardName;
}

export function techniquePicker(p: PlayerState, technique: Technique): Picker {
  const { id, title, choices } = technique;
  const skill = HEROES[p.heroId].skills.find(s => s.id === id);
  const text = id === 'wooden_ox' || id === 'serpent_spear' ? CARD_META[id].description : skill!.description;
  const ordered = id === 'anxu' ? ['交牌者', '收牌者'] : id === 'kuilei' ? ['出杀者', '受击者'] :
    id === 'yichao' ? ['流失体力', '回复体力'] : undefined;
  return { title, text, ordered, skill: skill?.id, options: choices.map(choice =>
    ({ ...choice, action: techniqueAction(p, id, choice) })) };
}

export function selectTargets(state: GameState, card: CardInstance, asCardName?: CardName): Picker {
  const p = state.players[0];
  const name = asCardName ?? card.name;
  const legal = getLegalTargetsForCard(state, p.id, card, name);
  const options: Option[] = [];
  function add(ids: string[]) {
    options.push({ cards: [], targets: ids.map(id => getPlayer(state, id)),
      action: { type: 'USE_CARD', playerId: p.id, cardId: card.id, asCardName, targetIds: ids } });
  }
  if (legal.playable) {
    if (name === 'jiedao') {
      for (const holder of legal.validTargetIds) {
        for (const victim of forcedTargets(state, holder)) add([holder, victim]);
      }
    } else {
      const limit = maxTargets(p, card, name);
      function visit(ids: string[], start: number) {
        if (ids.length || !legal.requiresTarget || name === 'tiesuo') add(ids);
        if (ids.length >= limit) return;
        for (let i = start; i < legal.validTargetIds.length; i++) visit([...ids, legal.validTargetIds[i]], i + 1);
      }
      visit([], 0);
    }
  }
  const halberd = maxTargets(p, card, name) === 3;
  return {
    title: halberd ? '方天画戟 · ' + CARD_META[name].title : CARD_META[name].title,
    text: halberd ? '最后一张手牌为杀，可选择一至三名目标，按座次依次结算。' : CARD_META[name].description,
    ordered: name === 'jiedao' ? ['持刀者', '受击者'] : undefined, options,
  };
}

export function conversionPickers(state: GameState) {
  const p = state.players[0];
  const result = new Map<string, Picker>();
  for (const card of playableCards(p)) for (const { name, skill, label } of conversionsFor(p, card)) {
    if (skill === 'longdan' || skill === 'guose') continue;
    const picker = selectTargets(state, card, name);
    if (!picker.options.length) continue;
    const group = result.get(skill) ?? {
      title: label + ' · ' + picker.title, text: '选择要转化的牌。' + picker.text, as: name, options: [],
      skill: skill === 'fan' ? undefined : skill,
    } as Picker;
    for (const option of picker.options) group.options.push({ ...option, cards: [card] });
    result.set(skill, group);
  }
  return result;
}

export function spearResponse(player: PlayerState): Picker {
  const options: Option[] = [];
  for (const [i, a] of player.hand.entries()) for (const b of player.hand.slice(i + 1)) {
    options.push({ cards: [a, b], targets: [], action: { type: 'RESPOND_CARD', playerId: player.id,
      cardId: a.id, withCardId: b.id } });
  }
  return { title: '丈八蛇矛', text: '选择两张手牌，合为一张普通杀打出。', options };
}

function toggle(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id];
}

interface PickerProps {
  picker: Picker;
  human: PlayerState;
  close: () => void;
  dispatch: Dispatch;
}

function forecast(skill: string | undefined, p: PlayerState, choice: Option | undefined) {
  if (!choice) return;
  const { targets, cards } = choice;
  const [a, b] = targets;
  const [first, second] = cards;
  switch (skill) {
    case 'gaitian': {
      const sky = skyFor(first, second);
      return '全场 · ' + skyNames[sky] + '　' + weatherRules[sky];
    }
    case 'tianzheng':
      return '三轮破甲落雷　' + [0, 1, 2].map(i => getHeroName(targets[i % targets.length])).join(' → ');
    case 'yichao': {
      const n = transferAmount(p, a, b);
      return '消耗' + n + '潮　' + getHeroName(a) + ' ' + a.hp + ' → ' + (a.hp - n) +
        '　' + getHeroName(b) + ' ' + b.hp + ' → ' + (b.hp + n);
    }
    case 'fenhui':
      if (p.limitedUsed) return '溯月已用，本次只授予月盾。';
      return (p === a ? '弃牌自照' : '移镜至' + getHeroName(a)) + ' · 记录' + a.hp + '点体力 · ' +
        phases[Math.min(2, (p.myth.moon ?? 0) + 1)];
    case 'duopo':
      return '流失1点体力 · ' + getHeroName(a) + ' 与 ' + (b ? getHeroName(b) : '你') + ' 入镜';
    case 'dieyu':
      return '你的拼点点数为' + dreamRank(first) + '，同点由对方获胜。';
    case 'qijin':
      return '第' + (spearCount(p) + 1) + '席 · 雷杀 → ' + getHeroName(a) + (spearCount(p) % 2 ? ' · 再摸一张' : '');
    case 'kuilei':
      return '牵丝 → ' + getHeroName(a) + '　刀锋 → ' + getHeroName(b);
  }
}

export function MovePicker({ picker, human, close, dispatch }: PickerProps) {
  const { current } = useSkins();
  const [picked, setCards] = useState<string[]>([]);
  const [aim, setTargets] = useState<string[]>([]);
  const { options, title, text, ordered, skill } = picker;
  function matches(o: Option, cards: string[], targets: string[]) {
    return cards.every(id => o.cards.some(c => c.id === id)) &&
      targets.every((id, i) => ordered ? o.targets[i]?.id === id : o.targets.some(t => t.id === id));
  }
  const choice = options.find(o => o.cards.length === picked.length && o.targets.length === aim.length && matches(o, picked, aim));
  const candidates = [...new Set(options.flatMap(o => o.cards))];
  const targets = [...new Set(options.flatMap(o => o.targets))].sort((a, b) => a.seat - b.seat);
  const max = Math.max(...options.map(o => o.cards.length));
  const maxPeople = Math.max(...options.map(o => o.targets.length));
  const preview = forecast(skill, human, choice);
  const isRecast = choice?.action.type === 'USE_CARD' && !aim.length && maxPeople > 0;
  const actionType = options[0]?.action.type;
  const ok = isRecast ? '重铸摸牌' : actionType === 'USE_CARD' ? '确认出牌'
    : actionType === 'RESPOND_CARD' ? '打出杀' : skill ? '发动' + title : '确认发动';
  function section(label: string, zone: CardInstance[]) {
    const cards = zone.filter(c => candidates.includes(c));
    return !!cards.length && <section className="select-section">
      <h3>{label} <small>{cards.filter(c => picked.includes(c.id)).length} / {cards.length}</small></h3>
      <div className="choice-cards">{cards.map(c => {
        const selected = picked.includes(c.id);
        const next = max === 1 && !selected ? [c.id] : toggle(picked, c.id);
        const playable = selected || options.some(o => matches(o, next, aim));
        return <PlayingCard key={c.id} card={c} selected={selected} playable={playable}
          conversionHint={skill === 'dieyu' ? '拼点 ' + dreamRank(c) : picker.as ? '转为' + CARD_META[picker.as].title : undefined} onClick={() => setCards(next)} />;
      })}</div>
    </section>;
  }
  return <Dialog title={title} close={close} className="campaign-picker" skill={skill}>
    <p>{text}</p>
    {section('星盘', human.stars)}
    {section('手牌', human.hand)}
    {section('木牛流马', human.stored)}
    {!!targets.length && <section className="select-section">
      <h3>{ordered ? ordered.map((label, i) => {
        const target = targets.find(t => t.id === aim[i]);
        return label + ' · ' + (target ? getHeroName(target) : '待选');
      }).join(' → ') : '选择目标'}
        {!ordered && <small>{aim.length} / {maxPeople}</small>}</h3>
      <div className="recipients">{targets.map(t => {
        const index = aim.indexOf(t.id);
        const next = ordered && index >= 0 ? aim.slice(0, index) :
          maxPeople === 1 && index < 0 ? [t.id] : toggle(aim, t.id);
        return <button key={t.id} className="secondary" aria-pressed={index >= 0}
          disabled={index < 0 && !options.some(o => matches(o, picked, next))} onClick={() => setTargets(next)}>
          <img alt="" src={assetUrl(current(t.heroId).face)} />
          <span>{index >= 0 && (index + 1) + ' · '}{getHeroName(t)}{t.isHuman && '（你）'}
            <small>体力 {t.hp}/{t.maxHp} · 牌 {t.hand.length}</small>
            {(t.chained || t.faceDown || t.shield > 0) &&
              <small>{[t.chained && '连环', t.faceDown && '翻面', t.shield > 0 && '护盾'].filter(Boolean).join(' · ')}</small>}
          </span>
        </button>;
      })}</div>
    </section>}
    <footer>
      {preview && <output className="skill-forecast" aria-live="polite">{preview}</output>}
      <button className="secondary" onClick={close}>取消</button>
      <button className="gold" disabled={!choice} onClick={() => { if (choice) { close(); dispatch(choice.action); } }}>{ok}</button></footer>
  </Dialog>;
}

export function CardChoice({ prompt, dispatch, player }: { prompt: ChoicePrompt; dispatch: Dispatch; player: PlayerState }) {
  const [ids, select] = useState<string[]>([]);
  const submit = (ids: string[]) => dispatch({ type: 'CHOOSE', playerId: prompt.playerId, ids });
  const ice = prompt.reason === 'ice';
  const titles = { purge:'选定判定牌', purgeCost:'弃牌发动', reveal: '展示手牌', burn: '点火', axe: '弃牌强攻', ice: '发动寒冰剑',
    duel: '确认拼点', wugu: '收入手牌', swords: '弃置手牌', mirror: '献给血镜', strings: '割断牵丝',
    abyss: '沉牌脱身', embers: '扑灭狱火' };
  return <Dialog title={prompt.title} className="campaign-picker">
    <p>{prompt.promptText}</p>
    <div className="choice-cards">
      {prompt.revealed && <PlayingCard card={prompt.revealed} staticFace conversionHint="已展示" />}
      {!ice && prompt.cards.map(c =>
        <PlayingCard key={c.id} card={c} selected={ids.includes(c.id)}
          selectionOrder={prompt.reason === 'abyss' && ids.includes(c.id) ? ids.indexOf(c.id) + 1 : undefined}
          conversionHint={Object.values(player.equips).some(item => item?.id === c.id) ? '已装备' : undefined}
          onClick={() => select(toggle(ids, c.id).slice(-prompt.count))} />)}
    </div>
    <footer>
      {prompt.pass && <button className="secondary" onClick={() => submit([])}>{prompt.pass}</button>}
      <button className="gold" disabled={!ice && ids.length !== prompt.count}
        onClick={() => submit(ice ? [prompt.cards[0].id] : ids)}>{titles[prompt.reason]}</button>
    </footer>
  </Dialog>;
}
