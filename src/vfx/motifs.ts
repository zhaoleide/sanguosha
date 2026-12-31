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
    src: '/assets/fx/' + sheet + '.webp', x: i % 3, y: Math.floor(i / 3),
  }));
}

export function motifStyle(name: Motif) {
  const { src, x, y } = slots.get(name)!;
  return { backgroundImage: 'url(' + src + ')', backgroundPosition: 50 * x + '% ' + 50 * y + '%' };
}

const images = new Map<string, HTMLImageElement>();
export function preloadMotif(name: Motif) {
  const { src } = slots.get(name)!;
  if (!images.has(src)) {
    const image = new Image();
    image.decoding = 'async';
    image.src = src;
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
};
export const skillArtOf = (id: string) => skillArt[id] ?? skillArt.yiji;

export const cardArt: Partial<Record<CardName, Motif>> = {
  jiu: 'wine', wuzhong: 'scroll', guohe: 'cut', shunshou: 'wind',
  nanman: 'elephant', wanjian: 'arrows', taoyuan: 'lotus', juedou: 'clash',
  lebusishu: 'qin', bingliang: 'scroll', zhuge_crossbow: 'arrows', kylin_bow: 'bow',
  guding_blade: 'cut', qinggang_sword: 'clash', green_dragon_blade: 'dragon',
  eight_trigrams: 'bagua', renwang_shield: 'shield', silver_lion: 'armor',
  chitu: 'horse', dilu: 'horse', jueying: 'horse', zixing: 'horse',
};
