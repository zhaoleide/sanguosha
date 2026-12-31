import { assetUrl } from '../assets';
import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { motifStyle, skillArtOf } from '../vfx/motifs';
import type { MythId } from '../engine/mythPractice';
import { FACTION_META } from '../engine/heroes';
import type { CardInstance, CardName, Faction, HeroDef, HeroId } from '../engine/types';

export type Panel =
  | { kind: 'settings' | 'rules' | 'log' | 'leave' | 'modeInfo' | 'boss' | 'journey' | 'restartJourney' }
  | { kind: 'hero' | 'skins'; heroId: HeroId }
  | { kind: 'trial'; heroId: MythId }
  | { kind: 'card'; card: CardInstance; effective?: CardName; play?: string };

export const PanelContext = createContext<(panel: Panel) => void>(() => {});
export const usePanel = () => useContext(PanelContext);

export function Dialog({ title, close, className = '', children, skill, art }: {
  title: string; close?: () => void; className?: string; children: ReactNode; skill?: string; art?: { portrait: string; focus: string };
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
          {art && <img src={assetUrl(art.portrait)} style={{ objectPosition: art.focus }} alt="" />}
          <h2>{skill && <i aria-hidden="true" style={motifStyle(skillArtOf(skill)[0])} />}{title}</h2>
          {close && <button className="icon-button" onClick={close} aria-label="关闭"><X /></button>}
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Hp({ hp, max = hp }: { hp: number; max?: number }) {
  if (max > 5) return <span className="life boss-hp" data-low={hp<=2} aria-label={'体力 '+hp+'/'+max}>
    <i/>{hp}/{max}</span>;
  return <span className="life" aria-label={'体力 ' + hp + '/' + max} data-low={hp <= 1}>
    {Array.from({ length: max }, (_, i) => <i key={i} className={i >= hp ? 'empty' : ''} />)}
  </span>;
}

export function Banner({ faction }: { faction: Faction }) {
  return <span className={'faction ' + faction}>{FACTION_META[faction].label}</span>;
}

export function SkillList({ hero }: { hero: HeroDef }) {
  return <dl className="skill-list">
    {hero.skills.map(s => <div key={s.id}>
      <dt>{s.name}</dt><dd>{s.tag && <b>{s.tag}</b>}{s.description}</dd>
    </div>)}
  </dl>;
}
