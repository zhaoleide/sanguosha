import type { Pose } from '../motion/poses';
import { renderer, loadImage } from '../motion/renderer';
import { gestureTime, poseAt } from '../motion/timing';
import { performanceFor } from '../puppet/library';
import { puppet } from '../puppet/mesh';
import { dancerTexture, eyelids } from './layers';
import { petalVertex, petalFragment } from './petals';
import { fragment, vertex, portrait } from './shaders';

export const dancer: Pose = {
  gesture: 'dance',
  theme: 'rose',
  radius: 23,
  waist: [212, 164],
  shoulder: [179, 89],
  hand: [104, 136],
  prop: [81, 144],
  tail: [53, 79],
  left: [165, 51, 175, 50],
  right: [183, 47, 187, 43],
};

export async function prepareScarlet(read = loadImage) {
  const root = './assets/skins/diaochan/';
  const [image, background, red, { plan, paths }] = await Promise.all([
    read(root + '5.webp'),
    read(root + 'moon.webp'),
    read(root + 'silk.webp'),
    performanceFor('diaochan5'),
  ]);

  function mount(canvas: HTMLCanvasElement) {
    const context = renderer(canvas);
    const { gl, link, texture, surface } = context;
    const pollen = link(petalVertex, petalFragment);
    const clock = gl.getUniformLocation(pollen, 't');
    const age = gl.getUniformLocation(pollen, 'age');
    const resolution = gl.getUniformLocation(pollen, 'resolution');
    const program = link(vertex, fragment);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const t = uniform('t'),
      power = uniform('flourish'),
      wind = uniform('gust');
    const high = uniform('high'),
      low = uniform('low');
    const lake = surface(program, 1, 1, texture(background));
    const ribbon = surface(program, 160, 28, texture(red, true));
    const lashes = Array.from({ length: 9 }, (_, i) => texture(eyelids(i / 8)));
    const { sample, paint, dispose } = puppet(
      context,
      [360, 240],
      plan,
      paths,
      dancer,
      image,
      dancerTexture(image),
      { lashes, shader: portrait }
    );

    function draw(seconds: number, elapsed = Infinity) {
      const state = sample(seconds, elapsed);
      const angle = state.phase * 2 * Math.PI;
      const { flourish, gust } = poseAt(elapsed);
      const { hand, otherHand } = state.stance.frames;
      const a = otherHand.at(228, 12),
        b = hand.at(81, 144);
      const scale = 1536 / 360;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(pollen);
      gl.uniform1f(clock, angle);
      gl.uniform1f(age, Math.min(elapsed, 3));
      gl.uniform1f(resolution, canvas.width / 1536);
      gl.useProgram(program);
      gl.uniform1f(t, angle);
      gl.uniform1f(power, flourish);
      gl.uniform1f(wind, gust);
      gl.uniform2f(high, a[0] * scale, a[1] * scale);
      gl.uniform2f(low, b[0] * scale, b[1] * scale);
      lake(0);
      ribbon(1);
      ribbon(2);
      gl.useProgram(pollen);
      gl.drawArrays(gl.POINTS, 0, 16);
      paint(state);
      if (flourish > 0) {
        gl.useProgram(program);
        ribbon(3);
      }
      gl.useProgram(pollen);
      gl.drawArrays(gl.POINTS, 16, elapsed < gestureTime ? 153 : 111);
    }
    return {
      draw,
      dispose() {
        dispose();
        context.dispose();
      },
    };
  }
  return { image, title: plan.title, duration: plan.duration, mount };
}
