import { HERO_LIST } from '../../src/engine/heroes';
import { choicesFor } from '../../src/skins/catalog';
import { loadImage } from '../../src/skins/motion/renderer';
import { prepareScene } from '../../src/skins/motion/scene';
import { gestureTime } from '../../src/skins/motion/timing';
import { performances } from '../../src/skins/puppet/library';

import { embeddedAsset as getAsset } from '../../src/assets';

const read = (path) => loadImage(getAsset(path));
function tags(plan) {
  const labels = [];
  for (const p of plan?.parts ?? []) {
    if (p.pivot?.parent === 'head') labels.push(plan.phrase === 'music' ? '吹笛 笛子' : '面具');
    if (p.pivot?.parent === 'hip') labels.push(plan.phrase === 'music' ? '书写 挥毫' : '焚香');
    if (p.rest) labels.push('拉弓 射箭');
    if (p.kind === 'cord') labels.push('牵丝');
    if (p.kind === 'pendant') labels.push('挂饰');
  }
  return labels.join(' ');
}
const $ = (s) => document.getElementById(s);
const icons = {
  play: '<path d="M6 4v16l14-8z" fill="currentColor"/>',
  pause: '<path d="M8 5v14 M16 5v14" stroke-width="3.6"/>',
  menu: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  x: '<path d="M5 5l14 14 M5 19L19 5"/>',
  lens: '<circle cx="10.6" cy="10.6" r="7.3"/><path d="m16 16 5 5"/>',
  full: '<path d="M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5"/>',
  still:
    '<rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="8" cy="9" r="1.4"/><path d="m3 17 5-4 4 3 6-6 4 4"/>',
  auto: '<path d="M4 10a8 8 0 0 1 14-4l2 2m0-5v5h-5 M20 14a8 8 0 0 1-14 4l-2-2m0 5v-5h5"/>',
  action: '<path d="m10 3 2.4 7.6L20 13l-7.6 2.4L10 23l-2.4-7.6L0 13l7.6-2.4ZM19 1v6 M16 4h6"/>',
  prev: '<path d="m15 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
};
function icon(key, name = key) {
  $(key).querySelector('svg')?.remove();
  $(key).insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[name] + '</svg>');
  if ($(key).title) $(key).setAttribute('aria-label', $(key).title);
}
for (const k of ['lens', 'full', 'still', 'action', 'auto', 'prev', 'next']) icon(k);
icon('closeMenu', 'x');
icon('toggle', 'menu');
const factions = { any: '全部', wei: '魏', shu: '蜀', wu: '吴', qun: '群', shen: '神', mo: '魔' };
const colors = { wei: '#3160a2', shu: '#973c33', wu: '#166f5c', qun: '#7c6045', shen: '#9d7329', mo: '#623980' };
const db = HERO_LIST.map((h) => ({
  ...h,
  skins: choicesFor(h.id)
    .filter((s) => s.motion)
    .map((s) => {
      const key = h.id + (s.id === 'original' ? 0 : s.id);
      const plan = performances.get(key);
      const labels = tags(plan);
      return { ...s, labels, move: plan?.title || '天镜司月' };
    }),
}));
const small = matchMedia('(max-width:1000px),(max-height:600px)');
const quiet = matchMedia('(prefers-reduced-motion:reduce)');
let faction = 'any',
  current = null,
  costume = null,
  locked = 0,
  mounted,
  canvas,
  seconds = 0,
  duration = 8,
  started = -Infinity,
  last = 0,
  play = !quiet.matches,
  auto = false,
  compare = false;
