import { assetUrl } from '../assets';
import { type CSSProperties, useLayoutEffect, useState } from 'react';
import { HEROES } from '../engine/heroes';
import type { GameEvent } from '../engine/types';
import { motifStyle, skillArtOf } from '../vfx/motifs';
import { isMyth } from '../engine/mythPractice';
import { MythCrest } from './MythCrest';
import { Portrait } from './Portrait';
import { useSkins } from '../skins/SkinProvider';

type Skill = Extract<GameEvent, { type: 'SKILL_CUTIN' }>;

export function SkillCutinOverlay({ incoming, played }: { incoming?: Skill; played: boolean }) {
  // Render synchronously so the flight ends in the paired slot. A quick
  // follow-up card can join the existing scene without restarting its clock.
  const [active, show] = useState<Skill>();
  const [ended, finish] = useState<string>();
  useLayoutEffect(() => { if (incoming) show(incoming); }, [incoming]);
  const { current } = useSkins();
  const skill = incoming ?? active;
  if (!skill || ended === skill.id) return null;
  const paired = played;
  const hero = HEROES[skill.heroId];
  const skin = current(hero.id);
  const [motif, accent] = skillArtOf(skill.skillId);
  const myth = isMyth(hero.id) ? hero.id : undefined;
  return <div key={skill.id} className="cut-in" data-myth={myth && hero.faction} data-skill={skill.skillId} data-paired={paired}
    onAnimationEnd={e => { if (e.target === e.currentTarget) finish(skill.id); }}
    style={{ '--accent': accent } as CSSProperties} aria-hidden="true">
    <div className="brush" />
    <div className="flash-art" style={{ backgroundImage: 'url(' + assetUrl(skin.face) + ')' }}>
      <Portrait placement="cutin" skin={skin} alt="" />
    </div>
    {myth ? <MythCrest hero={myth} /> : <div className="emblem" style={motifStyle(motif)} />}
    <div className="lettering">
      <span>{hero.name}</span>
      {Array.from(skill.skillName, (ch, i) => <b key={i}>{ch}</b>)}
    </div>
    <div className="ink-flare" />
    {myth && <p className="myth-verse">{skill.quote}</p>}
  </div>;
}
