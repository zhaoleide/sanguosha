import { useRef, useState } from 'react';
import { applyAction } from '../engine/gameEngine';
import { journeyKey, loadJourney, type Journey } from '../engine/journey';
import { recordStep, resumeGate } from '../engine/journal';
import type { GameAction, GameState } from '../engine/types';

function read() {
  try {
    return loadJourney(localStorage.getItem(journeyKey));
  } catch {
    return null;
  }
}

export function useJourney() {
  const [run, assign] = useState(read);
  const active = useRef(run);
  const random = useRef<() => number>(Math.random);
  const [temporary, temporaryOnly] = useState(false);
  const [broken, setBroken] = useState(false);
  const save = (j: Journey) => {
    active.current = j;
    assign(j);
    setBroken(false);
    try {
      localStorage.setItem(journeyKey, JSON.stringify(j));
      temporaryOnly(false);
    } catch {
      temporaryOnly(true);
    }
  };
  const resume = (j: Journey) => {
    try {
      const session = resumeGate(j);
      random.current = session.rng;
      save(j);
      return session.step;
    } catch {
      setBroken(true);
    }
  };
  const play = (before: GameState, move: GameAction) => {
    if (before.scenario?.kind !== 'journey') return applyAction(before, move);
    const next = applyAction(before, move, random.current);
    if (
      active.current?.page === 'battle' &&
      (next.state.eventSeq !== before.eventSeq || JSON.stringify(next.state) !== JSON.stringify(before))
    )
      save(recordStep(active.current, move, next.state));
    return next;
  };
  return { run, save, resume, play, temporary, broken };
}
