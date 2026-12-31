import type { HeroId } from '../../engine/types';
import { performanceFor } from '../puppet/library';
import { puppet } from '../puppet/mesh';
import { point } from '../puppet/notation';
import { faceOf } from '../puppet/skeleton';
import { sparkFragment, sparkVertex, trailFragment, trailVertex } from './effects';
import { auraFragment, auras, auraVertex, costumeAura, createAura, type Aura } from './aura';
import { originals, poses, type Pose } from './poses';
import { renderer, loadImage, type Scene } from './renderer';
import { effectOf, themes, shapes } from './score';
import { gestureTime } from './timing';
import type { XY } from './bones';

// The offline gallery supplies its own embedded WebP reader. The game
// keeps its normal browser image cache and per-volume lazy loading.
export async function prepareScene(hero: HeroId, id: string, portrait: string, read = loadImage) {
  if (hero === 'shen_diaochan' && id === 'original') {
    const { prepareMoon } = await import('../moon/scene');
    return prepareMoon(portrait, read);
  }
  const pose = id === 'original' ? originals[hero] : poses[hero][Number(id) - 1];
  if (!pose) throw new Error('Missing skin pose');
  if (pose === 'scarlet') {
    const { prepareScarlet } = await import('../scarlet/scene');
    return prepareScarlet(read);
  }
  const [image, mask, drawing] = await Promise.all([
    read(portrait),
    read(portrait.replace(/\.webp$/, '-rig.webp')),
    performanceFor(hero + (id === 'original' ? '0' : id)),
  ]);
  const aura = id === 'original' ? auras[hero] : costumeAura(hero, drawing.plan);
  const size: XY = id === 'original' ? [300, 450] : id === '5' ? [360, 240] : [225, 300];
  return {
    image,
    title: drawing.plan.title,
    duration: drawing.plan.duration,
    mount: (canvas: HTMLCanvasElement) => createScene(canvas, size, pose, image, mask, drawing, aura),
  };
}

type Drawing = Awaited<ReturnType<typeof performanceFor>>;
function createScene(
  canvas: HTMLCanvasElement,
  size: XY,
  pose: Pose,
  image: HTMLImageElement,
  mask: HTMLImageElement,
  { plan, paths }: Drawing,
  aura?: Aura
): Scene {
  const context = renderer(canvas);
  const { gl, link } = context;
  const { sample, paint, bindPoint, dispose } = puppet(context, size, plan, paths, pose, image, mask);
  type Sample = ReturnType<typeof sample>;
  const [x] = faceOf(pose);
  const [handX] = point(plan.parts[0].guide, 2);
  const [rgb, kind, drift] = themes[pose.theme];

  function program(vertex: string, fragment: string) {
    const handle = link(vertex, fragment);
    gl.useProgram(handle);
    const loc = (key: string) => gl.getUniformLocation(handle, key);
    gl.uniform2fv(loc('size'), size);
    gl.uniform1f(loc('side'), handX < x ? -1 : 1);
    gl.uniform3f(loc('tint'), (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
    gl.uniform1i(loc('shape'), shapes.indexOf(kind));
    const clock = loc('t'),
      age = loc('age'),
      power = loc('power');
    const face = loc('face'),
      prop = loc('prop'),
      hand = loc('hand');
    return {
      handle,
      loc,
      use(state: Sample, elapsed: number) {
        gl.useProgram(handle);
        gl.uniform2f(face, state.face[0], state.face[1]);
        gl.uniform2f(hand, state.grip[0], state.grip[1]);
        gl.uniform2f(prop, state.target[0], state.target[1]);
        gl.uniform1f(clock, state.phase * Math.PI * 2);
        gl.uniform1f(age, Math.min(elapsed, 3));
        gl.uniform1f(power, state.stance.accent);
      },
    };
  }

  const trail = aura && pose.gesture === 'dance' ? null : program(trailVertex, trailFragment);
  const stroke = trail?.loc('stroke') ?? null;
  if (trail) gl.uniform1i(trail.loc('effect'), effectOf(pose.gesture));
  const sparks = program(sparkVertex, sparkFragment);
  const density = sparks.loc('density');
  gl.uniform1f(sparks.loc('drift'), drift);
  const lines = aura && program(auraVertex, auraFragment);
  const illuminate = lines && createAura(gl, lines.handle, aura!, bindPoint);

  function draw(seconds: number, elapsed = Infinity) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    const state = sample(seconds, elapsed);
    paint(state);
    if (lines && illuminate) {
      lines.use(state, elapsed);
      illuminate();
    }
    if (trail && state.stance.accent > 0) {
      trail.use(state, elapsed);
      for (let i = 0; i < 3; i++) {
        gl.uniform1f(stroke, i);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 290);
      }
    }
    sparks.use(state, elapsed);
    gl.uniform1f(density, canvas.width / size[0]);
    gl.drawArrays(gl.POINTS, 0, elapsed < gestureTime ? 116 : 73);
  }
  return {
    draw,
    dispose() {
      dispose();
      context.dispose();
    },
  };
}