function results() {
  const q = $('find').value.trim().toLowerCase();
  return db
    .filter((h) => faction === 'any' || h.faction === faction)
    .map((hero) => ({
      hero,
      skins: hero.skins.filter((s) =>
        (hero.name + hero.id + hero.epithet + s.name + s.move + ' ' + s.labels).includes(q)
      ),
    }))
    .filter((row) => row.skins.length);
}
function buildAside() {
  const heroes = results(),
    area = $('list');
  $('count').textContent =
    heroes.length + ' 位武将 · ' + heroes.reduce((total, row) => total + row.skins.length, 0) + ' 套';
  area.replaceChildren();
  for (const { hero, skins } of heroes) {
    const el = document.createElement('button');
    el.dataset.id = hero.id;
    el.title = hero.name;
    el.innerHTML =
      '<div class="avatar"><img alt="" loading="lazy" src="' +
      getAsset('./assets/faces/' + hero.id + '.webp') +
      '"></div>' +
      hero.name;
    el.onclick = () => {
      openMenu(false);
      select(hero, skins[0]);
    };
    el.setAttribute('aria-current', String(current?.id === hero.id));
    area.append(el);
  }
  if (!heroes.length) area.innerHTML = '<p>没有符合条件的武将</p>';
}
for (const [key, label] of Object.entries(factions)) {
  const el = document.createElement('button');
  el.setAttribute('aria-pressed', String(key === faction));
  el.textContent = label;
  el.onclick = () => {
    faction = key;
    for (const b of $('houses').children) b.setAttribute('aria-pressed', String(b === el));
    buildAside();
    $('list').scrollTop = 0;
  };
  $('houses').append(el);
}
$('find').oninput = buildAside;
function openMenu(want) {
  const visible = want && small.matches;
  $('book').dataset.open = String(visible);
  $('toggle').setAttribute('aria-expanded', String(visible));
  document.querySelector('main').inert = visible;
  $('catalog').inert = small.matches && !visible;
  if (visible) $('closeMenu').focus();
}
small.onchange = () => openMenu(false);
$('shade').onclick = $('closeMenu').onclick = () => openMenu(false);
$('toggle').onclick = () => openMenu(true);
$('notice').onclick = () => $('policy').showModal();
function navigate(dir) {
  const all = results().flatMap(({ hero, skins }) => skins.map((s) => [hero, s]));
  if (!all.length) {
    auto = false;
    state();
    return;
  }
  const index = all.findIndex(([h, s]) => h === current && s === costume);
  const item = all[index === -1 ? 0 : (index + dir + all.length) % all.length];
  select(...item);
}
function film() {
  const fragment = document.createDocumentFragment();
  for (const skin of current.skins) {
    const el = document.createElement('button');
    el.className = 'option';
    el.title = skin.name + ' · ' + skin.move;
    el.setAttribute('aria-current', String(skin === costume));
    el.innerHTML =
      '<div class="preview" data-myth="' +
      (skin.id === 'original') +
      '"><img src="' +
      getAsset(skin.face) +
      '" alt=""></div>' +
      skin.name;
    el.onclick = () => {
      if (skin !== costume) select(current, skin);
    };
    fragment.append(el);
  }
  $('film').replaceChildren(fragment);
  for (const el of $('list').children) {
    let selected = el.dataset.id === current.id;
    el.setAttribute('aria-current', String(selected));
    if (selected) el.scrollIntoView({ block: 'nearest' });
  }
}
function state() {
  $('play').title = play ? '暂停' : '播放';
  icon('play', play ? 'pause' : 'play');
  $('auto').setAttribute('aria-pressed', String(auto));
  $('action').disabled = !mounted || started !== -Infinity;
  $('move').textContent = costume?.move ?? '演绎';
  $('action').title = '演绎 · ' + $('move').textContent;
  $('action').setAttribute('aria-label', $('action').title);
  $('still').setAttribute('aria-pressed', String(compare));
  $('mat').dataset.compare = String(compare);
  $('status').textContent = compare ? '原画' : !mounted ? '正在加载…' : '';
  for (const id of ['play', 'seek', 'speed', 'still', 'auto']) $(id).disabled = !mounted;
}
function resize() {
  if (!costume) return;
  const r = costume.id === '5' ? 1.5 : costume.id === 'original' ? 2 / 3 : 0.75;
  const w = Math.max(1, Math.round(Math.min($('stage').clientWidth, $('stage').clientHeight * r)));
  const h = Math.round(w / r);
  $('mat').style.width = w + 'px';
  $('mat').style.height = h + 'px';
  if (!canvas) return;
  const target = Math.round(Math.min(w * Math.min(2, devicePixelRatio), r > 1 ? 1536 : 880));
  if (canvas.width !== target) {
    canvas.width = target;
    canvas.height = Math.round(target / r);
  }
  if (mounted) draw();
}
const observer = new ResizeObserver(resize);
observer.observe($('stage'));
function draw() {
  if (!mounted) return;
  const t = seconds % duration;
  const elapsed = seconds - started;
  mounted.draw(seconds, elapsed);
  if (started !== -Infinity && elapsed >= gestureTime) {
    started = -Infinity;
    state();
  }
  $('now').textContent = t.toFixed(1);
  $('seek').value = String(t);
  $('seek').style.setProperty('--percent', (100 * t) / duration + '%');
}
async function select(h, s) {
  const load = ++locked;
  current = h;
  costume = s;
  last = 0;
  seconds = 0;
  started = -Infinity;
  compare = false;
  mounted?.dispose();
  mounted = undefined;
  canvas?.remove();
  canvas = undefined;
  $('mat').dataset.ready = 'false';
  $('hero').textContent = h.name;
  $('clan').textContent = factions[h.faction];
  $('clan').style.setProperty('--house', colors[h.faction]);
  $('name').textContent = s.name;
  $('haze').src = getAsset(s.face);
  $('original').src = getAsset(s.portrait);
  $('original').alt = h.name + ' · ' + s.name;
  resize();
  film();
  state();
  try {
    const ready = await prepareScene(h.id, s.id, s.portrait, read);
    if (load !== locked) return;
    duration = ready.duration;
    $('duration').textContent = duration.toFixed(1) + ' 秒';
    $('seek').max = String(duration);
    canvas = document.createElement('canvas');
    $('mat').append(canvas);
    resize();
    canvas.addEventListener('webglcontextlost', () => {
      if (load === locked) fallback();
    });
    mounted = ready.mount(canvas);
    draw();
    $('mat').dataset.ready = 'true';
    state();
  } catch (e) {
    if (load === locked) {
      console.warn(e);
      fallback();
    }
  }
}
function fallback() {
  $('mat').dataset.ready = 'false';
  canvas?.remove();
  mounted?.dispose();
  mounted = undefined;
  auto = false;
  compare = false;
  state();
  $('status').textContent = '当前设备显示静态原画';
}
function run(now) {
  if (document.hidden || !mounted || !play || compare) last = 0;
  else if (!last) last = now;
  else if (now - last >= 1000 / 30 - 1) {
    const dt = Math.min(125, now - last);
    last = now;
    const next = seconds + (dt / 1000) * Number($('speed').value);
    if (auto && Math.floor(next / duration) > Math.floor(seconds / duration)) navigate(1);
    else {
      seconds = next;
      draw();
    }
  }
  requestAnimationFrame(run);
}
$('prev').onclick = () => navigate(-1);
$('next').onclick = () => navigate(1);
$('auto').onclick = () => {
  auto = !auto;
  if (auto) play = true;
  state();
};
$('play').onclick = () => {
  play = !play;
  if (!play) auto = false;
  state();
};
$('action').insertAdjacentHTML('afterbegin', '<span>演绎</span>');
$('action').onclick = () => {
  play = true;
  auto = false;
  started = seconds;
  last = 0;
  state();
  draw();
};
$('seek').oninput = () => {
  auto = false;
  play = false;
  started = -Infinity;
  seconds = Math.min(Number($('seek').value), duration - 0.00001);
  draw();
  state();
};
function showOriginal(v) {
  if (!mounted) return;
  compare = v;
  state();
}
$('still').onpointerdown = (e) => {
  $('still').setPointerCapture(e.pointerId);
  showOriginal(true);
};
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'])
  $('still').addEventListener(event, () => showOriginal(false));
