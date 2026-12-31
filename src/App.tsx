import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { BattleTableScreen } from './components/BattleTableScreen';
import { GUESS_ORDER } from './components/HeroSeatCard';
import { LobbyScreen } from './components/LobbyScreen';
import { Panels, PromptModals } from './components/PromptModals';
import { fullscreen, Header, loadPreferences, Preferences, Settings, storageKey } from './components/Settings';
import { Panel, PanelContext } from './components/Shared';
import { computeAiAction } from './engine/ai';
import { applyAction, createGame, getPlayer } from './engine/gameEngine';
import type { DeckEdition, GameAction, GameState, HeroId, RoleId, SeatCount } from './engine/types';
import { SkinProvider } from './skins/SkinProvider';

declare global {
  interface Window {
    render_game_to_text?: () => string;
    advanceTime?: (ms: number) => Promise<void>;
  }
}

function visibleState(state: GameState) {
  const { round, phase, turnIndex, players, prompt, winner } = state;
  const you = players[0];
  return {
    screen: 'battle', round, phase, turnIndex,
    edition: state.edition, seatCount: players.length,
    coordinates: players.length === 8 ? '0 bottom, 1-2 right, 3-5 top right to left, 6-7 left' : '0 bottom, 1 right, 2 top right, 3 top left, 4 left',
    seats: players.map(p => ({
      id: p.id, hero: p.heroId, hp: p.hp, maxHp: p.maxHp, alive: p.alive,
      role: p.isHuman || p.roleRevealed || winner ? p.role : undefined,
      guessedRole: p.guessedRole, handCount: p.hand.length, equips: p.equips, judges: p.judges,
      skillsLost: p.skillsLost, jiuActive: p.jiuActive, chained: p.chained, faceDown: p.faceDown,
      silenced: p.silenced, shield: p.shield, rage: p.rage, awakened: p.awakened,
      storedCount: p.stored.length, starCount: p.stars.length, limitedUsed: p.limitedUsed,
    })),
    hand: you.hand, stars: you.stars, stored: you.stored, drawCount: state.drawPile.length, discardCount: state.discardPile.length,
    prompt: !prompt ? null : prompt.playerId !== you.id ? { waitingFor: prompt.playerId } :
      prompt.type === 'PICK_TARGET_CARD' ? { ...prompt, options: prompt.options.map(o => o.label) } : prompt,
    recent: state.recentShowcase.slice(-3), winner,
  };
}

type Step = ReturnType<typeof applyAction>;

