import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { HeroId } from '../engine/types';
import { choicesFor, readSelection, resolveSkin, type Artwork, type Skin } from './catalog';
import { artStore, type LocalArt } from './localArt';

const key = 'yunque.skins.v1';
const motionKey = 'yunque.motion.v1';
const SkinContext = createContext<{
  reduced: boolean;
  animate: boolean;
  setAnimate: (value: boolean) => void;
  current: (hero: HeroId) => Skin;
  choices: (hero: HeroId) => Skin[];
  equip: (hero: HeroId, id: string) => void;
  updateLocal: (hero: HeroId, art?: Artwork) => Promise<void>;
} | null>(null);

export const useSkins = () => useContext(SkinContext)!;

export function SkinProvider({ children, reduced }: { children: ReactNode; reduced: boolean }) {
  const [animate, changeMotion] = useState(() => {
    try { return localStorage.getItem(motionKey) !== 'off'; }
    catch { return true; }
  });
  function setAnimate(value: boolean) {
    changeMotion(value);
    try { localStorage.setItem(motionKey, value ? 'on' : 'off'); }
    catch { /* The switch still works in this session. */ }
  }
  const [selection, setSelection] = useState(() => {
    try { return readSelection(localStorage.getItem(key)); }
    catch { return {}; }
  });
  const [local, setLocal] = useState<LocalArt>({});
  useEffect(() => {
    let live = true;
    artStore().then(data => { if (live) setLocal(data); }).catch(() => {});
    return () => { live = false; };
  }, []);

  function equip(hero: HeroId, id: string) {
    const next = { ...selection, [hero]: id };
    setSelection(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { /* Session-only mode when browser storage is unavailable. */ }
  }

  async function updateLocal(hero: HeroId, art?: Artwork) {
    const next = await artStore({ hero, art });
    setLocal(next);
    if (!art && selection[hero] === 'custom') equip(hero, 'original');
  }

  return <SkinContext.Provider value={{
    reduced, animate, setAnimate,
    current: hero => resolveSkin(hero, selection[hero], local[hero]),
    choices: hero => choicesFor(hero, local[hero]),
    equip, updateLocal,
  }}>{children}</SkinContext.Provider>;
}
