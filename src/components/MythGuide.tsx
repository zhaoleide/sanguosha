import { BookOpen, Swords } from 'lucide-react';
import { HEROES } from '../engine/heroes';
import { isMyth, lessons, type MythId } from '../engine/mythPractice';
import { phases, skyNames, skyOwner, spearCount } from '../engine/mythState';
import type { GameState, HeroDef, PlayerState as Player } from '../engine/types';
import { useSkins } from '../skins/SkinProvider';
import { Dialog, usePanel } from './Shared';

// Short, always-visible rules for the roster. The full timing and costs
// stay in one place, in the hero definitions used by the engine and picker.
const summaries: Record<MythId, string> = {
  shen_diaochan: '月镜记下持镜人的体力。等到满月，连致命的一刀都能倒转。',
  mo_diaochan: '以血为镜，让两人选择献牌或相残。契成之后，一人受伤，两人流血。',
  shen_zhaoyun: '黑牌化雷，红牌化闪。龙枪能连破七席，闪过来刀还会回身一击。',
  mo_zhaoyun: '越是残血，出枪越重。濒死化作骨龙，限时索命，逾期便受反噬。',
  shen_lubu: '战意铸出六臂。积满六点，三轮破甲落雷，可横扫三军，也可尽斩一人。',
  mo_lubu: '崩山点燃两翼。狱火逐席蔓延，甚至能烧回自己的王座。杀敌即可饮血续战。',
  shen_zhugeliang: '以七星改天。双红借东风，双黑降雷劫，红黑相济则大雾笼罩全场。',
  mo_zhugeliang: '牵动一根丝，命人出杀。刀锋指向你时，傀儡还要替你挨这一刀。',
  shen_zhenji: '洗去连环与灾厄，为洛川蓄潮。潮水倒流，强者的体力涌向弱者。',
  mo_zhenji: '玄潮拖人沉渊。来不及挣脱，就得沉掉手牌，或让她吞走体力上限。',
  shen_xiaoqiao: '赠凤羽，引火凤再次追击。首次濒死浴火重生，带着凤羽重返战场。',
  mo_xiaoqiao: '拼点夺牌，翻面入梦。梦蝶会偷走对手本该出牌的那段时辰。',
};

export function MythIntro({ id }: { id: MythId }) {
  const open = usePanel();
  const hero = HEROES[id];
  return <div className="myth-intro" data-form={hero.faction}>
    <div>
      <button className="myth-names" onClick={() => open({ kind: 'hero', heroId: id })} aria-label={hero.name + '技能详情'}>
        {hero.skills.map(s => <strong key={s.id}>{s.name}</strong>)}<BookOpen size={15} />
      </button>
      <button className="trial-start" onClick={() => open({ kind: 'trial', heroId: id })}>
        <Swords size={16} />试招
      </button>
    </div>
    <p>{summaries[id]}</p>
  </div>;
}

