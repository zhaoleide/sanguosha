import { useState } from 'react';
import { BookOpen, Castle, ChevronDown, ChevronRight, Crown, Flag, Map, Play, Swords, Users } from 'lucide-react';
import { assetUrl } from '../assets';
import { soundEngine } from '../audio/soundEngine';
import { levels } from '../engine/counsel';
import { bossBook, bossIds, isBoss, type BossId } from '../engine/bosses';
import { HEROES, ROLE_META } from '../engine/heroes';
import { type Journey, gateCount } from '../engine/journey';
import type { ScenarioSetup, Side } from '../engine/scenario';
import type { DeckEdition, Difficulty, HeroId, RoleId, SeatCount } from '../engine/types';
import { useSkins } from '../skins/SkinProvider';
import { Dialog, usePanel } from './Shared';

export type Mode = ScenarioSetup['kind'] | 'identity';
type Preference = RoleId | 'random';
export interface Formation {
  mode: Mode;
  boss: BossId;
  side: Side | 'random';
  hero: HeroId;
  soldier: HeroId;
  seatCount: SeatCount;
  role: Preference;
  edition: DeckEdition;
}
export const defaults: Formation = {
  mode: 'identity',
  boss: 'shen_lubu',
  side: 'random',
  hero: 'zhaoyun',
  soldier: 'zhaoyun',
  seatCount: 5,
  role: 'random',
  edition: 'expanded',
};
export const modes = {
  identity: { title: '身份局', Icon: Users },
  siege: { title: '神魔讨伐', Icon: Crown },
  landlord: { title: '斗地主', Icon: Castle },
  journey: { title: '六关远征', Icon: Map },
};

export function startingHp(f: Formation) {
  if (f.mode === 'siege' && isBoss(f.hero)) return bossBook[f.hero].hp;
  const extra =
    f.mode === 'journey' ||
    (f.mode === 'identity' && f.role === 'monarch') ||
    (f.mode === 'landlord' && f.side === 'leader');
  return HEROES[f.hero].maxHp + Number(extra);
}

export function setupFor(f: Formation): ScenarioSetup | undefined {
  if (f.mode === 'landlord') return { kind: 'landlord', side: f.side };
  if (f.mode === 'siege')
    return isBoss(f.hero)
      ? { kind: 'siege', boss: f.hero, side: 'leader' }
      : { kind: 'siege', boss: f.boss, side: 'team' };
}

const roles: Preference[] = ['random', 'monarch', 'loyalist', 'rebel', 'renegade'];
interface Props {
  formation: Formation;
  choose: (patch: Partial<Formation>) => void;
  onStart: () => void;
  difficulty: Difficulty;
  onDifficulty: (level: Difficulty) => void;
  journey: Journey | null;
  onNew: () => void;
}