$('still').onkeydown = (e) => {
  if ([' ', 'Enter'].includes(e.key)) {
    e.preventDefault();
    showOriginal(true);
  }
};
$('still').onkeyup = () => showOriginal(false);
$('still').oncontextmenu = (e) => e.preventDefault();
window.addEventListener('blur', () => showOriginal(false));
if (!document.fullscreenEnabled) $('full').hidden = true;
$('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
document.addEventListener('fullscreenchange', () => {
  $('full').title = document.fullscreenElement ? '退出全屏' : '全屏';
  icon('full');
});
document.addEventListener('keydown', (e) => {
  if ($('policy').open) return;
  if (e.key === 'Escape') openMenu(false);
  if (['SELECT', 'INPUT'].includes(e.target.tagName) || $('book').dataset.open === 'true') return;
  if (mounted && (e.code === 'Period' || e.code === 'Comma')) {
    e.preventDefault();
    const next = seconds + (e.code === 'Period' ? 1 : -1) / 30;
    if (next < started) started = -Infinity;
    seconds = next < 0 ? next + duration : next;
    play = auto = false;
    draw();
    state();
    return;
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    navigate(e.key === 'ArrowRight' ? 1 : -1);
  }
  if (e.key === ' ' && !e.target.closest('button')) {
    e.preventDefault();
    $('play').click();
  }
});
let swipe;
$('stage').addEventListener(
  'touchstart',
  (e) => {
    swipe = e.touches.length === 1 ? e.touches[0] : null;
  },
  { passive: true }
);
$('stage').addEventListener(
  'touchend',
  (e) => {
    if (!swipe) return;
    const dx = e.changedTouches[0].clientX - swipe.clientX,
      dy = e.changedTouches[0].clientY - swipe.clientY;
    if (Math.abs(dx) > Math.max(55, Math.abs(dy) * 1.5)) navigate(dx < 0 ? 1 : -1);
    swipe = null;
  },
  { passive: true }
);
quiet.onchange = () => {
  if (quiet.matches) {
    play = false;
    auto = false;
    state();
  }
};
buildAside();
openMenu(false);
const h = db.find((h) => h.id === 'zhenji');
select(
  h,
  h.skins.find((s) => s.id === '3')
);
requestAnimationFrame(run);
