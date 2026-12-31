import { BookOpen, FastForward, History, LogOut, Maximize, Settings2, Volume2, VolumeX } from 'lucide-react';
import license from '../../LICENSE?raw';
import { useSkins } from '../skins/SkinProvider';
import { Dialog, usePanel } from './Shared';

export interface Preferences {
  theme: 'jade' | 'celestial';
  speed: 1 | 2;
  sound: boolean;
  music: boolean;
  voices: boolean;
  reduced: boolean;
}

export const storageKey = 'yunque.preferences.v1';
export function loadPreferences(): Preferences {
  let p: Partial<Preferences> = {};
  try { p = JSON.parse(localStorage.getItem(storageKey) || '{}') ?? {}; }
  catch { /* use defaults when storage is unavailable */ }
  return {
    theme: p.theme === 'celestial' ? 'celestial' : 'jade',
    speed: p.speed === 2 ? 2 : 1,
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

export function Header({ prefs, change, battle, round, seatCount }: ControlProps & { battle: boolean; round?: number; seatCount: number }) {
  const open = usePanel();
  return <header className="topbar">
    {battle && <button className="icon-button" aria-label="退出对局" title="退出对局" onClick={() => open({ kind: 'leave' })}><LogOut /></button>}
    <div className="brand"><strong>云阙三国</strong><span>幻世杀</span></div>
    <span className="mode"><span>{seatCount === 8 ? '八人身份局' : '五人身份局'}{battle && ' · '}</span>{battle && '第 ' + round + ' 轮'}</span>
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
    <div className="setting-row">对局速度<div className="segments">
      {([1, 2] as const).map(speed => <button key={speed} aria-pressed={prefs.speed === speed} onClick={() => change({ speed })}>{speed} 倍</button>)}
    </div></div>
    {([['sound', '游戏声音'], ['voices', '武将配音 · 小乔、诸葛亮'], ['music', '背景乐 · 云水'], ['reduced', '减少动态效果']] as const).map(([k, label]) =>
      <div className="setting-row" key={k}>{label}
        <button className="switch" role="switch" aria-label={label} aria-checked={prefs[k]}
          disabled={!prefs.sound && (k === 'voices' || k === 'music')}
          onClick={() => change({ [k]: !prefs[k] })}><i /></button>
      </div>)}
    <div className="setting-row">动态皮肤{prefs.reduced && '（已减少动态效果）'}
      <button className="switch" role="switch" aria-label="动态皮肤" aria-checked={!prefs.reduced && animate}
        disabled={prefs.reduced} onClick={() => setAnimate(!animate)}><i /></button>
    </div>
    {document.fullscreenEnabled && <button className="secondary" onClick={fullscreen}><Maximize size={16} />切换全屏 · F</button>}
    <details className="game-license">
      <summary>使用许可 · 个人免费游玩，未经授权禁止商用</summary>
      <div className="license-text">{license.trim()}</div>
      <div className="license-notices">
        <a href="./THIRD_PARTY_NOTICES.txt" target="_blank" rel="noopener noreferrer">第三方软件声明</a>
        <a href="./assets/fx/OFL.txt" target="_blank" rel="noopener noreferrer">字体许可</a>
      </div>
    </details>
  </Dialog>;
}