export function ModeControls({
  formation: f,
  choose,
  difficulty,
  onDifficulty,
  onStart,
  journey: j,
  onNew,
}: Props) {
  const open = usePanel();
  const { current } = useSkins();
  const { mode, hero, boss, seatCount, edition } = f;
  const lord = isBoss(hero);
  const start =
    mode === 'identity'
      ? '开始对局'
      : mode === 'siege'
        ? lord
          ? '镇守天关'
          : '出阵讨伐'
        : mode === 'landlord'
          ? '开局对战'
          : !j
            ? '踏上征途'
            : j.page === 'reward'
              ? '选取战利品'
              : j.page === 'lost' || j.page === 'cleared'
                ? '查看战绩'
                : '继续远征';
  const help = () => open({ kind: 'modeInfo' });
  const route = mode === 'journey';
  return (
    <div className="embark" data-formation={mode}>
      <div className="mode-tabs" role="group" aria-label="选择玩法">
        {(Object.keys(modes) as Mode[]).map((k) => {
          const { Icon, title } = modes[k];
          return (
            <button
              key={k}
              data-game-mode={k}
              aria-pressed={mode === k}
              onClick={() => {
                choose({ mode: k });
                soundEngine.playCardSnap();
              }}
            >
              <Icon aria-hidden="true" />
              {title}
              {k === 'journey' && j && j.page !== 'cleared' && <i />}
            </button>
          );
        })}
      </div>
      <div className="match-options">
        {mode === 'identity' ? (
          <div role="group" aria-label="人数">
            {([5, 8] as const).map((n) => (
              <button
                key={n}
                aria-pressed={seatCount === n}
                title={n === 5 ? '一主一忠两反一内' : '一主两忠四反一内'}
                onClick={() => choose({ seatCount: n })}
              >
                {n === 5 ? '五人' : '八人'}
              </button>
            ))}
          </div>
        ) : (
          <button className="mode-read" onClick={help}>
            <BookOpen size={15} />
            玩法
          </button>
        )}
        {route ? (
          <button className="route-mode" onClick={j ? onNew : help}>
            {j ? '重新远征' : '扩展 · 161'}
            <ChevronRight size={13} />
          </button>
        ) : (
          <div role="group" aria-label="牌组">
            {(['classic', 'expanded'] as const).map((deck) => (
              <button key={deck} aria-pressed={edition === deck} onClick={() => choose({ edition: deck })}>
                {deck === 'classic' ? '经典 · 109' : '扩展 · 161'}
              </button>
            ))}
          </div>
        )}
        <DifficultySelect value={difficulty} onChange={onDifficulty} />
      </div>
      {mode === 'identity' && (
        <div className="role-picker">
          <span className="role-label">身份</span>
          <div role="radiogroup" aria-label="身份选择">
            {roles.map((id) => (
              <label key={id} title={id === 'random' ? '随机分配身份' : ROLE_META[id].goal}>
                <input
                  type="radio"
                  name="role"
                  checked={f.role === id}
                  onChange={() => {
                    choose({ role: id });
                    soundEngine.playCardSnap();
                  }}
                />
                <span>{id === 'random' ? '随机' : ROLE_META[id].label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      {mode === 'siege' && (
        <div className="deployment siege-side">
          <button aria-pressed={!lord} onClick={() => choose({ hero: f.soldier })}>
            讨伐
          </button>
          <button aria-pressed={lord} onClick={() => choose({ hero: boss })}>
            当首领
          </button>
          <button className="boss-select" onClick={() => open({ kind: 'boss' })} aria-label="选择首领">
            <img alt="" src={assetUrl(current(boss).face)} />
            {HEROES[boss].name}
            <ChevronDown size={15} />
          </button>
        </div>
      )}
      {mode === 'landlord' && (
        <div className="deployment" role="group" aria-label="选择阵营">
          {(['random', 'leader', 'team'] as const).map((key) => (
            <button key={key} aria-pressed={f.side === key} onClick={() => choose({ side: key })}>
              {key === 'random' ? '随机' : key === 'leader' ? '地主' : '农民'}
            </button>
          ))}
        </div>
      )}
      {route && (
        <div className="deployment">
          <button className="journey-note" onClick={j ? onStart : help}>
            <Flag size={15} />
            {j ? (
              <>
                {HEROES[j.hero].name} · {levels[j.difficulty].name} ·{' '}
                {j.page === 'cleared'
                  ? '已通关'
                  : '第 ' + Math.min(gateCount, j.path.length + Number(j.page === 'road')) + ' 关'}
                {j.page === 'reward' ? ' · 待领奖' : j.page === 'battle' ? ' · 已存档' : ''}
              </>
            ) : (
              <>两路择一 · 战利品强化 · 中途可续战</>
            )}
          </button>
        </div>
      )}
      <button id="start-btn" className="gold start" onClick={onStart}>
        {route ? <Map size={21} /> : <Swords size={22} />}
        {start}
        <Play size={14} fill="currentColor" />
      </button>
    </div>
  );
}

export function ChooseBoss({
  selected,
  confirm,
  close,
}: {
  selected: BossId;
  confirm: (id: BossId) => void;
  close: () => void;
}) {
  const { current } = useSkins();
  const [id, pick] = useState(selected);
  const power = bossBook[id];
  return (
    <Dialog title="选择首领" close={close} className="boss-gallery">
      <div className="boss-grid">
        {['shen', 'mo'].flatMap((faction) =>
          bossIds
            .filter((k) => k.startsWith(faction))
            .map((k) => (
              <button
                key={k}
                data-boss={k}
                aria-pressed={id === k}
                data-house={faction}
                onClick={() => {
                  pick(k);
                  soundEngine.preview(k);
                }}
              >
                <img src={assetUrl(current(k).face)} alt="" />
                <span>{HEROES[k].name}</span>
              </button>
            ))
        )}
      </div>
      <div className="boss-profile" data-house={HEROES[id].faction}>
        <h3>
          {HEROES[id].name}{' '}
          <small>
            {HEROES[id].epithet} · {power.hp} 体力
          </small>
        </h3>
        <p>
          <b>蓄势 · {power.name}</b>　{power.effect}
        </p>
        <span>{HEROES[id].skills.map((s) => s.name).join('　/　')}</span>
      </div>
      <footer>
        <button className="secondary" onClick={close}>
          取消
        </button>
        <button className="gold" onClick={() => confirm(id)}>
          选定{HEROES[id].name}
        </button>
      </footer>
    </Dialog>
  );
}

function DifficultySelect({ value, onChange }: { value: Difficulty; onChange: (level: Difficulty) => void }) {
  return (
    <label className="level-select" title={'对手难度 · ' + levels[value].hint}>
      <span>AI</span>
      {levels[value].name}
      <select aria-label="对手难度" value={value} onChange={(e) => onChange(e.target.value as Difficulty)}>
        {(['casual', 'standard', 'expert'] as const).map((k) => (
          <option key={k} value={k}>
            {levels[k].name}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  );
}
