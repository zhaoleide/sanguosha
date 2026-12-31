import { HEROES, HERO_LIST } from '../engine/heroes';
import type { HeroId } from '../engine/types';
import { focus } from './focus';

export interface Artwork {
  portrait: string;
  face: string;
}

export interface Skin extends Artwork {
  motion?: HeroId;
  id: string;
  name: string;
  focus: string;
}

export type Selection = Partial<Record<HeroId, string>>;

// Asset numbers are stable save IDs, independent of the displayed names.
const names: Record<HeroId, [string, string, string, string, string]> = {
  diaochan: ['紫陌留香', '金凤流光', '夜绽蔷薇', '翠羽迷蝶', '绯月倾城'],
  zhenji: ['洛水浮灯', '绛殿丹华', '沧海游龙', '藤月凝珠', '澜生明月'],
  daqiao: ['听雨芭蕉', '画舫晚照', '桃夭春行', '星河翎扇', '翠屏晚晴'],
  xiaoqiao: ['春庭金雀', '凌波莲步', '灯市流红', '紫藤蝶梦', '飞花弄蝶'],
  wangyi: ['夜雨双锋', '孤山照雪', '碧盏藏锋', '紫电惊鸿', '寒梅映刃'],
  zhangchunhua: ['玄金垂帘', '烛影藏心', '青蛇引', '雪夜密笺', '幽兰诡局'],
  huangyueying: ['金翎巧作', '璇玑图录', '火树银花', '摘星望远', '春风机巧'],
  zhurong: ['舞火焚天', '玄豹之主', '碧瀑飞刀', '落日金羽', '曜日飞轮'],
  guanyinping: ['赤龙破阵', '竹影听雨', '金甲凌城', '桃林醉春', '雷霆青龙'],
  sunshangxiang: ['金弓逐日', '夜泊凌江', '凤冠红妆', '梨花白隼', '紫骑穿林'],
  caiwenji: ['朔雪琵琶', '枫染琴弦', '大漠横笛', '星夜怀乡', '华灯弦歌'],
  lvlingqi: ['紫霆横戟', '绮殿举觞', '踏雪飞骑', '晨曦守城', '金戟燎原'],
  zhaoyun: ['苍龙出海', '赤霞白马', '银枪踏雪', '竹林对酌', '金龙破秋'],
  caocao: ['玄龙御座', '赤壁横剑', '霜原点兵', '对酒当歌', '虎符定策'],
  guojia: ['金秋弈局', '醉卧灯花', '风雷入扇', '杏林春晓', '星落奇谋'],
  lubu: ['玄甲雷鸣', '赤兔绝尘', '银戟寒霜', '虎座豪饮', '碧涛无双'],
  huatuo: ['灵泉采药', '竹庐捣药', '鹤伴云游', '灯下金针', '蝶引仙葫'],
  zhouyu: ['惊涛统帅', '竹间琴韵', '烈焰连江', '月下临风', '碧海扬旌'],
  sunquan: ['金殿伏虎', '横剑江东', '秋山纵猎', '孤灯筹策', '雷动虎威'],
  zhugeliang: ['七星祈天', '借取东风', '空城绝响', '草庐推演', '八阵流金'],
  shen_diaochan: ['摘星入梦', '镜海流珠', '桂殿飞霜', '莲步生辉', '九重揽月'],
  mo_diaochan: ['缚魂红线', '碎玉迷城', '牡丹狱火', '万鬼夜宴', '魔颜幻境'],
  shen_zhaoyun: ['雷龙破空', '玉阙当关', '极光驭雪', '万刃归一', '战云无尽'],
  mo_zhaoyun: ['逆鳞焚海', '骨渊归骑', '暗翼吞雷', '断锁狂歌', '荒魂夜啸'],
  shen_lubu: ['天门荡寇', '白虎御座', '金乌逐日', '霹雳神威', '千军拜日'],
  mo_lubu: ['血戟屠城', '玄铁囚神', '冥骑九幽', '劫火裂地', '魔山暴君'],
  shen_zhugeliang: ['银河踏行', '八阵执棋', '玄天借风', '七灯续明', '云海问道'],
  mo_zhugeliang: ['墨海百鸦', '傀阵幽火', '时隙死局', '煞风倒悬', '缚星魔策'],
  shen_zhenji: ['霜桥灵鹿', '沧海遗珠', '澜歌飞瀑', '凌波升月', '洛水龙吟'],
  mo_zhenji: ['溺影凝珠', '夜潮毒吻', '玄渊王座', '蚀月倾杯', '幽潭幻歌'],
  shen_xiaoqiao: ['赤羽朝阳', '花海天音', '金风玉露', '烈焰鼓舞', '凤仪万灯'],
  mo_xiaoqiao: ['梦魇之蝶', '笼中残梦', '胭脂鬼面', '紫焰千灯', '食梦幽香'],
  liubei: ['桃林誓盟', '雪访草庐', '白帝托孤', '双锋破阵', '蜀汉朝仪'],
  guanyu: ['夜读春秋', '单刀赴会', '水淹七军', '刮骨弈棋', '青龙啸月'],
  zhangfei: ['醉卧桃园', '燕山撼雪', '虎牢霸喝', '墨染巴山', '雷震长坂'],
  machao: ['西凉驭鹰', '锦衣踏雪', '落日征衣', '羌笛望月', '银狮入阵'],
  simayi: ['狼顾之相', '星火燎原', '玄甲督军', '高台执印', '八门伏局'],
  xiahoudun: ['烈酒金疮', '苍狼猎风', '朔风断骑', '铁壁重关', '独目狂澜'],
  zhangliao: ['逍遥夜袭', '雁阵秋声', '北地追风', '合肥鸣金', '苍隼惊江'],
  xunyu: ['兰台焚香', '松下鸣琴', '王佐筹粮', '故都落雪', '长夜秉烛'],
  sunce: ['江东猎虎', '策马临江', '霸王醉春', '烈日狂歌', '赤霄破浪'],
  ganning: ['锦帆踏浪', '夜闯百骑', '铃响江湖', '飞钩破雾', '狂鲛袭月'],
  luxun: ['书生执卷', '火烧连营', '江畔折柳', '白衣渡江', '焰羽定军'],
  yuanshao: ['四世三公', '诸侯会盟', '金甲飞骑', '官渡残阳', '万箭齐鸣'],
  dongzhuo: ['西凉暴主', '金殿鸩酒', '郿坞横财', '焚都夜行', '虎踞宫闱'],
  zhangjiao: ['黄天当立', '深林问药', '引雷破阵', '符火祝祷', '太平天书'],
  xingcai: ['寒光照铁', '翠涧试剑', '桃园小酌', '烈马红缨', '坚垒回锋'],
  caojie: ['奉玺长明', '玉雪遗芳', '丹诏烛影', '长袖裂帛', '孤凤凌霜'],
  bulianshi: ['芙蓉采露', '碧玉鸣弦', '醉倒春风', '孔雀回眸', '白鹤听香'],
  sunluban: ['流火窃影', '朱阁赐酒', '珠帘弈心', '风华逐鹿', '艳冠江东'],
  hetaihou: ['垂帘听政', '雪园惊鸿', '鸩羽留香', '夜舞倾宫', '金凤摇曳'],
  zoushi: ['金铃胡旋', '微雨拾花', '绛帐醉弦', '夜宴留香', '花影迷城'],
};

