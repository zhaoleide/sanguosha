import { assetUrl } from '../assets';
import type { CardName } from '../engine/types';

const sheets = {
  impact: ['cut', 'flame', 'bolt', 'wind', 'shield', 'lotus', 'bagua', 'clash', 'shatter'],
  legend: ['dragon', 'blossom', 'phoenix', 'stars', 'fan', 'tiger', 'butterfly', 'wave', 'gourd'],
  arms: ['elephant', 'arrows', 'flag', 'horse', 'armor', 'bow', 'wine', 'qin', 'scroll'],
} as const;
type Sheet = keyof typeof sheets;
export type Motif = typeof sheets[Sheet][number];

const slots = new Map<Motif, { src: string; x: number; y: number }>();
for (const sheet of Object.keys(sheets) as Sheet[]) {
  sheets[sheet].forEach((name, i) => slots.set(name, {
    src: './assets/fx/' + sheet + '.webp', x: i % 3, y: Math.floor(i / 3),
  }));
}

export function motifStyle(name: Motif) {
  const { src, x, y } = slots.get(name)!;
  return { backgroundImage: 'url(' + assetUrl(src) + ')', backgroundPosition: 50 * x + '% ' + 50 * y + '%' };
}

const images = new Map<string, HTMLImageElement>();
export function preloadMotif(name: Motif) {
  const { src } = slots.get(name)!;
  if (!images.has(src)) {
    const image = new Image();
    image.decoding = 'async';
    image.src = assetUrl(src);
    images.set(src, image);
  }
  return images.get(src)!;
}

// Soften stray pigment at tile boundaries once, never in the frame loop.
const stamps = new Map<Motif, HTMLCanvasElement>();
function prepareStamp(name: Motif) {
  const image = preloadMotif(name);
  if (!image.complete || !image.naturalWidth) return;
  const slot = slots.get(name)!;
  const side = image.naturalWidth / 3;
  const pad = side * .025;
  const tile = document.createElement('canvas');
  tile.width = tile.height = Math.min(256, side);
  const ctx = tile.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(image, slot.x * side + pad, slot.y * side + pad, side - 2 * pad, side - 2 * pad,
    0, 0, tile.width, tile.height);
  const r = tile.width / 2;
  const mask = ctx.createRadialGradient(r, r, .69 * r, r, r, r);
  mask.addColorStop(0, '#000'); mask.addColorStop(1, '#0000');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, tile.width, tile.width);
  stamps.set(name, tile);
  return tile;
}

export function stamp(c: CanvasRenderingContext2D, name: Motif, size: number, x = 0, y = 0) {
  const tile = stamps.get(name) ?? prepareStamp(name);
  if (tile) c.drawImage(tile, x - size / 2, y - size / 2, size, size);
}

