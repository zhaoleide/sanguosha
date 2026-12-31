import { HEROES } from '../engine/heroes';
import type { GameEvent, GameState, HeroId } from '../engine/types';
import { selectCutin } from '../vfx/cutins';
import { voiceBook, duets } from './voiceBook';

export interface Speech {
  hero: HeroId;
  text: string;
  priority: number;
  cue: 'entry' | 'skill' | 'hurt' | 'dying' | 'death' | 'kill' | 'result' | 'preview';
}
export const createCast = () => ({ counts: new Map<string, number>(), finished: false });
type Cast = ReturnType<typeof createCast>;

// The director can vary a line but never advances game RNG, consumes a card
// or changes the event batch that was produced by the rules engine.
export function voicePlan(cast: Cast, state: GameState, events: GameEvent[], entry = false) {
  const lines: Speech[] = [];
  const { players, winner } = state;
  const human = players[0];
  const speaker = (id: string) => players.find((p) => p.id === id)!;
  const say = (hero: HeroId, text: string, cue: Speech['cue'], priority: number) =>
    lines.push({ hero, text, cue, priority });
  const done = () => ({ lines, events });
  if (cast.finished) return done();
  const deaths = events.filter((e) => e.type === 'DEATH');
  const fallen = deaths.find((e) => e.playerId === human.id) ?? deaths[0];
  if (fallen) {
    const victim = speaker(fallen.playerId);
    say(victim.heroId, voiceBook[victim.heroId].death, 'death', 6);
  }
  if (winner) {
    cast.finished = true;
    const won = winner.winnerIds.includes(human.id);
    if (!fallen || fallen.playerId !== human.id || won)
      say(human.heroId, won ? voiceBook[human.heroId].win : voiceBook[human.heroId].defeat, 'result', 7);
    return done();
  }
  if (fallen) {
    if (fallen.killerId && fallen.killerId !== fallen.playerId) {
      const killer = speaker(fallen.killerId);
      if (killer.alive) say(killer.heroId, voiceBook[killer.heroId].kill, 'kill', 4);
    }
    return done();
  }
  if (entry) {
    const encounter = duets.find(
      ([a, b]) =>
        (a === human.heroId || b === human.heroId) &&
        players.some((p) => p.heroId === a) &&
        players.some((p) => p.heroId === b)
    );
    if (encounter && !state.practice) {
      const [a, b, line, reply] = encounter;
      say(a, line, 'entry', 2);
      say(b, reply, 'entry', 2);
    } else say(human.heroId, voiceBook[human.heroId].entry, 'entry', 2);
    return done();
  }
  const damage = events.filter((e) => e.type === 'DAMAGE');
  const wound =
    damage.find((e) => speaker(e.targetId).hp <= 0) ?? damage.find((e) => e.targetId === human.id) ?? damage[0];
  const skill =
    selectCutin(events, human.id, state.prompt?.playerId) ?? events.find((e) => e.type === 'SKILL_CUTIN');
  if (wound && speaker(wound.targetId).hp <= 0) {
    const hero = speaker(wound.targetId).heroId;
    say(hero, voiceBook[hero].dying, 'dying', 5);
  } else if (skill) {
    const { heroId, skillId, quote } = skill;
    const key = heroId + '-' + skillId;
    const count = cast.counts.get(key) ?? 0;
    const standard = HEROES[heroId].skills.find((s) => s.id === skillId)?.quote;
    const alternate = voiceBook[heroId].alt[skillId];
    const text = quote === standard && count % 2 && alternate ? alternate : quote;
    cast.counts.set(key, count + 1);
    if (text !== quote) events = events.map((e) => (e === skill ? { ...skill, quote: text } : e));
    say(heroId, text, 'skill', skill.major ? 4 : 2);
  } else if (wound) {
    const hero = speaker(wound.targetId).heroId;
    say(hero, voiceBook[hero].hurt, 'hurt', 1);
  }
  return done();
}
