import { useSyncExternalStore } from 'react';
import { AudioLines, Volume2 } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { repertoire } from '../audio/voiceBook';
import { HEROES } from '../engine/heroes';
import type { HeroId } from '../engine/types';

const speaker = soundEngine.speech;
export function useSpeaker() {
  return useSyncExternalStore(speaker.subscribe, speaker.snapshot);
}

export function VoiceShelf({ hero }: { hero: HeroId }) {
  const playing = useSpeaker();
  const texts = repertoire(hero);
  const labels = [
    '登场',
    '受伤',
    '濒死',
    '阵亡',
    '击杀',
    '胜利',
    '败北',
    ...HEROES[hero].skills.flatMap((s) => [s.name + '一', s.name + '二']),
  ];
  return (
    <details className="voice-shelf">
      <summary>
        <AudioLines size={18} />
        武将台词 · {texts.length} 句
      </summary>
      <small>
        {soundEngine.voiceEnabled
          ? '点选试听 · 中文合成配音，可在设置中调整音量'
          : '已静音 · 试听请开启游戏声音和武将配音，并调高配音音量'}
      </small>
      {texts.map((t, i) => {
        const live = playing?.hero === hero && playing.text === t;
        return (
          <button
            key={t}
            disabled={!soundEngine.voiceEnabled}
            aria-pressed={live}
            onClick={() => (live ? speaker.stop() : soundEngine.preview(hero, t))}
          >
            <Volume2 size={15} />
            <b>{labels[i] ?? '特别'}</b>
            <span>{t}</span>
          </button>
        );
      })}
    </details>
  );
}

export function Captions({ activeSkill }: { activeSkill?: string }) {
  const line = useSpeaker();
  if (!line || line.cue === 'preview' || (line.text === activeSkill && line.cue === 'skill')) return null;
  return (
    <div className="captions" role="status" data-actor={line.hero}>
      <b>{HEROES[line.hero].name}</b>
      <span>{line.text}</span>
    </div>
  );
}
