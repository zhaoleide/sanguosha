import type { ReactNode } from 'react';
import { CARD_META } from '../engine/cards';
import type { ShowcaseItem } from '../engine/types';
import { PlayingCard } from './PlayingCard';

export function PlayedCards({ recent, humanId, children }: { recent: ShowcaseItem[]; humanId: string; children?: ReactNode }) {
  return <div className="played" aria-label="最近出牌">
    {children}
    {!recent.length && <span className="empty-table">云阙三国</span>}
    {recent.slice(-3).map(({ id, actorName, actorId, label, card, effectiveName, reveal }) => {
      const converted = card.name !== effectiveName;
      const target = label.split(' → ')[1];
      const play = actorName + ' · ' + label;
      return <div className="played-item" data-show-id={id} key={id}>
        <div className="cast">
          <PlayingCard card={card} effective={effectiveName} play={play} />
          {(converted || reveal || actorId !== humanId) && <div className="cast-reverse" aria-hidden="true">
            {converted && <PlayingCard staticFace card={card} effective={card.name} />}
          </div>}
        </div>
        {reveal && <b className="reveal-seal" aria-hidden="true">{label.includes('判定') ? '判' : '亮'}</b>}
        <span title={play}>
          {actorName}<em>{target ? <> <i>➜</i> {target}</> : label === CARD_META[effectiveName].title ? '' : ' · ' + label}</em>
        </span>
      </div>;
    })}
  </div>;
}
