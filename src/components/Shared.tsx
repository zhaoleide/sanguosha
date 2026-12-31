import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { motifStyle, skillArtOf } from '../vfx/motifs';
import { FACTION_META } from '../engine/heroes';
import type { CardInstance, CardName, Faction, HeroDef, HeroId } from '../engine/types';

export type Panel =
  | { kind: 'settings' | 'rules' | 'log' | 'leave' }
  | { kind: 'hero'; heroId: HeroId }
  | { kind: 'card'; card: CardInstance; effective?: CardName; play?: string };

export const PanelContext = createContext<(panel: Panel) => void>(() => {});
export const usePanel = () => useContext(PanelContext);

export function Dialog({ title, close, className = '', children, skill }: {
  title: string; close?: () => void; className?: string; children: ReactNode; skill?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={'dialog ' + className} aria-label={title}
      onCancel={e => { e.preventDefault(); close?.(); }}
      onClick={e => { if (e.target === e.currentTarget) close?.(); }}>
      <div className="dialog-body">
        <header className="dialog-title" data-skill-heading={skill}>
          <h2>{skill && <i aria-hidden="true" style={motifStyle(skillArtOf(skill)[0])} />}{title}</h2>
          {close && <button className="icon-button" onClick={close} aria-label="关闭"><X /></button>}
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Hp({ hp, max = hp }: { hp: number; max?: number }) {
  return <span className="life" aria-label={'体力 ' + hp + '/' + max} data-low={hp <= 1}>
    {Array.from({ length: max }, (_, i) => <i key={i} className={i >= hp ? 'empty' : ''} />)}
  </span>;
}

export function Banner({ faction }: { faction: Faction }) {
  return <span className={'faction ' + faction}>{FACTION_META[faction].label}</span>;
}

export function face(id: HeroId) { return '/assets/faces/' + id + '.webp'; }

// Each original has a different composition. These anchors preserve the face
// both in a tall portrait window and in a shallow skill banner.
export const portraitFocus: Record<HeroId, string> = {
  caocao: '40% 19%', guojia: '38% 25%', zhenji: '42% 18%', wangyi: '50% 29%', zhangchunhua: '58% 32%',
  zhaoyun: '58% 30%', zhugeliang: '38% 22%', huangyueying: '63% 34%', zhurong: '50% 23%', guanyinping: '62% 25%',
  sunshangxiang: '26% 24%', zhouyu: '56% 21%', sunquan: '52% 29%', daqiao: '46% 25%', xiaoqiao: '69% 21%',
  lubu: '42% 24%', diaochan: '46% 23%', huatuo: '56% 28%', caiwenji: '65% 18%', lvlingqi: '61% 16%',
};

export function SkillList({ hero }: { hero: HeroDef }) {
  return <dl className="skill-list">
    {hero.skills.map(s => <div key={s.id}>
      <dt>{s.name}</dt><dd>{s.tag && <b>{s.tag}</b>}{s.description}</dd>
    </div>)}
  </dl>;
}
