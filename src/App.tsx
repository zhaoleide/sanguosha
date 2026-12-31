import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { voicePlan, createCast } from './audio/voicePlan';
import { soundEngine } from './audio/soundEngine';
import { BattleTableScreen } from './components/BattleTableScreen';
import { GUESS_ORDER } from './components/HeroSeatCard';
import { LobbyScreen } from './components/LobbyScreen';
import { Panels, PromptModals } from './components/PromptModals';
import { fullscreen, Header, loadPreferences, Preferences, Settings, storageKey } from './components/Settings';
import { Dialog, Panel, PanelContext } from './components/Shared';
import { createPractice, isMyth, lessonReached } from './engine/mythPractice';
import { fieldCues } from './vfx/field';
import { canPassAutomatically } from './engine/combatGuide';
import { computeAiAction } from './engine/ai';
import { applyAction, createGame, getPlayer } from './engine/gameEngine';
import type { GameAction, GameState } from './engine/types';
import { isBoss } from './engine/bosses';
import { modeName, sideName, raidFor } from './engine/scenario';
import { beginJourney, type Journey } from './engine/journey';
import { HEROES } from './engine/heroes';
import {
  ModeControls,
  ChooseBoss,
  defaults,
  modes,
  setupFor,
  startingHp,
  type Formation,
} from './components/ModeControls';
import { JourneyPanel } from './components/JourneyPanel';
import { ModeInfo } from './components/ModeInfo';
import { useJourney } from './components/useJourney';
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
    screen: 'battle',
    round,
    phase,
    turnIndex,
    practice: !!state.practice,
    dreamSeat: state.dreamSeat,
    mode: state.scenario?.kind ?? 'identity',
    raid: raidFor(state),
    gate: state.scenario?.kind === 'journey' ? state.scenario.index : undefined,
    edition: state.edition,
    difficulty: state.difficulty,
    seatCount: players.length,
    coordinates:
      players.length < 5
        ? '0 bottom, remaining seats clockwise from right'
        : players.length === 8
          ? '0 bottom, 1-2 right, 3-5 top right to left, 6-7 left'
          : '0 bottom, 1 right, 2 top right, 3 top left, 4 left',
    seats: players.map((p) => ({
      id: p.id,
      hero: p.heroId,
      hp: p.hp,
      maxHp: p.maxHp,
      alive: p.alive,
      role: p.isHuman || p.roleRevealed || winner ? p.role : undefined,
      side: state.scenario ? sideName(state, p) : undefined,
      guessedRole: p.guessedRole,
      handCount: p.hand.length,
      equips: p.equips,
      judges: p.judges,
      skillsLost: p.skillsLost,
      jiuActive: p.jiuActive,
      chained: p.chained,
      faceDown: p.faceDown,
      silenced: p.silenced,
      myth: p.myth,
      shield: p.shield,
      rage: p.rage,
      awakened: p.awakened,
      storedCount: p.stored.length,
      starCount: p.stars.length,
      limitedUsed: p.limitedUsed,
    })),
    hand: you.hand,
    stars: you.stars,
    stored: you.stored,
    drawCount: state.drawPile.length,
    discardCount: state.discardPile.length,
    prompt: !prompt
      ? null
      : prompt.playerId !== you.id
        ? { waitingFor: prompt.playerId }
        : prompt.type === 'PICK_TARGET_CARD'
          ? { ...prompt, options: prompt.options.map((o) => o.label) }
          : prompt,
    recent: state.recentShowcase.slice(-3),
    winner,
  };
}

type Step = ReturnType<typeof applyAction>;

