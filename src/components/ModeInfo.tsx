import { BookOpen, Castle, ChevronRight, Crown, Flag } from 'lucide-react';
import { bossBook, intentText, type BossId, type Raid } from '../engine/bosses';
import { HEROES } from '../engine/heroes';
import { levels } from '../engine/counsel';
import { modeName, raidFor, sideName } from '../engine/scenario';
import { traits } from '../engine/journey';
import type { GameState } from '../engine/types';
import { Dialog, usePanel } from './Shared';
import { Loot } from './JourneyPanel';
import { modes, type Formation } from './ModeControls';

function Challenge({ boss, raid, state }: { boss: BossId; raid?: Raid; state?: GameState }) {
  const power = bossBook[boss];
  const live = raid && state;
  const broken = raid && raid.broken >= raid.needed;
  const names =
    raid &&
    state &&
    raid.targets
      .map((id) => state.players.find((p) => p.id === id))
      .map((p) => (p ? HEROES[p.heroId].name + (p.alive ? '' : '（阵亡）') : ''))
      .join('、');
  return (
    <>
      <h3>
        {HEROES[boss].name} · {power.name}
      </h3>
      <p>{intentText(boss, raid?.targets.length ?? 3)}</p>
      {live && (
        <div className="raid-meter" data-done={broken}>
          <strong>
            {raid.stage === 2 ? '狂澜' : '初阵'} · 第 {raid.due} 轮首领行动时施放
          </strong>
          <span>目标　{names || '暂无目标'}</span>
          <progress max={raid.needed} value={raid.broken} />
          <b>{broken ? '已打断' : '已破势 ' + raid.broken + ' / ' + raid.needed}</b>
        </div>
      )}
      <h3>打断蓄势</h3>
      <p>
        首领准备阶段结算预告的招式。施放前对首领累计造成 2
        点体力削减即可打断。已阵亡的目标不会被替换。首领被翻面跳过回合时，本次蓄势消散。
      </p>
      {(boss === 'mo_diaochan' || boss === 'mo_xiaoqiao') && (
        <p>本招施放成功后，下一次蓄势需要两轮。{boss === 'mo_xiaoqiao' && '睡梦中或刚醒的目标免疫蝶魇。'}</p>
      )}
      <h3>半血狂澜</h3>
      <p>
        首领摸牌阶段额外摸一张。首次降至一半体力或以下且存活，获得一层盾并摸两张。此后的回合可多出一张杀，下次蓄势起需要
        3 点才能打断。
      </p>
    </>
  );
}

