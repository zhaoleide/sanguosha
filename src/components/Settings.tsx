import { assetUrl } from '../assets';
import { BookOpen, FastForward, History, LogOut, Maximize, Settings2, Volume2, VolumeX } from 'lucide-react';
import { levels } from '../engine/counsel';
import type { Difficulty } from '../engine/types';
import type { MythId } from '../engine/mythPractice';
import license from '../../LICENSE?raw';
import { useSkins } from '../skins/SkinProvider';
import { Dialog, usePanel } from './Shared';

export interface Preferences {
  difficulty: Difficulty;
  theme: 'jade' | 'celestial';
  speed: 1 | 2;
  sound: boolean;
  music: boolean;
  voices: boolean;
  voiceVolume: number;
  captions: boolean;
  reduced: boolean;
  autoPass: boolean;
  quickPlay: boolean;
}

export const storageKey = 'yunque.preferences.v1';
export function loadPreferences(): Preferences {
  let p: Partial<Preferences> = {};
  try { p = JSON.parse(localStorage.getItem(storageKey) || '{}') ?? {}; }
  catch { /* use defaults when storage is unavailable */ }
  return {
    difficulty: p.difficulty === 'casual' || p.difficulty === 'expert' ? p.difficulty : 'standard',
    autoPass: p.autoPass !== false, quickPlay: p.quickPlay === true,
    theme: p.theme === 'celestial' ? 'celestial' : 'jade',
    speed: p.speed === 2 ? 2 : 1,
    voiceVolume: typeof p.voiceVolume === 'number' ? Math.max(0, Math.min(100, p.voiceVolume)) : 90,
    captions: p.captions !== false,
    sound: p.sound !== false, voices: p.voices !== false, music: p.music === true,
    reduced: typeof p.reduced === 'boolean' ? p.reduced : matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
}

interface ControlProps {
  prefs: Preferences;
  change: (patch: Partial<Preferences>) => void;
}

export function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  else if (document.fullscreenEnabled) void document.documentElement.requestFullscreen().catch(() => {});
}

export function Header({ prefs, change, battle, round, label, trial, cleared }: ControlProps & { trial?: MythId; cleared: boolean; battle: boolean; round?: number; label: string }) {
  const open = usePanel();
  return <header className="topbar">
    {battle && <button className="icon-button" aria-label="退出对局" title="退出对局" onClick={() => open({ kind: 'leave' })}><LogOut /></button>}
    <div className="brand"><strong>云阙三国</strong><span>幻世杀</span></div>
    {trial ? <button className="trial-link" data-cleared={cleared} aria-live="polite" title="查看试招指引或重新挑战" onClick={() => open({ kind: 'trial', heroId: trial })}>
      {cleared ? '试招达成' : '试招指引'}<span> · 第 {round} 轮</span>
    </button> : <span className="mode"><span>{label}{battle && ' · '}</span>{battle && '第 ' + round + ' 轮'}</span>}
    <nav>
      {battle && <>
        <button aria-label={'AI 速度 ' + prefs.speed + ' 倍'} title="切换对局速度" onClick={() => change({ speed: prefs.speed === 1 ? 2 : 1 })}><FastForward />{prefs.speed}×</button>
        <button aria-label="战报" onClick={() => open({ kind: 'log' })}><History /><span>战报</span></button>
      </>}
      <button onClick={() => open({ kind: 'rules' })} aria-label="规则与牌谱"><BookOpen /><span>规则</span></button>
      <button className="icon-button" aria-label={prefs.sound ? '静音' : '开启声音'} title={prefs.sound ? '静音' : '开启声音'}
        onClick={() => change({ sound: !prefs.sound })}>{prefs.sound ? <Volume2 /> : <VolumeX />}</button>
      <button className="icon-button" aria-label="设置" title="设置" onClick={() => open({ kind: 'settings' })}><Settings2 /></button>
    </nav>
  </header>;
}

export function Settings({ prefs, change, close }: ControlProps & { close: () => void }) {
  const { animate, setAnimate } = useSkins();
  return <Dialog title="对局设置" close={close} className="settings">
    <div className="setting-row">牌桌主题<div className="segments">
      <button aria-pressed={prefs.theme === 'jade'} onClick={() => change({ theme: 'jade' })}>玄玉暗金</button>
      <button aria-pressed={prefs.theme === 'celestial'} onClick={() => change({ theme: 'celestial' })}>云阙琉璃</button>
    </div></div>
    <div className="setting-row">对手难度<div className="segments">
      {(['casual','standard','expert'] as const).map(level => <button key={level} aria-pressed={prefs.difficulty===level}
        onClick={()=>change({difficulty:level})}>{levels[level].name}</button>)}
    </div></div>
    <div className="level-hint">{levels[prefs.difficulty].hint} 从下一局生效，闯关沿用开局难度。</div>
    <div className="setting-row">对局速度<div className="segments">
      {([1, 2] as const).map(speed => <button key={speed} aria-pressed={prefs.speed === speed} onClick={() => change({ speed })}>{speed} 倍</button>)}
    </div></div>
    {([['sound', '游戏声音'], ['voices', '武将配音 · 52 将'], ['captions', '对局语音字幕'], ['music', '背景乐 · 云水'], ['autoPass', '无可用响应时自动跳过'], ['quickPlay', '单击使用无目标牌'], ['reduced', '减少动态效果']] as const).map(([k, label]) =>
      <div className="setting-row" key={k}>{label}
        <button className="switch" role="switch" aria-label={label} aria-checked={prefs[k]}
          disabled={!prefs.sound && (k === 'voices' || k === 'music')}
          onClick={() => change({ [k]: !prefs[k] })}><i /></button>
      </div>)}
    <label className="setting-row">配音音量
      <input type="range" aria-label="配音音量" disabled={!prefs.sound || !prefs.voices} min={0} max={100} value={prefs.voiceVolume}
        onChange={e => change({ voiceVolume: e.currentTarget.valueAsNumber })} /><small>{prefs.voiceVolume}%</small>
    </label>
    <div className="setting-row">动态皮肤{prefs.reduced && '（已减少动态效果）'}
      <button className="switch" role="switch" aria-label="动态皮肤" aria-checked={!prefs.reduced && animate}
        disabled={prefs.reduced} onClick={() => setAnimate(!animate)}><i /></button>
    </div>
    {document.fullscreenEnabled && <button className="secondary" onClick={fullscreen}><Maximize size={16} />切换全屏 · F</button>}
    <details className="game-license">
      <summary>出牌操作与快捷键</summary>
      <p>单目标牌可以拖到亮起的武将。无目标牌可以双击，或拖到牌桌。预计伤害按命中计算，未计闪避、转移或临时响应。</p>
      <p>A 选杀，响应时 A 出杀、S 出闪。E 结束出牌。右键或 Esc 取消选择。七进首次发动后，可直接用黑牌接连选择新目标。</p>
      <p>快捷响应只使用原牌，技能转化请手动选择。试招和濒死求救始终保留选择。</p>
    </details>
    <details className="game-license">
      <summary>使用许可 · 个人免费游玩，未经授权禁止商用</summary>
      <div className="license-text">{license.trim()}</div>
      <div className="license-notices">
        <a href={assetUrl('./THIRD_PARTY_NOTICES.txt')} target="_blank" rel="noopener noreferrer">第三方软件声明</a>
        <a href={assetUrl('./assets/fx/OFL.txt')} target="_blank" rel="noopener noreferrer">字体许可</a>
      </div>
    </details>
  </Dialog>;
}
