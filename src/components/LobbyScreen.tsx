import { type CSSProperties, useRef, useState } from 'react';
import { Check, Dices, Expand, Search, Play, Shirt, Swords, Volume2 } from 'lucide-react';
import { hasVoice, soundEngine } from '../audio/soundEngine';
import { baseHero, HEROES, HERO_LIST, ROLE_META } from '../engine/heroes';
import type { DeckEdition, Faction, HeroId, RoleId, SeatCount } from '../engine/types';
import { Banner, Hp, SkillList, usePanel } from './Shared';
import { useSkins } from '../skins/SkinProvider';
import { Portrait } from './Portrait';

type Filter = 'all' | 'female' | Faction;
type Preference = RoleId | 'random';
interface Props {
  seatCount: SeatCount;
  edition: DeckEdition;
  onSeats: (seats: SeatCount) => void;
  onEdition: (deck: DeckEdition) => void;
  selectedHeroId: HeroId;
  preferredRole: Preference;
  onSelectHero: (id: HeroId) => void;
  onSelectRole: (role: Preference) => void;
  onStartGame: () => void;
  voiceOn: boolean;
  covered: boolean;
}

const filters: Record<Filter, string> = {
  all: '全部', wei: '魏', shu: '蜀', wu: '吴', qun: '群', shen: '神', mo: '魔', female: '红颜',
};
const roles: Preference[] = ['random', 'monarch', 'loyalist', 'rebel', 'renegade'];