export function TrialGuide({ id, close, start, active, cleared }: {
  id: MythId; close: () => void; start: () => void; active: boolean; cleared: boolean;
}) {
  const hero = HEROES[id];
  const lesson = lessons[id];
  const { current } = useSkins();
  return <Dialog title={hero.name + ' · ' + lesson.title} art={current(id)} close={close} className="trial">
    <div className="trial-guide" data-form={hero.faction}>
      <p className="trial-flavor">「{hero.skills.find(s => s.id === lesson.goal)?.quote}」</p>
      <h3>{cleared ? '试招达成 · 可继续对局或重试' : '试招指引'}</h3>
      <ol>{lesson.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p><b>对手如何应对</b>{lesson.counter}</p>
      <small>预设{ id === 'shen_zhaoyun' ? '八' : '五' }人局 · 你是主公。可自由出牌或继续打到终局。点顶部「{cleared ? '试招达成' : '试招指引'}」可重试。</small>
    </div>
    <footer>
      <button className="secondary" onClick={close}>{active ? '继续对局' : '返回点将台'}</button>
      <button className="gold" onClick={start}><Swords size={18} />{active ? '重新试招' : '进入试招'}</button>
    </footer>
  </Dialog>;
}

export const weatherRules = {
  wind: '普杀变火杀，直接火伤加1。铁索传导不会再加第二次。',
  storm: '每个结束阶段，若本回合没有造成伤害，当前角色受1点雷电伤害。',
  mist: '每人免除一次非雷伤害。雷电与体力流失可穿透大雾。',
};

export function omens(state: GameState, p: Player) {
  const m = p.myth;
  const marks: { name: string; detail: string; form: 'shen' | 'mo' }[] = [];
  if (!p.alive) return marks;
  const mark = (name: string, detail: string, form: 'shen' | 'mo' = 'mo') => marks.push({ name, detail, form });
  const seat = (id: string) => state.players.find(t => t.id === id)!;
  const title = (id: string) => HEROES[seat(id).heroId].name;
  if (m.emberOwner) mark('狱火', '准备时弃一张红手牌，否则受1点火焰伤害' +
    (p.id === m.emberOwner ? '。火已回到源头。' : '，火传下一席。'));
  if (m.abyssOwner) mark('沉渊', '准备前解链即可脱身。否则沉两张手牌，或永久失去1点上限。只剩1点上限时改为流失1点体力。');
  if (m.puppetOwner) mark('牵丝', '魔诸葛亮下回合前，他将受伤时你须弃一张红手牌割线，否则替他承受。仅一次。');
  if (m.bloodOwner) {
    const other = state.players.find(t => p !== t && t.myth.bloodOwner === m.bloodOwner);
    if (other) mark('同命', '与' + title(other.id) + '结契。一人受伤，另一人流失1点体力。触发一次或到魔貂蝉下回合解除。');
  }
  if (m.sleepOwner) mark('入梦', '因蝶狱跳过回合时，魔小乔将夺走你的出牌阶段。提前翻回正面可唤醒。');
  if (m.rested) mark('梦醒', '下一正常回合开始前免疫蝶狱。');
  if (m.preyId) mark('索命', '猎物是' + title(m.preyId) + '。' +
    (p.turnUses.huntDue ? '本' : '下') + '回合结束前若未以杀伤到猎物且其仍在场，你流失2点体力。');
  if (state.players.some(t => t.alive && t.myth.preyId === p.id)) mark('猎物', '你已被骨龙锁定。留好闪，索命无距离限制。');
  if (m.moonOwner) {
    const owner = seat(m.moonOwner);
    if (!owner.limitedUsed) mark('月镜', '镜中体力为' + m.moonHp + '点。' +
      (owner.myth.moon === 2 ? '满月将抹去一次致命伤害。' : '满月后才能回溯。'), 'shen');
  }
  if (m.wingOwner) mark('凤羽', '出牌阶段下次出杀后，火凤会额外向首个目标追击一次火杀。', 'shen');
  if (m.mist) mark('雾', '可免除一次非雷伤害。', 'shen');
  if (m.halberdSpent) mark('沉戟', '天征结束，至你下回合开始无法积蓄战意。', 'shen');
  if (p.skillsLost) return marks;
  if (p.heroId === 'shen_diaochan' && !p.limitedUsed)
    mark(phases[m.moon ?? 0], '分辉与月盾破碎各推进一格。满月可溯月，不能再自照。', 'shen');
  if (p.heroId === 'shen_zhenji') mark('潮' + (m.tide ?? 0), '清洗灾厄或以洛水抵挡属性伤害可蓄潮，最多3点。', 'shen');
  if (m.devoured) mark('魂' + m.devoured, '已吞噬' + m.devoured + '点体力上限，最多吞噬2点。');
  if (p.heroId === 'shen_zhaoyun' && spearCount(p)) mark('进' + spearCount(p), '本回合已攻入' + spearCount(p) + '席。七进只能选尚未突入者。', 'shen');
  if (m.sky) mark(skyNames[m.sky], weatherRules[m.sky] + '神诸葛亮下回合开始时结束。', 'shen');
  return marks;
}

export function MythDetails({ hero, seat, state }: { hero: HeroDef; seat?: Player; state?: GameState }) {
  const marks = seat && state ? omens(state, seat) : [];
  const sky = state && skyOwner(state)?.myth.sky;
  const lesson = isMyth(hero.id) && lessons[hero.id];
  if (!marks.length && !sky && !lesson) return null;
  return <div className="myth-details">
    {marks.map(m => <p key={m.name} data-form={m.form}><b>{m.name}</b>{m.detail}</p>)}
    {sky && !seat?.myth.sky && <p data-form="shen"><b>天象 · {skyNames[sky]}</b>{weatherRules[sky]}</p>}
    {lesson && <p><b>应对</b>{lesson.counter}</p>}
  </div>;
}