const skillArt: Record<string, [Motif, string]> = {
  jianxiong: ['flag', '#ffb041'], hujia: ['shield', '#ffd861'],
  tiandu: ['bagua', '#a4e1ff'], yiji: ['scroll', '#87dcff'],
  luoshen: ['wave', '#9ca6ff'], qingguo: ['butterfly', '#d6a5ff'],
  zhenlie: ['clash', '#f79696'], miji: ['scroll', '#d798ff'],
  jueqing: ['shatter', '#d388ff'], shangshi: ['butterfly', '#cdaaff'],
  longdan: ['dragon', '#54dbff'], chongzhen: ['cut', '#adf8ff'],
  guanxing: ['stars', '#ffce71'], kongcheng: ['fan', '#8bffff'],
  jizhi: ['scroll', '#52ffdc'], qicai: ['bagua', '#fff99a'],
  juxiang: ['elephant', '#ffd373'], lieren: ['bow', '#ff994e'],
  xueji: ['phoenix', '#ff6335'], huxiao: ['tiger', '#ff982b'],
  jieyin: ['lotus', '#ffd7b8'], xiaoji: ['bow', '#ffba54'],
  yingzi: ['phoenix', '#ff9644'], fanjian: ['fan', '#ffb867'],
  zhiheng: ['tiger', '#f9a550'], jiuyuan: ['flag', '#f9db72'],
  guose: ['butterfly', '#ff94c8'], liuli: ['wave', '#59ecfa'],
  tianxiang: ['blossom', '#ff8fbc'], hongyan: ['blossom', '#ffd5ec'],
  wushuang: ['clash', '#ff6541'], lijian: ['butterfly', '#ee89ff'], biyue: ['stars', '#dfabff'],
  qingnang: ['gourd', '#75ffb9'], jijiu: ['lotus', '#99ffca'],
  beige: ['qin', '#dbc0ff'], duanchang: ['shatter', '#de83fc'],
  guowu: ['horse', '#ff6956'], shenwei: ['armor', '#fbc578'],
  rende: ['blossom', '#fbb6ae'], juyi: ['flag', '#72edbe'],
  wusheng: ['dragon', '#40cca1'], chixin: ['cut', '#ffa777'],
  paoxiao: ['tiger', '#ffa655'], duanhe: ['shatter', '#fed080'],
  mashu: ['horse', '#a5e9ff'], tieji: ['clash', '#b4dbff'],
  hucheng: ['shield', '#81f8cb'], chenyi: ['armor', '#91ffe2'],
  guimou: ['stars', '#b6a1f4'], fankui: ['wind', '#cd85ff'],
  ganglie: ['clash', '#77b9ff'], wulie: ['tiger', '#72c9ff'],
  tuxi: ['horse', '#98c1ff'], zhiti: ['cut', '#d1edff'],
  quhu: ['tiger', '#b1daff'], jieming: ['scroll', '#84b6ff'],
  shouxi: ['phoenix', '#8aaff8'], huimin: ['lotus', '#92ebff'],
  jiang: ['tiger', '#ff8955'], hunzi: ['flame', '#ffba85'],
  qixi: ['cut', '#fbc58b'], jinfan: ['wave', '#4de8ff'],
  qianxun: ['fan', '#ff824a'], lianying: ['flame', '#ffc351'],
  anxu: ['qin', '#57d6ba'], shuyi: ['lotus', '#86ffeb'],
  zenyan: ['butterfly', '#fc7890'], jianmei: ['shatter', '#f393c6'],
  luanji: ['arrows', '#fbbb55'], xueyi: ['flag', '#f9d684'],
  jiuchi: ['wine', '#ec8a45'], benghuai: ['shatter', '#ff5547'],
  leiji: ['bolt', '#bdd1ff'], fulei: ['scroll', '#e7c543'],
  zhendu: ['wine', '#c686ff'], qiluan: ['phoenix', '#c181ee'],
  qingcheng: ['qin', '#ed849f'], miyin: ['blossom', '#f998ce'],
  fenhui: ['lotus', '#8ff4ff'], yueying: ['stars', '#fff3b0'],
  duopo: ['butterfly', '#ff457f'], jingshi: ['shatter', '#ff4460'],
  longxiang: ['dragon', '#89ddff'], yunteng: ['bolt', '#beefff'],
  nilin: ['shatter', '#42edcc'], gulong: ['dragon', '#56ffc1'],
  tianwei: ['armor', '#ffc664'], liubi: ['bolt', '#ffde74'],
  bengshan: ['flame', '#ff602f'], xueqi: ['clash', '#ff4531'],
  xingpan: ['bagua', '#94c6ff'], xingluo: ['stars', '#a9d9ff'],
  kuilei: ['scroll', '#c072ff'], yinxi: ['qin', '#d899ff'],
  lingxi: ['wave', '#58ddec'], luoshui: ['lotus', '#93ebff'],
  xuanchao: ['wave', '#eb5ba9'], nishui: ['flame', '#ff73c9'],
  chaoyang: ['blossom', '#ffc364'], niepan: ['phoenix', '#ff9946'],
  dieyu: ['butterfly', '#d78dff'], shimeng: ['stars', '#df9bff'],
  suyue: ['stars', '#b4f4ff'], tongming: ['shatter', '#ff4279'],
  qijin: ['dragon', '#87eeff'], suoming: ['cut', '#37ffbd'],
  tianzheng: ['clash', '#ffc04f'], yuhuo: ['flame', '#ff5a21'],
  gaitian: ['bagua', '#afcfff'], xuansi: ['qin', '#da86ff'],
  yichao: ['wave', '#80f5f5'], chenyuan: ['wave', '#f66fcb'],
  fengyu: ['phoenix', '#ffbf59'], youmeng: ['butterfly', '#cf88ff'],
};
export const skillArtOf = (id: string) => skillArt[id] ?? skillArt.yiji;

export const cardArt: Partial<Record<CardName, Motif>> = {
  wugu: 'scroll',
  jiedao: 'cut',
  huogong: 'flame',
  tiesuo: 'clash',
  shandian: 'bolt',
  serpent_spear: 'cut',
  stone_axe: 'shatter',
  sky_halberd: 'clash',
  vermilion_fan: 'fan',
  twin_swords: 'cut',
  ice_sword: 'shatter',
  rattan: 'armor',
  dayuan: 'horse',
  zhuahuang: 'horse',
  hualiu: 'horse',
  wooden_ox: 'scroll',
  jiu: 'wine', wuzhong: 'scroll', guohe: 'cut', shunshou: 'wind',
  nanman: 'elephant', wanjian: 'arrows', taoyuan: 'lotus', juedou: 'clash',
  lebusishu: 'qin', bingliang: 'scroll', zhuge_crossbow: 'arrows', kylin_bow: 'bow',
  guding_blade: 'cut', qinggang_sword: 'clash', green_dragon_blade: 'dragon',
  eight_trigrams: 'bagua', renwang_shield: 'shield', silver_lion: 'armor',
  chitu: 'horse', dilu: 'horse', jueying: 'horse', zixing: 'horse',
};
