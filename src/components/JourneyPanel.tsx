import { useState } from 'react';
import { Check, ChevronRight, Flag, Heart, RotateCcw, ShieldAlert, ScrollText, Trophy } from 'lucide-react';
import { assetUrl } from '../assets';
import { HEROES } from '../engine/heroes';
import { bossBook, isBoss, intentText } from '../engine/bosses';
import { levels } from '../engine/counsel';
import {
  boons,
  claim,
  currentRoute,
  depart,
  gateCount,
  makeStage,
  rank,
  retry,
  routes,
  spoils,
  traits,
  vitality,
  type BoonId,
  type Branch,
  type Journey,
} from '../engine/journey';
import { seatLife } from '../engine/scenario';
import { motifStyle, type Motif } from '../vfx/motifs';
import { useSkins } from '../skins/SkinProvider';
import { Dialog, SkillList } from './Shared';

const marks: Record<BoonId, Motif> = {
  edge: 'cut',
  assault: 'clash',
  reach: 'horse',
  harvest: 'tiger',
  supply: 'flag',
  heart: 'gourd',
  ward: 'shield',
  rebirth: 'phoenix',
  insight: 'stars',
  training: 'scroll',
  scroll: 'fan',
  provision: 'elephant',
  crossbow: 'bow',
  sword: 'dragon',
  lion: 'armor',
  trigrams: 'bagua',
};

export function Loot({ items }: { items: BoonId[] }) {
  if (!items.length) return null;
  return (
    <div className="loot">
      {[...new Set(items)].map((id) => (
        <details key={id}>
          <summary>
            <i style={motifStyle(marks[id])} />
            {boons[id].name}
            {rank(items, id) > 1 ? ' ×' + rank(items, id) : ''}
          </summary>
          <p>{boons[id].detail}</p>
        </details>
      ))}
    </div>
  );
}

function Itinerary({ j }: { j: Journey }) {
  return (
    <ol className="itinerary" aria-label="行军路线">
      {Array.from({ length: gateCount }, (_, n) => {
        const done = n < j.loot.length || j.page === 'cleared' || (j.page === 'reward' && n === j.path.length - 1);
        const here = !done && n === j.loot.length;
        return (
          <li key={n} aria-current={here ? 'step' : undefined} data-done={done}>
            <span>{done ? <Check size={16} /> : n + 1}</span>
            <small>
              {n < j.path.length
                ? routes(j, n)[j.path[n]].name
                : n === gateCount - 1
                  ? '天关'
                  : here
                    ? '择路'
                    : '未至'}
            </small>
          </li>
        );
      })}
    </ol>
  );
}