export function ModeInfo({
  state,
  formation: f,
  close,
}: {
  state?: GameState;
  formation: Formation;
  close: () => void;
}) {
  const mode = state?.scenario?.kind ?? f.mode;
  const raid = state && raidFor(state);
  const stage = state?.scenario?.kind === 'journey' ? state.scenario : undefined;
  return (
    <Dialog
      title={state ? modeName(state.scenario, state.players.length) : modes[mode].title}
      close={close}
      className="mode-guide"
    >
      {state && (
        <div className="role-summary">
          <b>
            {HEROES[state.players[0].heroId].name} · {sideName(state, state.players[0])}
          </b>
          <span>
            {levels[state.difficulty].name} · {state.edition === 'classic' ? '经典' : '扩展'}
          </span>
        </div>
      )}
      {mode === 'landlord' && (
        <>
          <h3>一主战两家</h3>
          <p>
            地主先手，初始体力上限和体力各加一，多拿两张底牌。地主击败两名农民即胜。农民合力击败地主，阵亡的同伴也能获胜。
          </p>
          <h3>跋扈</h3>
          <p>地主摸牌阶段多摸一张，每回合可多出一张杀。</p>
          <h3>飞扬</h3>
          <p>地主在准备阶段可以弃两张手牌，移除判定区内的一张牌。</p>
          <h3>同袍遗志</h3>
          <p>一名农民阵亡时，另一名农民可以选择摸两张牌或回复 1 点体力。满体力时自动摸牌。</p>
        </>
      )}
      {mode === 'siege' && (
        <>
          <p>
            三名普通武将合力对抗一名神魔。选普通将加入讨伐军，选神魔可亲自镇守。首领先手，与每位讨伐者的基础距离均为
            1。全歼敌方即胜。
          </p>
          <Challenge boss={raid?.boss ?? f.boss} raid={raid} state={state} />
          <h3>决战</h3>
          <p>第 8 轮起双方的杀伤害 +1，此后每四轮再增加 1 点。</p>
        </>
      )}
      {mode === 'journey' && (
        <>
          {stage && (
            <>
              <p>{stage.route.story}</p>
              <h3>{traits[stage.route.trait].name}</h3>
              <p>{traits[stage.route.trait].effect}</p>
              {stage.loot.length > 0 && (
                <>
                  <h3>随行战利品</h3>
                  <Loot items={stage.loot} />
                  <p>点选战利品查看效果。{stage.revived ? '本关已使用还魂。' : ''}</p>
                </>
              )}
              {raid && <Challenge raid={raid} state={state} boss={raid.boss} />}
            </>
          )}
          <h3>一骑过六关</h3>
          <p>
            自选一将，体力上限和初始体力各加一。每关从两条路线中择一，击败全部守军即过关。使用扩展牌组，以少战多时摸牌阶段多摸一张。
          </p>
          <h3>战利品与休整</h3>
          <p>
            前五关胜利后从三件奖励中选一，休整回复 2
            点体力。剩余体力和强化带到下一关，每战重新发牌，已选装备自动穿戴。
          </p>
          <h3>重整与续战</h3>
          <p>
            每次远征有一次满体力重试本关的机会。进度保存在当前浏览器，远征开始后沿用当时的难度。重新远征将替换进度。
          </p>
        </>
      )}
      <footer>
        <button className="gold" onClick={close}>
          {state ? '继续对局' : '知道了'}
        </button>
      </footer>
    </Dialog>
  );
}

export function Mission({ state }: { state: GameState }) {
  const open = usePanel();
  const scenario = state.scenario;
  if (!scenario) return null;
  const raid = raidFor(state);
  const broken = raid && raid.broken >= raid.needed;
  const name = sideName(state, state.players[0]);
  const targets = raid?.targets
    .map((id) => state.players.find((p) => p.id === id))
    .filter((p) => p?.alive)
    .map((p) => (p?.isHuman ? '你' : p ? HEROES[p.heroId].name : ''))
    .join('、');
  return (
    <button
      className="mission"
      data-mode={scenario.kind}
      data-broken={broken}
      data-stage={raid?.stage}
      aria-label="本局玩法"
      onClick={() => open({ kind: 'modeInfo' })}
    >
      {raid ? (
        <>
          <Crown />
          <strong>{bossBook[raid.boss].name}</strong>
          <span className="due">{broken ? '已打断' : '第' + raid.due + '轮'}</span>
          <b>
            <span>破势 </span>
            {raid.broken}/{raid.needed}
          </b>
          <small>
            {broken
              ? '蓄势已散'
              : (raid.stage === 2 ? '狂澜 · ' : '') + (targets ? '锁定 ' + targets : '暂无目标')}
          </small>
        </>
      ) : scenario.kind === 'landlord' ? (
        <>
          <Castle />
          <strong>{name}</strong>
          <small>{name === '地主' ? '跋扈 · 飞扬' : '合力击败地主'}</small>
        </>
      ) : scenario.kind === 'journey' ? (
        <>
          <Flag />
          <strong>第{scenario.index}关</strong>
          <span>{traits[scenario.route.trait].name}</span>
          <small>
            {scenario.route.name} · 战利品 {scenario.loot.length}
          </small>
        </>
      ) : (
        <BookOpen />
      )}
      <ChevronRight />
    </button>
  );
}
