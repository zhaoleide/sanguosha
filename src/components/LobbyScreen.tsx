import { useRef, useState } from 'react';
import { Check, Dices, Expand, Play, Swords, Volume2 } from 'lucide-react';
import { hasVoice, soundEngine } from '../audio/soundEngine';
import { HEROES, HERO_LIST, ROLE_META } from '../engine/heroes';
import type { Faction, HeroId, RoleId } from '../engine/types';
import { Banner, face, Hp, portraitFocus, SkillList, usePanel } from './Shared';

type Filter = 'all' | 'female' | Faction;
type Preference = RoleId | 'random';
interface Props {
  selectedHeroId: HeroId;
  preferredRole: Preference;
  onSelectHero: (id: HeroId) => void;
  onSelectRole: (role: Preference) => void;
  onStartGame: () => void;
  voiceOn: boolean;
}

const filters: Record<Filter, string> = {
  all: '全部', wei: '魏', shu: '蜀', wu: '吴', qun: '群', female: '红颜',
};
const roles: Preference[] = ['random', 'monarch', 'loyalist', 'rebel', 'renegade'];

export function LobbyScreen({ selectedHeroId, preferredRole, onSelectHero, onSelectRole, onStartGame, voiceOn }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const roster = useRef<HTMLDivElement>(null);
  const open = usePanel();
  const visible = HERO_LIST.filter(h => filter === 'all' || (filter === 'female' ? h.gender === 'female' : h.faction === filter));
  const hero = HEROES[selectedHeroId];
  const inspect = () => open({ kind: 'hero', heroId: hero.id });

  function select(id: HeroId) {
    onSelectHero(id);
    soundEngine.playCardSnap();
    soundEngine.line(id, 0, true);
  }
  function shuffle() {
    const options = visible.filter(h => h.id !== hero.id);
    const id = options[Math.floor(Math.random() * options.length)].id;
    select(id);
    roster.current?.querySelector('[data-hero="' + id + '"]')?.scrollIntoView({ block: 'nearest' });
  }

  return <main className="lobby">
    <section className="portrait-stage" aria-label="出战武将">
      <button className="full-art" onClick={inspect} aria-label={'查看' + hero.name + '完整立绘'}>
        <img key={hero.id} src={hero.portrait} style={{ objectPosition: portraitFocus[hero.id] }} alt="" fetchPriority="high" />
        <span><Expand size={17} />原画</span>
      </button>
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
        <button onClick={shuffle} aria-label="随机选将"><Dices size={18} />随机选将</button>
      </div>
      <div className="filters" role="group" aria-label="筛选势力">
        {(Object.keys(filters) as Filter[]).map(key =>
          <button key={key} aria-pressed={filter === key} onClick={() => {
            setFilter(key);
            roster.current?.scrollTo(0, 0);
          }}>{filters[key]}</button>)}
      </div>
      <div ref={roster} className="roster" key={filter}>
        {visible.map(h => <button key={h.id} data-hero={h.id} aria-pressed={hero.id === h.id}
          aria-label={h.name} onClick={() => select(h.id)}>
          <img src={face(h.id)} alt="" draggable={false} />
          <Banner faction={h.faction} />
          <strong>{h.name}</strong>
          {h.id === hero.id && <i><Check size={15} strokeWidth={3.5} /></i>}
        </button>)}
      </div>

      <div className="embark">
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
