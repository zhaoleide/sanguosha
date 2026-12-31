import type { HeroId } from '../../engine/types';
import { sparkFragment, sparkVertex, trailFragment, trailVertex } from './effects';
import { figureFragment, figureVertex } from './figure';
import { auraFragment, auras, auraVertex, createAura, type Aura } from './aura';
import { originals, poses, type Pose } from './poses';
import { renderer, loadImage, type Scene } from './renderer';
import { score, themes, shapes } from './score';
import { blinkAt, period, poseAt } from './timing';

export async function prepareScene(hero: HeroId, id: string, portrait: string) {
  const aura = id === 'original' ? auras[hero] : undefined;
  const pose = id === 'original' ? originals[hero] : poses[hero][Number(id) - 1];
  if (!pose) throw new Error('Missing skin pose');
  if (pose === 'scarlet') {
    const { createScene, loadScene } = await import('../scarlet/scene');
    const files = await loadScene();
    return { image: files[2], mount: (canvas: HTMLCanvasElement) => createScene(canvas, files) };
  }
  const [image, mask] = await Promise.all([loadImage(portrait), loadImage(portrait.replace(/\.webp$/, '-rig.webp'))]);
  return { image, mount: (canvas: HTMLCanvasElement) => createScene(canvas, pose, image, mask, aura) };
}

function createScene(canvas: HTMLCanvasElement, pose: Pose, image: HTMLImageElement, mask: HTMLImageElement, aura?: Aura): Scene {
  const { gl, link, surface, texture, dispose } = renderer(canvas);
  const wide = image.width > image.height;
  const [w, h] = aura ? [300, 450] : wide ? [360, 240] : [225, 300];
  const { left, right, waist, shoulder, hand, prop, tail, radius, gesture } = pose;
  const x = (left[0] + left[2] + right[0] + right[2]) / 4;
  const y = (left[1] + left[3] + right[1] + right[3]) / 4;
  const side = hand[0] < x ? -1 : 1;
  const [rgb, kind, drift] = themes[pose.theme];
  const motion = score(gesture);
  const seed = (x + hand[1]) % period;

  function program(vertex: string, fragment: string) {
    const handle = link(vertex, fragment);
    gl.useProgram(handle);
    const loc = (key: string) => gl.getUniformLocation(handle, key);
    gl.uniform2f(loc('size'), w, h);
    gl.uniform2f(loc('face'), x, y);
    gl.uniform2fv(loc('prop'), prop);
    gl.uniform2fv(loc('hand'), hand);
    gl.uniform1f(loc('side'), side);
    gl.uniform3f(loc('tint'), (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
    gl.uniform1i(loc('shape'), shapes.indexOf(kind));
    const clock = loc('t'), age = loc('age'), power = loc('power');
    return { handle, loc, use(t: number, elapsed: number, glow: number) {
      gl.useProgram(handle);
      gl.uniform1f(clock, t);
      gl.uniform1f(age, Math.min(elapsed, 3));
      gl.uniform1f(power, glow);
    } };
  }

  // The moon and river dancers trace their own ribbons along the painted silk.
  const trail = aura && gesture === 'dance' ? null : program(trailVertex, trailFragment);
  const stroke = trail?.loc('stroke') ?? null;
  if (trail) gl.uniform1i(trail.loc('effect'), motion.effect);
  const sparks = program(sparkVertex, sparkFragment);
  const density = sparks.loc('density');
  gl.uniform1f(sparks.loc('drift'), drift);
  function articulated(vertex: string, fragment: string) {
    const p = program(vertex, fragment);
    const body = p.loc('body'), action = p.loc('action');
    gl.uniform2fv(p.loc('waist'), waist);
    gl.uniform2fv(p.loc('shoulder'), shoulder);
    gl.uniform2fv(p.loc('tail'), tail);
    gl.uniform1f(p.loc('radius'), radius);
    return { ...p, body, action };
  }
  const lines = aura && articulated(auraVertex, auraFragment);
  const illuminate = lines && createAura(gl, lines.handle, aura!);
  const figure = articulated(figureVertex, figureFragment);
  const { loc } = figure;
  const blink = loc('blink');
  gl.uniform4fv(loc('eyeL'), left);
  gl.uniform4fv(loc('eyeR'), right);
  gl.uniform1i(loc('rig'), 1);
  gl.activeTexture(gl.TEXTURE1);
  texture(mask);
  gl.activeTexture(gl.TEXTURE0);
  const plane = surface(figure.handle, aura ? 120 : wide ? 144 : 92, aura ? 180 : wide ? 96 : 120, texture(image));

  function draw(seconds: number, elapsed = Infinity) {
    const local = (seconds + seed) % period;
    const t = local * Math.PI * 2 / period;
    const { sweep, lean, gust, flourish } = poseAt(elapsed);
    const strokeTime = Math.min(elapsed, 3);
    const pluck = gesture === 'play' ? Math.sin(21 * strokeTime) * flourish : 0;
    const beat = gesture === 'pound' ? Math.sin(10 * strokeTime) * flourish : 0;
    const arm = sweep + .19 * Math.sin(2 * t - .3);
    const tilt = lean + .29 * Math.sin(t + .53);
    const nod = lean + .29 * Math.sin(2 * t - .4);

    gl.viewport(0, 0, canvas.width, canvas.height);
    function move(p: typeof figure) {
      p.use(t, elapsed, flourish);
      gl.uniform4f(p.action, -side * motion.arm * arm, -side * (motion.wrist * arm + .053 * pluck),
        motion.lift * arm + 2.5 * pluck + 6 * beat, motion.reach * sweep);
      gl.uniform4f(p.body, side * motion.tilt * tilt, -side * motion.nod * nod, .115 * nod, gust);
    }
    move(figure);
    gl.uniform1f(blink, blinkAt(local) * Math.max(0, 1 - 2 * flourish));
    plane(0);
    sparks.use(t, elapsed, flourish);
    gl.uniform1f(density, canvas.width / w);
    gl.drawArrays(gl.POINTS, 0, 14);
    gl.useProgram(figure.handle);
    plane(1);
    if (lines && illuminate) {
      move(lines);
      illuminate();
    }
    if (trail && flourish > 0) {
      trail.use(t, elapsed, flourish);
      for (let i = 0; i < 3; i++) {
        gl.uniform1f(stroke, i);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 290);
      }
    }
    gl.useProgram(sparks.handle);
    gl.drawArrays(gl.POINTS, 14, elapsed < 2.74 ? 102 : 59);
  }
  return { draw, dispose };
}