export function App() {
  const [hero, setHero] = useState<HeroId>('zhaoyun');
  const [role, setRole] = useState<RoleId | 'random'>('random');
  const [seatCount, setSeatCount] = useState<SeatCount>(5);
  const [edition, setEdition] = useState<DeckEdition>('expanded');
  const [prefs, setPrefs] = useState(loadPreferences);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const state = step?.state;
  const current = useRef<GameState | null>(null);
  const [match, setMatch] = useState(0);
  const [fast, setFast] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);

  const change = (patch: Partial<Preferences>) => {
    if (patch.reduced !== undefined && patch.reduced !== prefs.reduced) {
      // Switching animation modes should never replay the previous action.
      setStep(previous => previous && { ...previous, events: [] });
    }
    setPrefs(previous => ({ ...previous, ...patch }));
  };
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = prefs.theme;
    document.documentElement.dataset.motion = prefs.reduced ? 'reduced' : 'full';
    soundEngine.configure(prefs);
    try { localStorage.setItem(storageKey, JSON.stringify(prefs)); }
    catch { /* session settings still work without storage */ }
  }, [prefs]);

  useEffect(() => {
    const gesture = () => soundEngine.unlock();
    const keyboard = (e: KeyboardEvent) => {
      gesture();
      if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target instanceof HTMLInputElement) && e.key.toLowerCase() === 'f') fullscreen();
    };
    function visibility() {
      setHidden(document.hidden);
      if (document.hidden) soundEngine.suspend();
      else soundEngine.unlock();
    }
    document.addEventListener('pointerdown', gesture, true);
    document.addEventListener('keydown', keyboard);
    document.addEventListener('visibilitychange', visibility);
    window.advanceTime ??= ms => new Promise(resolve => {
      const end = performance.now() + Math.max(0, ms);
      const tick = () => { if (performance.now() >= end) resolve(); else requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    return () => {
      document.removeEventListener('pointerdown', gesture, true);
      document.removeEventListener('keydown', keyboard);
      document.removeEventListener('visibilitychange', visibility);
      soundEngine.suspend();
    };
  }, []);

  useEffect(() => {
    window.render_game_to_text = () => JSON.stringify({
      ...(state ? visibleState(state) : { screen: 'lobby', hero, role, seatCount, edition }),
      panel: panel?.kind, fast, speed: prefs.speed,
      selectedCards: [...document.querySelectorAll('.hand [data-selected="true"]')].map(el => el.getAttribute('data-card')),
      guide: document.querySelector('.guide')?.textContent,
    });
    return () => { delete window.render_game_to_text; };
  }, [state, panel, role, hero, fast, prefs.speed, seatCount, edition]);

  function commit(next: Step, silent = false) {
    current.current = next.state;
    setStep(next);
    if (!silent) soundEngine.consume(next.events, prefs.speed, prefs.reduced);
    if (next.state.winner) {
      setFast(false);
      soundEngine.line(hero, next.state.winner.winnerIds.includes(next.state.players[0].id) ? 3 : 4, true);
    }
  }

  function start() {
    soundEngine.reset();
    setPanel(null);
    setMatch(n => n + 1);
    setFast(false);
    commit(createGame({ humanHeroId: hero, preferredRole: role, seatCount, edition }));
  }

  function leave() {
    soundEngine.reset();
    current.current = null;
    setFast(false);
    setStep(null);
    setPanel(null);
  }

  function dispatch(action: GameAction) {
    if (!state || current.current !== state || state.winner || state.prompt?.playerId !== state.players[0].id) return;
    commit(applyAction(state, action));
  }

  function guess(id: string) {
    if (!state || state !== current.current) return;
    const players = state.players.map(p => {
      if (p.id !== id || p.isHuman || p.roleRevealed) return p;
      const index = GUESS_ORDER.indexOf(p.guessedRole ?? 'unknown');
      return { ...p, guessedRole: GUESS_ORDER[(index + 1) % GUESS_ORDER.length] };
    });
    const next = { ...state, players };
    current.current = next;
    setStep(previous => previous && { ...previous, state: next });
    soundEngine.playCardSnap();
  }

  useEffect(() => {
    if (!state || panel || state.winner || !state.prompt || hidden ||
      getPlayer(state, state.prompt.playerId).isHuman) return;
    const rush = fast && !state.players[0].alive;
    const major = step?.events.some(e => e.type === 'SKILL_CUTIN' && e.major);
    const timer = window.setTimeout(() => {
      if (current.current !== state || document.hidden) return;
      let next = state;
      let events: Step['events'] = [];
      // Yield in batches while spectating. Fast-forward never answers for a player.
      for (let i = 0; i < (rush ? 48 : 1); i++) {
        if (next.winner || !next.prompt || getPlayer(next, next.prompt.playerId).isHuman) break;
        const result = applyAction(next, computeAiAction(next));
        next = result.state;
        if (!rush) events = result.events;
      }
      commit({ state: next, events }, rush);
    }, rush ? 16 : (major ? 1120 : 610) / prefs.speed);
    return () => clearTimeout(timer);
  }, [step, state, fast, prefs.speed, panel, hidden]);

  const close = () => setPanel(null);
  return <SkinProvider reduced={prefs.reduced}><PanelContext.Provider value={setPanel}>
    <div className={'world ' + (step ? 'in-battle' : 'in-lobby')}>
      <Header seatCount={seatCount} prefs={prefs} change={change} battle={!!step} round={state?.round} />
      {step ? <BattleTableScreen key={match} {...step} prefs={prefs} onDispatch={dispatch}
        onCycleGuessRole={guess} fast={fast} onFast={() => {
          soundEngine.reset();
          setStep(previous => previous && { ...previous, events: [] });
          setFast(v => !v);
        }} /> :
        <LobbyScreen seatCount={seatCount} edition={edition} onSeats={setSeatCount} onEdition={setEdition}
          covered={!!panel} selectedHeroId={hero} preferredRole={role} onSelectHero={setHero}
          onSelectRole={setRole} onStartGame={start} voiceOn={prefs.sound && prefs.voices} />}
    </div>
    {state && <PromptModals key={match + '-' + state.eventSeq} state={state} onDispatch={dispatch} onRematch={start} onBackToLobby={leave} />}
    {panel && (panel.kind === 'settings' ? <Settings prefs={prefs} change={change} close={close} /> :
      <Panels panel={panel} state={state} close={close} leave={leave} />)}
  </PanelContext.Provider></SkinProvider>;
}

export default App;
