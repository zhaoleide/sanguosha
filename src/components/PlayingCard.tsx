import { assetUrl } from '../assets';
import { Info } from 'lucide-react';
import { CARD_META, formatRank, isRedSuit, SUIT_LABEL, SUIT_SYMBOL } from '../engine/cards';
import type { CardInstance, CardName } from '../engine/types';
import { usePanel } from './Shared';

// Fixed atlas slots, independent of deck order and of the order in CARD_META.
const art: Record<CardName, [number, string]> = {
  sha: [0, '攻击 1'], fire_sha: [1, '火伤 1'], thunder_sha: [2, '雷伤 1'], shan: [3, '闪避攻击'],
  tao: [4, '回复 1'], jiu: [5, '增伤 · 自救'], wuzhong: [6, '摸两张牌'], guohe: [7, '弃对方牌'],
  shunshou: [8, '距离 1 · 取牌'], juedou: [9, '轮流出杀'], nanman: [10, '全体应杀'], wanjian: [11, '全体应闪'],
  taoyuan: [12, '全体回复'], wuxie: [13, '抵消锦囊'], lebusishu: [14, '跳过出牌'], bingliang: [15, '跳过摸牌'],
  zhuge_crossbow: [16, '出杀无限'], qinggang_sword: [17, '无视防具'], guding_blade: [18, '空手增伤'], green_dragon_blade: [19, '闪后追杀'],
  kylin_bow: [20, '射落坐骑'], eight_trigrams: [21, '红判当闪'], renwang_shield: [22, '免疫黑杀'], silver_lion: [23, '伤害至多 1'],
  jueying: [24, '防御 +1'], dilu: [25, '防御 +1'], chitu: [26, '进攻 −1'], zixing: [27, '进攻 −1'],
  wugu: [28, '分取明牌'],
  jiedao: [29, '出杀或交刀'],
  huogong: [30, '同花色点燃'],
  tiesuo: [31, '连环 · 重铸'],
  shandian: [32, '雷伤 3'],
  serpent_spear: [33, '两牌作杀'],
  stone_axe: [34, '弃二强命中'],
  sky_halberd: [35, '末杀三人'],
  vermilion_fan: [36, '红莲火杀'],
  twin_swords: [37, '弃牌或摸牌'],
  ice_sword: [38, '止伤弃二'],
  rattan: [39, '免普杀 · 惧火'],
  dayuan: [40, '进攻 −1'],
  zhuahuang: [41, '防御 +1'],
  hualiu: [42, '防御 +1'],
  wooden_ox: [43, '储牌 · 移交'],
};

const category = { basic: '基本', trick: '锦囊', delayed_trick: '延时', equip: '装备' };

export function CardArt({ name }: { name: CardName }) {
  const [slot] = art[name];
  const [sheet, first, rows] = slot < 16 ? ['command', 0, 4] as const
    : slot < 28 ? ['arsenal', 16, 3] as const : ['campaign', 28, 4] as const;
  const index = slot - first;
  return <span className="card-art" style={{
    backgroundImage: 'url(' + assetUrl('./assets/cards/' + sheet + '.webp') + ')',
    backgroundSize: '400% ' + (rows * 100) + '%',
    backgroundPosition: (index % 4 * 100 / 3) + '% ' + (Math.floor(index / 4) * 100 / (rows - 1)) + '%',
  }} />;
}

interface Props {
  card: CardInstance;
  playable?: boolean;
  stored?: boolean;
  selected?: boolean;
  selectionOrder?: number;
  effective?: CardName;
  conversionHint?: string;
  hongyanActive?: boolean;
  onClick?: () => void;
  staticFace?: boolean;
  play?: string;
}

export function PlayingCard({ card, stored, playable = true, selected, effective = card.asDelayedTrick ?? card.name,
  conversionHint, hongyanActive, onClick, staticFace, play, selectionOrder }: Props) {
  const open = usePanel();
  const inspect = () => open({ kind: 'card', card, effective, play });
  const meta = CARD_META[effective];
  const converted = card.name !== effective;
  const title = meta.title.split(' ')[0];
  const red = isRedSuit(card.suit);
  const purpose = converted ? CARD_META[card.name].title.split(' ')[0] + ' → ' + title : art[effective][1];
  const hongyan = hongyanActive && card.suit === 'spade';
  const label = [stored && '木牛储牌', SUIT_LABEL[card.suit], formatRank(card.rank), CARD_META[card.name].title,
    converted && '转为' + title, hongyan && '红颜视为红桃', conversionHint, selectionOrder && '第' + selectionOrder + '张'].filter(Boolean).join(' ');
  const body = <>
    <span className={'rank' + (red ? ' red' : '')}>{formatRank(card.rank)}<i>{SUIT_SYMBOL[card.suit]}</i></span>
    <span className="card-category">{stored ? '储牌' : meta.weaponRange ? '范围 ' + meta.weaponRange : category[meta.category]}</span>
    <CardArt name={effective} />
    <strong className={'card-title length-' + title.length}>{title}</strong>
    {conversionHint || hongyan
      ? <span className="conversion">{conversionHint || '红颜 ♥'}</span>
      : <span className="card-purpose" data-long={purpose.length > 8}>{purpose}</span>}
  </>;
  return <div className={'playing-card ' + meta.category} data-stored={stored} data-card={card.name} data-card-id={card.id}
    data-selected={!!selected} data-order={selectionOrder} data-effective={effective} data-converted={converted}
    data-disabled={!playable} data-element={meta.element}>
    {staticFace ? <div className="card-paper">{body}</div> :
      <button type="button" className="card-paper" aria-label={play ? play + ' ' + label : label}
        aria-pressed={onClick ? !!selected : undefined} disabled={!playable}
        title={meta.description} onClick={onClick ?? inspect}>{body}</button>}
    {onClick && <button className="card-info" onClick={inspect} aria-label={'查看' + label + '详情'}><Info /></button>}
  </div>;
}