export function LobbyScreen({ seatCount, edition, onSeats, onEdition, selectedHeroId, preferredRole, onSelectHero, onSelectRole, onStartGame, voiceOn, covered }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const roster = useRef<HTMLDivElement>(null);
  const open = usePanel();
  const query = search.trim().toLowerCase();
  const visible = HERO_LIST.filter(h =>
    (filter === 'all' || (filter === 'female' ? h.gender === 'female' : h.faction === filter)) &&
    [h.name, h.epithet, h.id, ...h.skills.map(s => s.name)].some(s => s.includes(query)));
  const variants = HERO_LIST.filter(h => baseHero(h.id) === baseHero(selectedHeroId));
  const hero = HEROES[selectedHeroId];
  const { current } = useSkins();
  const skin = current(hero.id);
  const mythic = hero.faction === 'shen' || hero.faction === 'mo';
  const tall = mythic && skin.id === 'original';
  // The pseudo-element resolves CSS variables from the stylesheet's directory.
  const aura = tall ? new URL(hero.portrait, document.baseURI).href : undefined;
  const inspect = () => open({ kind: 'hero', heroId: hero.id });

  function select(id: HeroId) {
    onSelectHero(id);
    soundEngine.playCardSnap();
    soundEngine.line(id, 0, true);
  }
  function shuffle() {
    const options = visible.filter(h => h.id !== hero.id);
    if (!options.length) return;
    const id = options[Math.floor(Math.random() * options.length)].id;
    select(id);
    roster.current?.querySelector('[data-hero="' + id + '"]')?.scrollIntoView({ block: 'nearest' });
  }

  return <main className="lobby">
    <section className="portrait-stage" data-house={hero.faction} data-length={hero.name.length} aria-label="出战武将">
      <button className="full-art" data-tall={tall}
        style={aura ? { '--aura': 'url(' + aura + ')' } as CSSProperties : undefined} onClick={inspect} aria-label={'查看' + hero.name + '完整立绘'}>
        <Portrait key={skin.portrait} placement="lobby" skin={skin} covered={covered} alt="" />
        <span><Expand size={17} />原画</span>
      </button>
      <button className="change-skin" onClick={() => open({ kind: 'skins', heroId: hero.id })} title={skin.name} aria-label={hero.name + '换肤'}>
        <Shirt />换肤
        <small>动态</small>
      </button>
      {variants.length > 1 && <div className="variant-switch" role="group" aria-label="切换武将形态">
        {variants.map(v => <button key={v.id} data-form={v.faction} aria-pressed={v.id === hero.id}
          aria-label={'切换为' + v.name} title={v.name + ' · ' + v.epithet} onClick={() => {
            select(v.id);
            setFilter('all');
            setSearch('');
            requestAnimationFrame(() => roster.current?.querySelector('[data-hero="' + v.id + '"]')?.scrollIntoView({ block: 'nearest' }));
          }}>{v.faction === 'mo' ? '魔' : v.faction === 'shen' ? '神' : '本'}</button>)}
      </div>}
      <div className="signature">
        <Banner faction={hero.faction} />
        <h1>{hero.name}</h1>
        <p>{hero.epithet}</p>
        <Hp hp={hero.maxHp} />
      </div>
      <div className="bio">
        <div className="quote">
          <span>{hero.skills[0].quote}</span>
          {voiceOn && hasVoice(hero.id) && <button aria-label="试听武将配音" onClick={() => soundEngine.line(hero.id, 0, true)}><Volume2 size={18} /></button>}
        </div>
        <SkillList hero={hero} />
      </div>
    </section>

    <section className="muster">
      <div className="muster-head">
        <h2>点将台</h2>
        <span>{visible.length} 位武将</span>
        <i className="rule-line" />
        <label className="roster-search"><Search size={15} /><input type="search" aria-label="搜索武将或技能"
          placeholder="武将 / 技能" value={search} onChange={e => {
            setSearch(e.target.value);
            roster.current?.scrollTo(0, 0);
          }} /></label>
        <button onClick={shuffle} disabled={!visible.some(h => h.id !== hero.id)} aria-label="随机选将"><Dices size={18} />随机选将</button>
      </div>
      <div className="filters" role="group" aria-label="筛选势力">
        {(Object.keys(filters) as Filter[]).map(key =>
          <button key={key} data-form={key} aria-pressed={filter === key} onClick={() => {
            setFilter(key);
            setSearch('');
            roster.current?.scrollTo(0, 0);
          }}>{filters[key]}</button>)}
      </div>
      <div ref={roster} className="roster" key={filter}>
        {!visible.length && <div className="no-hero">未找到匹配武将 <button onClick={() => { setFilter('all'); setSearch(''); }}>查看全部</button></div>}
        {visible.map(h => <button key={h.id} data-form={h.faction} data-hero={h.id} aria-pressed={hero.id === h.id}
          aria-label={h.name} onClick={() => select(h.id)}>
          <img src={current(h.id).face} alt="" draggable={false} />
          <Banner faction={h.faction} />
          <strong>{h.name}</strong>
          {h.id === hero.id && <i><Check size={15} strokeWidth={3.5} /></i>}
        </button>)}
      </div>

      <div className="embark">
        <div className="match-options">
          <div role="group" aria-label="人数">
            {([5, 8] as const).map(n => <button key={n} aria-pressed={seatCount === n}
              title={n === 5 ? '一主一忠两反一内' : '一主两忠四反一内'} onClick={() => onSeats(n)}>
              {n === 5 ? '五人' : '八人'}</button>)}
          </div>
          <div role="group" aria-label="牌组">
            {(['classic', 'expanded'] as const).map(deck => <button key={deck} aria-pressed={edition === deck}
              onClick={() => onEdition(deck)}>{deck === 'classic' ? '经典 · 109' : '扩展 · 161'}</button>)}
          </div>
        </div>
        <div className="role-picker">
          <span className="role-label">身份</span>
          <div role="radiogroup" aria-label="身份选择">
            {roles.map(id => <label key={id} title={id === 'random' ? '随机分配身份' : ROLE_META[id].goal}>
              <input type="radio" name="role" checked={preferredRole === id}
                onChange={() => { onSelectRole(id); soundEngine.playCardSnap(); }} />
              <span>{id === 'random' ? '随机' : ROLE_META[id].label}</span>
            </label>)}
          </div>
        </div>
        <button id="start-btn" className="gold start" onClick={onStartGame}>
          <Swords size={22} /> 开始对局 <Play size={14} fill="currentColor" />
        </button>
      </div>
    </section>
  </main>;
}
