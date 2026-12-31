import { computeAiAction } from './ai';
import { createGame, applyAction } from './gameEngine';
import { battleSeed, conclude, journeyRandom, makeStage, type Journey } from './journey';
import type { GameAction, GameState } from './types';

export function recordStep(j: Journey, action: GameAction, state: GameState): Journey {
  if (state.winner) {
    const human = state.players[0];
    return conclude(j, state.winner.winnerIds.includes(human.id), human.hp, state.round);
  }
  return {
    ...j,
    steps: j.steps + 1,
    inputs: action.playerId === state.players[0].id ? [...j.inputs, action] : j.inputs,
  };
}

export function resumeGate(j: Journey) {
  const rng = journeyRandom(battleSeed(j));
  const step = createGame({
    humanHeroId: j.hero,
    difficulty: j.difficulty,
    edition: 'expanded',
    scenario: makeStage(j),
    rng,
  });
  let input = 0;
  for (let i = 0; i < j.steps; i++) {
    const before = step.state;
    if (!before.prompt || before.winner) throw Error('本关已结束');
    const move = before.prompt.playerId === before.players[0].id ? j.inputs[input++] : computeAiAction(before);
    if (!move || move.playerId !== before.prompt.playerId) throw Error('缺少行军记录');
    const next = applyAction(before, move, rng);
    if (before.eventSeq === next.state.eventSeq && JSON.stringify(before) === JSON.stringify(next.state))
      throw Error('行军记录与牌局不匹配');
    step.state = next.state;
  }
  if (input !== j.inputs.length || step.state.winner) throw Error('行军记录长度不匹配');
  if (j.steps) step.events = [];
  return { step, rng };
}
