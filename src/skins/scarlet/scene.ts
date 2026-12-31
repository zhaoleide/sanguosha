import { renderer, loadImage } from '../motion/renderer';
import { blinkAt, period, poseAt } from '../motion/timing';
import { dancerTexture, eyelids } from './layers';
import { petalVertex, petalFragment } from './petals';
import { fragment, vertex } from './shaders';

const root = './assets/skins/diaochan/';
export function loadScene() {
  return Promise.all(['moon', 'silk', '5'].map(name => loadImage(root + name + '.webp')));
}

export function createScene(canvas: HTMLCanvasElement, assets: HTMLImageElement[]) {
  const { gl, link, texture, surface, dispose } = renderer(canvas);
  const pollen = link(petalVertex, petalFragment);
  const clock = gl.getUniformLocation(pollen, 't');
  const age = gl.getUniformLocation(pollen, 'age');
  const resolution = gl.getUniformLocation(pollen, 'resolution');
  const program = link(vertex, fragment);
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = { t: uniform('t'), blink: uniform('blink'), flourish: uniform('flourish'), gust: uniform('gust'), sweep: uniform('sweep'), lean: uniform('lean') };
  gl.uniform1i(uniform('lid'), 1);
  const lake = texture(assets[0]);
  const silk = texture(assets[1], true);
  const figure = texture(dancerTexture(assets[2]));
  const lids = Array.from({ length: 9 }, (_, i) => texture(eyelids(i / 8)));

  const background = surface(program, 1, 1, lake);
  const ribbon = surface(program, 160, 28, silk);
  const dancer = surface(program, 192, 128, figure);
  function draw(seconds: number, elapsed = Infinity) {
    const local = seconds % period;
    const t = local * 2 * Math.PI / period;
    const blink = blinkAt(local);
    const { flourish, sweep, lean, gust } = poseAt(elapsed);
    gl.useProgram(pollen);
    gl.uniform1f(clock, t);
    gl.uniform1f(age, Math.min(elapsed, 3));
    gl.uniform1f(resolution, canvas.width / 1536);
    gl.useProgram(program);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(u.t, t);
    gl.uniform1f(u.blink, blink);
    gl.uniform1f(u.flourish, flourish);
    gl.uniform1f(u.gust, gust);
    gl.uniform1f(u.sweep, sweep);
    gl.uniform1f(u.lean, lean);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, lids[Math.round(blink * 8)]);
    gl.activeTexture(gl.TEXTURE0);
    background(0);
    ribbon(1);
    ribbon(2);
    gl.useProgram(pollen);
    gl.drawArrays(gl.POINTS, 0, 16);
    gl.useProgram(program);
    dancer(4);
    if (flourish > 0) ribbon(3);
    gl.useProgram(pollen);
    gl.drawArrays(gl.POINTS, 16, elapsed < 2.74 ? 153 : 111);
  }
  return { draw, dispose };
}