export function App() {
  const [formation, setFormation] = useState<Formation>(defaults);
  const { hero, role, seatCount, edition, mode } = formation;
  const journey = useJourney();
  function choose(patch: Partial<Formation>) {
    setFormation((old) => {
      const next = { ...old, ...patch };
      if (patch.hero) {
        if (isBoss(patch.hero)) next.boss = patch.hero;
        else next.soldier = patch.hero;
      }
      return next;
    });
  }
  const [prefs, setPrefs] = useState(loadPreferences);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const state = step?.state;
  const current = useRef<GameState | null>(null);
  const cast = useRef(createCast());
  const [match, setMatch] = useState(0);
  const [cleared, setCleared] = useState(false);
  const [fast, setFast] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);

  const change = (patch: Partial<Preferences>) => {
    if (patch.reduced !== undefined && patch.reduced !== prefs.reduced) {
      // Switching animation modes should never replay the previous action.
      setStep((previous) => previous && { ...previous, events: [] });
    }
    setPrefs((previous) => ({ ...previous, ...patch }));
  };
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = prefs.theme;
    document.documentElement.dataset.motion = prefs.reduced ? 'reduced' : 'full';
    soundEngine.configure(prefs);
    try {
      localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch {
      /* session settings still work without storage */
    }
  }, [prefs]);

  useEffect(() => {
    const gesture = () => soundEngine.unlock();
    const keyboard = (e: KeyboardEvent) => {
      gesture();
      if (
        !e.isComposing &&
        !e.repeat &&
        !document.querySelector('dialog[open]') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement) &&
        e.key.toLowerCase() === 'f'
      )
        fullscreen();
    };
    function visibility() {
      setHidden(document.hidden);
      if (document.hidden) soundEngine.suspend();
      else soundEngine.unlock();
    }
    document.addEventListener('pointerdown', gesture, true);
    document.addEventListener('keydown', keyboard);
    document.addEventListener('visibilitychange', visibility);
    window.advanceTime ??= (ms) =>
      new Promise((resolve) => {
        const end = performance.now() + Math.max(0, ms);
        const tick = () => {
          if (performance.now() >= end) resolve();
          else requestAnimationFrame(tick);
        };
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
    window.render_game_to_text = () =>
      JSON.stringify({
        ...(state
          ? visibleState(state)
          : { screen: 'lobby', hero, role, seatCount, edition, mode, difficulty: prefs.difficulty }),
        journey: journey.run && {
          page: journey.run.page,
          hero: journey.run.hero,
          path: journey.run.path,
          loot: journey.run.loot,
        },
        panel: panel?.kind,
        speaking: soundEngine.speech.snapshot()?.hero,
        fast,
        speed: prefs.speed,
        trialComplete: !!state?.practice && cleared,
        selectedCards: [...document.querySelectorAll('.hand [data-selected="true"]')].map((el) =>
          el.getAttribute('data-card')
        ),
        guide: document.querySelector('.guide')?.textContent,
      });
    return () => {
      delete window.render_game_to_text;
    };
  }, [
    state,
    panel,
    role,
    hero,
    mode,
    journey.run,
    fast,
    prefs.speed,
    prefs.difficulty,
    seatCount,
    edition,
    cleared,
  ]);

  function commit(next: Step, silent = false) {
    const plan = voicePlan(cast.current, next.state, next.events, !current.current);
    current.current = next.state;
    if (lessonReached(next.state, next.events)) setCleared(true);
    setStep({ state: next.state, events: plan.events });
    if (!silent || next.state.winner) soundEngine.consume(plan.events, prefs.speed, prefs.reduced, plan.lines);
    if (next.state.winner) setFast(false);
  }

  function enter(opening: Step, restored = false) {
    soundEngine.reset();
    current.current = null;
    cast.current = createCast();
    setPanel(null);
    setMatch((n) => n + 1);
    setCleared(false);
    setFast(false);
    commit(opening, restored);
  }

  function travel(j: Journey) {
    if (j.page === 'battle') {
      const opening = journey.resume(j);
      if (opening) {
        choose({ hero: j.hero, mode: 'journey' });
        enter(opening, j.steps > 0);
        return;
      }
    } else journey.save(j);
    setPanel({ kind: 'journey' });
  }

  function start(practice = false) {
    if (practice && isMyth(hero)) {
      enter(createPractice(hero));
      return;
    }
    if (mode === 'journey') {
      travel(journey.run ?? beginJourney(hero, prefs.difficulty));
      return;
    }
    enter(
      createGame({
        humanHeroId: hero,
        preferredRole: role,
        seatCount,
        edition,
        difficulty: prefs.difficulty,
        scenario: setupFor(formation),
      })
    );
  }

  function rematch() {
    if (state?.scenario?.kind === 'journey') {
      leave();
      setPanel({ kind: 'journey' });
    } else start(!!state?.practice);
  }

  function leave() {
    soundEngine.reset();
    current.current = null;
    setFast(false);
    setStep(null);
    setPanel(null);
  }

  function dispatch(action: GameAction) {
    if (!state || current.current !== state || state.winner || state.prompt?.playerId !== state.players[0].id)
      return;
    commit(journey.play(state, action));
  }

  function guess(id: string) {
    if (!state || state !== current.current) return;
    const players = state.players.map((p) => {
      if (p.id !== id || p.isHuman || p.roleRevealed) return p;
      const index = GUESS_ORDER.indexOf(p.guessedRole ?? 'unknown');
      return { ...p, guessedRole: GUESS_ORDER[(index + 1) % GUESS_ORDER.length] };
    });
    const next = { ...state, players };
    current.current = next;
    setStep((previous) => previous && { ...previous, state: next });
    soundEngine.playCardSnap();
  }

  useEffect(() => {
    if (!state || panel || state.winner || hidden || !prefs.autoPass || !canPassAutomatically(state)) return;
    const timer = window.setTimeout(
      () => {
        if (current.current !== state || document.hidden || document.querySelector('dialog[open]')) return;
        dispatch({ type: 'RESPOND_CARD', playerId: state.players[0].id, cardId: null });
      },
      prefs.speed === 2 ? 460 : 760
    );
    return () => clearTimeout(timer);
  }, [state, panel, prefs.autoPass, prefs.speed, hidden]);

  useEffect(() => {
    if (
      !state ||
      panel ||
      state.winner ||
      !state.prompt ||
      hidden ||
      getPlayer(state, state.prompt.playerId).isHuman
    )
      return;
    const rush = fast && !state.players[0].alive;
    const major = step?.events.find((e) => e.type === 'SKILL_CUTIN' && e.major);
    const pause = major?.type === 'SKILL_CUTIN' ? (isMyth(major.heroId) ? 1550 : 1120) : 610;
    const timer = window.setTimeout(
      () => {
        if (current.current !== state || document.hidden) return;
        let next = state;
        let events: Step['events'] = [];
        // Yield in batches while spectating. Fast-forward never answers for a player.
        for (let i = 0; i < (rush ? 48 : 1); i++) {
          if (next.winner || !next.prompt || getPlayer(next, next.prompt.playerId).isHuman) break;
          const result = journey.play(next, computeAiAction(next));
          next = result.state;
          if (!rush) events = result.events;
        }
        commit({ state: next, events }, rush);
      },
      rush ? 16 : pause / prefs.speed
    );
    return () => clearTimeout(timer);
  }, [step, state, fast, prefs.speed, panel, hidden]);

  const finishDelay =
    step?.state.winner && !prefs.reduced
      ? Math.max(0, ...fieldCues(step.state, step.events, prefs.speed).map((cue) => cue.duration + cue.delay))
      : 0;
  const close = () => setPanel(null);
  const restart = () => setPanel({ kind: 'restartJourney' });
  const label = state
    ? modeName(state.scenario, state.players.length)
    : mode === 'identity'
      ? modeName(undefined, seatCount)
      : modes[mode].title;
  return (
    <SkinProvider reduced={prefs.reduced}>
      <PanelContext.Provider value={setPanel}>
        <div className={'world ' + (step ? 'in-battle' : 'in-lobby')}>
          <Header
            cleared={cleared}
            trial={state?.practice && isMyth(hero) ? hero : undefined}
            label={label}
            prefs={prefs}
            change={change}
            battle={!!step}
            round={state?.round}
          />
          {step ? (
            <BattleTableScreen
              key={match}
              {...step}
              prefs={prefs}
              onDispatch={dispatch}
              onCycleGuessRole={guess}
              fast={fast}
              onFast={() => {
                soundEngine.reset();
                setStep((previous) => previous && { ...previous, events: [] });
                setFast((v) => !v);
              }}
            />
          ) : (
            <LobbyScreen
              startingHp={startingHp(formation)}
              covered={!!panel}
              selectedHeroId={hero}
              onSelectHero={(hero) => choose({ hero })}
              voiceOn={prefs.sound && prefs.voices && prefs.voiceVolume > 0}
            >
              <ModeControls
                formation={formation}
                choose={choose}
                onStart={() => start()}
                onNew={restart}
                journey={journey.run}
                difficulty={prefs.difficulty}
                onDifficulty={(difficulty) => change({ difficulty })}
              />
            </LobbyScreen>
          )}
        </div>
        {state && (
          <PromptModals
            key={match + '-' + state.eventSeq}
            covered={!!panel}
            captions={prefs.captions}
            finaleDelay={finishDelay}
            state={state}
            onDispatch={dispatch}
            onRematch={rematch}
            onBackToLobby={leave}
          />
        )}
        {panel &&
          (panel.kind === 'settings' ? (
            <Settings prefs={prefs} change={change} close={close} />
          ) : panel.kind === 'modeInfo' ? (
            <ModeInfo state={state} formation={formation} close={close} />
          ) : panel.kind === 'boss' ? (
            <ChooseBoss
              selected={formation.boss}
              close={close}
              confirm={(boss) => {
                choose(isBoss(hero) ? { boss, hero: boss } : { boss });
                close();
              }}
            />
          ) : panel.kind === 'journey' && journey.run ? (
            <JourneyPanel
              run={journey.run}
              move={travel}
              restart={restart}
              close={close}
              temporary={journey.temporary}
              broken={journey.broken}
            />
          ) : panel.kind === 'restartJourney' ? (
            <Dialog title="重新远征" close={close}>
              <p>以{HEROES[hero].name}重新出征，将替换当前的远征记录和战利品。</p>
              <footer>
                <button className="secondary" onClick={close}>
                  保留进度
                </button>
                <button className="gold" onClick={() => travel(beginJourney(hero, prefs.difficulty))}>
                  重新出发
                </button>
              </footer>
            </Dialog>
          ) : (
            <Panels
              panel={panel}
              state={state}
              cleared={cleared}
              close={close}
              leave={leave}
              practice={() => start(true)}
            />
          ))}
      </PanelContext.Provider>
    </SkinProvider>
  );
}

export default App;