function Roads({ j, move }: { j: Journey; move: (j: Journey) => void }) {
  const { current } = useSkins();
  const [details, view] = useState<Branch>();
  return (
    <>
      <h3 className="stop-title">
        <Flag size={18} /> 第 {j.path.length + 1} 关 · 选择行军路线
      </h3>
      <div className="forks">
        {routes(j).map((route, i) => {
          const branch = i as Branch;
          const next = depart(j, branch),
            stage = makeStage(next);
          const { enemies, story, trait } = route;
          const focus = enemies[0];
          const power = stage.raid && isBoss(focus) ? bossBook[focus] : undefined;
          return (
            <article className="fork" key={route.name} data-school={route.school}>
              <div className="fork-art">
                {enemies.map((id) => (
                  <img src={assetUrl(current(id).face)} key={id} alt="" />
                ))}
                <div>
                  <b>{route.name}</b>
                  <small>
                    {power ? '首领 · ' + power.name : traits[trait].name + ' · ' + route.school + '类奖励'}
                  </small>
                </div>
              </div>
              <div className="fork-body">
                <strong>{enemies.map((id) => HEROES[id].name).join('　·　')}</strong>
                <p>
                  {power && isBoss(focus)
                    ? intentText(focus, 1)
                    : trait === 'plain'
                      ? story
                      : traits[trait].effect}
                </p>
                <div>
                  <button
                    className="scout"
                    aria-expanded={details === i}
                    onClick={() => view(details === i ? undefined : branch)}
                  >
                    <ScrollText size={15} />
                    {details === i ? '收起' : '侦察'}
                  </button>
                  <button
                    className="gold"
                    data-route={i}
                    aria-label={'进军' + route.name}
                    onClick={() => move(next)}
                  >
                    进军
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {details !== undefined && (
        <div className="scouting">
          {(() => {
            const stage = makeStage(depart(j, details));
            return (
              <>
                <p>{stage.route.story}</p>
                {stage.route.enemies.map((id, k) => (
                  <section key={id}>
                    <h3>
                      {HEROES[id].name} · {seatLife(stage, k + 1, id, 'rebel')} 体力
                    </h3>
                    <SkillList hero={HEROES[id]} />
                  </section>
                ))}
              </>
            );
          })()}
        </div>
      )}
    </>
  );
}

function Rewards({ j, move }: { j: Journey; move: (j: Journey) => void }) {
  const [selected, pick] = useState<BoonId>();
  const next = selected ? claim(j, selected) : null;
  return (
    <>
      <h3 className="stop-title">
        <Trophy size={18} />
        {currentRoute(j).name}告捷 · 择一带走
      </h3>
      <div className="draft">
        {spoils(j).map((id) => {
          const boon = boons[id];
          const held = rank(j.loot, id);
          return (
            <button
              key={id}
              data-reward={id}
              data-school={boon.school}
              aria-pressed={id === selected}
              onClick={() => pick(id)}
            >
              <i style={motifStyle(marks[id])} />
              <small>
                {boon.school} · {held ? '强化至 ' + (held + 1) + ' 级' : boon.cap > 1 ? '可升级' : '本次远征'}
              </small>
              <strong>{boon.name}</strong>
              <span>{boon.detail}</span>
              {selected === id && <Check size={18} />}
            </button>
          );
        })}
      </div>
      <footer className="claim">
        <span>
          战后休整 {next ? '· 体力 ' + j.hp + ' → ' + next.hp + '/' + vitality(next) : '可回复 2 点体力'}
        </span>
        <button className="gold" disabled={!next} onClick={() => next && move(next)}>
          收下战利品
        </button>
      </footer>
    </>
  );
}

export function JourneyPanel({
  run: j,
  move,
  close,
  restart,
  broken,
  temporary,
}: {
  run: Journey;
  move: (next: Journey) => void;
  close: () => void;
  restart: () => void;
  broken: boolean;
  temporary: boolean;
}) {
  const { current } = useSkins();
  const won = j.page === 'cleared',
    lost = j.page === 'lost';
  const name = HEROES[j.hero].name;
  return (
    <Dialog title={won ? '六关告捷' : lost ? '暂别沙场' : '云阙远征'} close={close} className="journey-map">
      <div className="journey-captain">
        <img alt="" src={assetUrl(current(j.hero).face)} />
        <div>
          <strong>{name}</strong>
          <small>
            {levels[j.difficulty].name} · {j.rounds} 轮 · {j.retrySpent ? '已重整' : '可重整一次'}
          </small>
        </div>
        {!lost && (
          <span>
            <Heart size={15} fill="currentColor" />
            {j.hp} / {vitality(j)}
          </span>
        )}
      </div>
      <Itinerary j={j} />
      {j.page === 'road' && <Roads key={j.path.length} j={j} move={move} />}
      {j.page === 'reward' && <Rewards j={j} move={move} />}
      {(won || lost) && (
        <div className="end-story">
          {won ? <Trophy /> : <ShieldAlert />}
          <h3>{won ? name + '已越六关，问鼎云阙' : '兵败' + currentRoute(j).name}</h3>
          <p>
            {won
              ? '此行共历 ' + j.rounds + ' 轮，将士凯旋。'
              : j.retrySpent
                ? '重整机会已用尽，本次远征结束。'
                : '可重整一次。回复全部体力，保留战利品，重新挑战本关。'}
          </p>
          <footer>
            <button className="secondary" onClick={close}>
              返回点将台
            </button>
            {lost && !j.retrySpent ? (
              <button className="gold" onClick={() => move(retry(j))}>
                <RotateCcw size={16} />
                重整再战
              </button>
            ) : (
              <button className="gold" onClick={restart}>
                再启远征
              </button>
            )}
          </footer>
        </div>
      )}
      {j.page === 'battle' && (
        <div className="end-story">
          <h3>{currentRoute(j).name}</h3>
          <p>
            {broken
              ? '上次操作记录无法恢复。可以保留已过关卡和战利品，从本关开头重新开始。'
              : '你有一场尚未结束的战斗。'}
          </p>
          <button className="gold" onClick={() => move(broken ? { ...j, steps: 0, inputs: [] } : j)}>
            {broken ? '重开本关' : '继续战斗'}
          </button>
        </div>
      )}
      <Loot items={j.loot} />
      <p className="journey-save">
        {temporary
          ? '此浏览器无法写入存档，进度只保留到本次页面关闭。'
          : '进度自动保存在当前浏览器。可随时回到点将台。'}
      </p>
    </Dialog>
  );
}
