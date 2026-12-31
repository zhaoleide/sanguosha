import { mix, type Point, type XY } from '../motion/bones';
import { blinkAt, period } from '../motion/timing';
import type { Pose } from '../motion/poses';
import type { renderer } from '../motion/renderer';
import type { Plan } from './notation';
import { toolEnds } from './edges';
import { material } from './materials';
import { createRig, stride, type Binding } from './rig';
import { fragment, vertex } from './shaders';
import { pinToSurface, surfacePoint, vertexFloats } from './surface';

type Context = ReturnType<typeof renderer>;
// The lake scene supplies a separately drawn background and hand-painted
// lids. The normal production path composites all the plates in one draw.
interface Layers {
  lashes: WebGLTexture[];
  shader: string;
}

// Opening the same portrait in the gallery, lobby and skill banner only
// requires one cut and triangulation. Cache at most one CPU template.
// A weak reference lets the browser reclaim it under memory pressure;
// WebGL resources and the live joint palette always belong to one canvas.
let previous: WeakRef<ReturnType<typeof bake>> | undefined;

function bake(
  size: XY,
  plan: Plan,
  paths: string[],
  image: HTMLImageElement,
  coverage: HTMLImageElement | HTMLCanvasElement,
  rig: ReturnType<typeof createRig>,
  customSky: boolean
) {
  const [w, h] = size;
  const { sheet, pieces, sew, border } = material(w, h, plan, paths, image, coverage, rig);
  const width = sheet.width,
    height = sheet.height;
  const data: number[] = [],
    indices: number[] = [];
  // One orthographic draw, in depth order. The rest coordinates and
  // weights for each vertex stay fixed through the entire performance.
  function grid(
    left: number,
    top: number,
    right: number,
    bottom: number,
    step: number,
    pass: number,
    offsetX = 0,
    offsetY = 0
  ) {
    const start = data.length / vertexFloats;
    const cols = Math.ceil((right - left) / step),
      rows = Math.ceil((bottom - top) / step);
    for (let v = 0; v <= rows; v++) {
      for (let u = 0; u <= cols; u++) {
        const i = data.length / vertexFloats;
        const x = mix(left, right, u / cols),
          y = mix(top, bottom, v / rows);
        const bones: Binding = pass === 0 ? [0, 0, 0] : rig.bind(pass === 1 ? null : pieces[pass - 2].part, x, y);
        data.push(
          x,
          y,
          ...(pass === 1 ? border(x, y) : [(x * 2 + offsetX) / width, (y * 2 + offsetY) / height]),
          ...bones,
          Math.min(2, pass),
          ...(pass === 1 ? sew(x, y) : [0, 0, 0, 0, 0, 0, 0, 0])
        );
        if (u && v) indices.push(i - cols - 2, i - 1, i, i - cols - 2, i, i - cols - 1);
      }
    }
    return { start, cols, rows };
  }
  if (!customSky) grid(0, 0, w, h, 1000, 0);
  const bodyGrid = grid(0, 0, w, h, 2, 1);
  pieces.forEach(({ part, path, tx, ty, bounds: [l, t, r, b] }, i) => {
    const step = 'turns' in part || part.kind === 'silk' ? 2 : part.kind === 'cord' ? 3 : 1000;
    grid(l / 2 - 1, t / 2 - 1, r / 2 + 1, b / 2 + 1, step, i + 2, tx, ty);
    if (part.kind !== 'tool') return;
    const joints = rig.bind(part, 0, 0);
    function endVertex([x, y]: XY, [u, v]: XY) {
      data.push(x, y, (u * 2 + tx) / width, (v * 2 + ty) / height, ...joints, 2, u - x, v - y, 0, 0, 0, 0, 0, 0);
    }
    for (const [a, b] of toolEnds(path, part.guide, size)) {
      const n = data.length / vertexFloats;
      endVertex(a.edge, a.edge);
      endVertex(b.edge, b.edge);
      endVertex(b.tip, b.inside);
      endVertex(a.tip, a.inside);
      indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  });

  return {
    plan,
    paths,
    source: image.src,
    sheet,
    pieces,
    size,
    grid: bodyGrid,
    points: new Float32Array(data),
    triangles: data.length / vertexFloats > 65535 ? new Uint32Array(indices) : new Uint16Array(indices),
  };
}

export function puppet(
  context: Context,
  size: XY,
  plan: Plan,
  paths: string[],
  pose: Pose,
  image: HTMLImageElement,
  coverage: HTMLImageElement | HTMLCanvasElement,
  layers?: Layers
) {
  const { gl, texture, link } = context;
  const rig = createRig(plan, pose);
  let mesh = previous?.deref();
  if (!mesh || mesh.plan !== plan || mesh.paths !== paths || mesh.source !== image.src) {
    mesh = bake(size, plan, paths, image, coverage, rig, !!layers);
    if (typeof WeakRef !== 'undefined') previous = new WeakRef(mesh);
  }
  const program = link(vertex(rig.joints), layers?.shader ?? fragment);
  gl.useProgram(program);
  const uniform = (key: string) => gl.getUniformLocation(program, key);
  gl.uniform2fv(uniform('size'), size);
  gl.uniform4fv(uniform('eyeL'), pose.left);
  gl.uniform4fv(uniform('eyeR'), pose.right);
  gl.uniform1i(uniform('materials'), 1);
  gl.uniform1i(uniform('painting'), 0);
  const blink = uniform('blink');
  const clock = uniform('t');
  if (layers) gl.uniform1i(uniform('lid'), 2);
  const art = texture(image);
  const atlas = texture(mesh.sheet);

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vertices = gl.createBuffer(),
    elements = gl.createBuffer(),
    bones = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
  for (let i = 0; i < 5; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i >= 2 ? 4 : 2, gl.FLOAT, false, vertexFloats * 4, i > 2 ? (i - 1) * 16 : i * 8);
  }
  const large = mesh.triangles instanceof Uint32Array;
  const count = mesh.triangles.length;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.triangles, gl.STATIC_DRAW);
  gl.bindBuffer(gl.UNIFORM_BUFFER, bones);
  gl.bufferData(gl.UNIFORM_BUFFER, rig.joints * stride * 4, gl.DYNAMIC_DRAW);
  gl.uniformBlockBinding(program, gl.getUniformBlockIndex(program, 'Skeleton'), 0);
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, bones);

  const pins: (() => void)[] = [];
  for (const part of plan.parts) {
    if (part.kind !== 'pendant' || !['head', 'spine', 'hip'].includes(part.anchor)) continue;
    const [x, y] = part.guide;
    pins.push(pinToSurface(mesh, rig.palette, rig.starts.get(part)!, x, y));
  }
  return {
    sample(seconds: number, elapsed?: number) {
      const state = rig.sample(seconds, elapsed);
      for (const pin of pins) pin();
      return state;
    },
    bindPoint: projection(rig, mesh),
    paint(state: ReturnType<typeof rig.sample>) {
      const closure = blinkAt(state.phase * period) * (1 - state.stance.accent);
      if (layers) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, layers.lashes[Math.round(closure * 8)]);
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, art);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform1f(blink, closure);
      if (clock) gl.uniform1f(clock, state.phase * Math.PI * 2);
      gl.bindBuffer(gl.UNIFORM_BUFFER, bones);
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, state.palette);
      gl.drawElements(gl.TRIANGLES, count, large ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(null);
    },
    dispose() {
      gl.deleteVertexArray(vao);
      for (const buffer of [vertices, elements, bones]) gl.deleteBuffer(buffer);
    },
  };
}

// Resolve light attachments once. Each animated point needs just a few
// vertex weights and the palette of the current drawing context.
function projection(rig: ReturnType<typeof createRig>, mesh: ReturnType<typeof bake>) {
  const frontFirst = mesh.pieces.slice().reverse();
  const hit = document.createElement('canvas').getContext('2d')!;
  return (x: number, y: number) => {
    const part = frontFirst.find((p) => hit.isPointInPath(p.shape, x * 2, y * 2, 'evenodd'))?.part;
    if (!part) return surfacePoint(mesh, rig.palette, x, y);
    const [a, b, u] = rig.bind(part, x, y);
    return anchor(rig.palette, [a, 1 - u, b, u], x, y);
  };
}

function anchor(palette: Float32Array, weights: number[], x: number, y: number) {
  return (): Point => {
    const p: Point = [0, 0, 0];
    for (let j = 0; j < weights.length; j += 2) {
      const i = weights[j] * stride;
      for (let k = 0; k < 3; k++)
        p[k] += weights[j + 1] * (palette[i + k] * x + palette[i + k + 4] * y + palette[i + k + 8]);
    }
    return p;
  };
}