// Each original has a different composition. These anchors preserve the face
// both in a tall portrait window and in a shallow skill banner.
const portraitFocus: Record<HeroId, string> = {
  caocao: '40% 19%', guojia: '38% 25%', zhenji: '42% 18%', wangyi: '50% 29%', zhangchunhua: '58% 32%',
  zhaoyun: '58% 30%', zhugeliang: '38% 22%', huangyueying: '63% 34%', zhurong: '50% 23%', guanyinping: '62% 25%',
  sunshangxiang: '26% 24%', zhouyu: '56% 21%', sunquan: '52% 29%', daqiao: '46% 25%', xiaoqiao: '69% 21%',
  lubu: '42% 24%', diaochan: '46% 23%', huatuo: '56% 28%', caiwenji: '65% 18%', lvlingqi: '61% 16%',
  shen_diaochan: '43% 15%', mo_diaochan: '71% 27%', shen_zhaoyun: '56% 26%', mo_zhaoyun: '55% 13%',
  shen_lubu: '51% 15%', mo_lubu: '50% 42%', shen_zhugeliang: '42% 22%', mo_zhugeliang: '40% 29%',
  shen_zhenji: '56% 22%', mo_zhenji: '51% 12%', shen_xiaoqiao: '45% 16%', mo_xiaoqiao: '44% 16%',
  liubei: '54% 27%', guanyu: '56% 24%', zhangfei: '56% 25%', machao: '67% 27%',
  simayi: '65% 31%', xiahoudun: '59% 33%', zhangliao: '69% 34%', xunyu: '55% 29%',
  sunce: '65% 33%', ganning: '54% 31%', luxun: '63% 34%', yuanshao: '58% 27%',
  dongzhuo: '52% 27%', zhangjiao: '52% 30%', xingcai: '57% 40%', caojie: '56% 29%',
  bulianshi: '60% 31%', sunluban: '57% 27%', hetaihou: '56% 29%', zoushi: '57% 33%',
};

export function choicesFor(hero: HeroId, local?: Artwork): Skin[] {
  const { faction, portrait, epithet } = HEROES[hero];
  const myth = faction === 'shen' || faction === 'mo';
  const skins: Skin[] = [{
    id: 'original', name: myth ? epithet : '经典原画', portrait, motion: myth ? hero : undefined,
    face: './assets/faces/' + hero + '.webp', focus: portraitFocus[hero],
  }];
  names[hero].forEach((name, index) => {
    const id = String(index + 1);
    const path = './assets/skins/' + hero + '/' + id;
    skins.push({
      id, name, portrait: path + '.webp', face: path + '-face.webp', focus: focus[hero][index],
      motion: hero,
    });
  });
  if (local) skins.push({ ...local, id: 'custom', name: '自选立绘', focus: '50% 24%' });
  return skins;
}

export function resolveSkin(hero: HeroId, id?: string, local?: Artwork) {
  const skins = choicesFor(hero, local);
  return skins.find(s => s.id === id) ?? skins[0];
}

export function readSelection(raw: string | null): Selection {
  const result: Selection = {};
  try {
    const saved = JSON.parse(raw || '{}');
    for (const { id } of HERO_LIST) {
      const value = saved?.[id];
      if (value === 'custom' || choicesFor(id).some(s => s.id === value)) result[id] = value;
    }
  } catch { /* Ignore invalid browser data. */ }
  return result;
}
