import type { HeroId } from '../../engine/types';
import type { Plan } from '../puppet/notation';
import type { Point } from './bones';

// Each quadratic arc follows a light source in a particular painting.
// Coordinates are in the 300 × 450 space of the full-length originals.
type Arc = [number, number, number, number, number, number];
const kinds = ['orbit', 'thread', 'bolt', 'flame', 'tide', 'wing'] as const;
export interface Aura {
  kind: (typeof kinds)[number];
  color: number;
  arcs: Arc[];
}

export const auras: Partial<Record<HeroId, Aura>> = {
  shen_diaochan: {
    kind: 'orbit',
    color: 0xffc560,
    arcs: [
      [96, 18, 7, 5, 26, 69],
      [26, 69, 49, 130, 244, 131],
      [244, 131, 338, 160, 144, 184],
      [144, 184, -74, 202, 88, 277],
      [88, 277, 241, 303, 132, 384],
      [53, 399, 126, 372, 210, 397],
      [210, 397, 123, 424, 53, 399],
    ],
  },
  mo_diaochan: {
    kind: 'thread',
    color: 0xff1749,
    arcs: [
      [138, 42, 46, 36, 27, 104],
      [174, 42, 232, 37, 278, 87],
      ...[137, 161, 178, 211, 239, 262, 286].map(
        (x, i): Arc => [193 + i * 3, 220, (x + 198) / 2, 288, x, 373 - (i % 3) * 4]
      ),
    ],
  },
  shen_zhaoyun: {
    kind: 'bolt',
    color: 0x74beff,
    arcs: [
      [15, 14, 71, 86, 132, 87],
      [297, 19, 266, 58, 206, 91],
      [218, 104, 261, 132, 247, 206],
      [104, 208, 67, 286, 12, 403],
      [109, 201, 42, 251, 42, 332],
      [237, 298, 200, 314, 164, 313],
    ],
  },
  mo_zhaoyun: {
    kind: 'bolt',
    color: 0x24ffc5,
    arcs: [
      [250, 26, 285, 65, 291, 44],
      [298, 105, 237, 113, 185, 121],
      [185, 121, 88, 136, 1, 146],
      [175, 126, 81, 103, 2, 183],
      [223, 229, 283, 171, 299, 199],
      [64, 360, 46, 301, 2, 333],
    ],
  },
  shen_lubu: {
    kind: 'orbit',
    color: 0xffab36,
    arcs: [
      [109, 1, 54, 28, 21, 117],
      [199, 2, 247, 37, 283, 104],
      [21, 117, 17, 174, 180, 164],
      [180, 164, 391, 177, 185, 220],
      [185, 220, 79, 259, 206, 281],
      [205, 128, 207, 236, 228, 369],
      [24, 319, 126, 294, 277, 350],
    ],
  },
  mo_lubu: {
    kind: 'flame',
    color: 0xff511e,
    arcs: [
      [44, 133, 149, 135, 290, 152],
      [166, 206, 212, 267, 189, 366],
      [189, 366, 164, 383, 118, 449],
      [189, 366, 210, 405, 294, 442],
      [189, 366, 61, 411, 1, 364],
      [187, 374, 235, 369, 299, 379],
    ],
  },
  shen_zhugeliang: {
    kind: 'orbit',
    color: 0x81c2ff,
    arcs: [
      [79, 37, 95, 26, 118, 39],
      [118, 39, 135, 54, 168, 57],
      [168, 57, 186, 74, 226, 94],
      [226, 94, 297, 50, 258, 2],
      [226, 94, 280, 177, 227, 213],
      [227, 213, 158, 245, 149, 396],
      [81, 406, 137, 360, 209, 400],
      [209, 400, 148, 446, 81, 406],
    ],
  },
  mo_zhugeliang: {
    kind: 'thread',
    color: 0xbf47ff,
    arcs: [
      [45, 76, 22, 99, 11, 182],
      [231, 47, 194, 60, 170, 110],
      ...[13, 25, 42, 53, 76, 98, 115, 140].map(
        (x, i): Arc => [17 + i * 16, 198 + (i % 2) * 24, x, 251, x, 337 - (i % 4) * 13]
      ),
    ],
  },
  shen_zhenji: {
    kind: 'tide',
    color: 0x55eaff,
    arcs: [
      [268, 87, 232, 56, 222, 101],
      [255, 66, 170, 1, 66, 17],
      [9, 117, 53, 62, 124, 123],
      [46, 200, 92, 139, 150, 162],
      [44, 205, 3, 243, 86, 237],
      [86, 237, 244, 192, 268, 248],
      [268, 248, 285, 286, 197, 371],
    ],
  },
  mo_zhenji: {
    kind: 'tide',
    color: 0xff3996,
    arcs: [
      [111, 44, 135, -35, 196, 36],
      [178, 60, 219, 98, 273, 74],
      [67, 181, -21, 209, 68, 307],
      [68, 307, 111, 349, 159, 360],
      [159, 360, 285, 364, 282, 393],
      [282, 393, 255, 439, 74, 409],
      [74, 409, -49, 371, 154, 364],
    ],
  },
  shen_xiaoqiao: {
    kind: 'wing',
    color: 0xff871b,
    arcs: [
      [193, 46, 111, 91, 6, 3],
      [193, 46, 173, 80, 40, 43],
      [193, 46, 256, 54, 297, 15],
      [193, 46, 233, 92, 296, 73],
      [207, 43, 315, 135, 232, 180],
      [24, 161, -26, 292, 121, 364],
      [121, 364, 179, 401, 95, 391],
    ],
  },
  mo_xiaoqiao: {
    kind: 'wing',
    color: 0xb64dff,
    arcs: [
      [99, 106, 39, 118, 1, 23],
      [99, 106, 31, 77, 4, 128],
      [99, 106, 10, 54, 42, 232],
      [183, 93, 236, 20, 299, 1],
      [183, 93, 224, 136, 291, 119],
      [183, 93, 294, 50, 240, 250],
      [61, 9, 54, 126, 55, 226],
      [215, 1, 229, 125, 247, 257],
    ],
  },
};

// Use the same arm, fabric and camera transforms as the body. Otherwise
// luminous threads would separate from the moving fingertips during a cast.
export const auraVertex = `#version 300 es
precision highp float;
uniform float t, power;
uniform vec2 size, face;
uniform vec2 startPoint, controlPoint, endPoint;
uniform int kind;
uniform float lineIndex, age;
out vec2 ribbon;
out float strength;
vec2 curve(float u) {
  return mix(mix(startPoint,controlPoint,u),mix(controlPoint,endPoint,u),u);
}
void main(){
  float u=float(gl_VertexID/2)/96., v=float(gl_VertexID%2)*2.-1.;
  float phase=t*4.+lineIndex*1.51;
  vec2 p=curve(u);
  vec2 tangent=normalize(curve(u+.001)-curve(u-.001));
  vec2 normal=vec2(-tangent.y,tangent.x);
  float arc=sin(u*3.14159);
  float amplitude=kind==1?.62:kind==4?6.:3.;
  float wave=sin(6.*u-phase)+.38*sin(11.*u+phase);
  if(kind==2)wave=sin(89.*u+t*21.)+.72*sin(178.*u-t*26.);
  if(kind==3)wave+=.74*sin(43.*u-t*12.);
  if(kind==5)wave=sin(5.*t+u+lineIndex*.23)*3.*u;
  p+=normal*amplitude*wave*arc;
  float radius=kind==1?4.2:kind==2?7.:kind==3?13.:9.;
  p+=normal*v*radius*(1.+.35*power);
  float travel=fract(t*.477465-lineIndex*.11);
  float spark=exp(-55.*pow(abs(u-travel),2.));
  float surge=clamp((age-.35-.029*lineIndex)*.89,0.,1.);
  float flash=exp(-21.*pow(abs(u-surge),2.))*power;
  float away=smoothstep(radius+12.,radius+35.,distance(p,face));
  strength=away*(.14+.21*arc+.46*spark+.58*flash+.27*power);
  strength*=smoothstep(0.,.18,arc);
  ribbon=vec2(v,spark+flash);
  gl_Position=vec4((p/size-.5)*vec2(2.,-2.),0.,1.);
}`;

export const auraFragment = `#version 300 es
precision highp float;
uniform vec3 tint;
in vec2 ribbon;
in float strength;
out vec4 color;
void main(){
  float v=abs(ribbon.x);
  float ray=exp(-14.*v);
  float haze=exp(-4.*v*v);
  color=vec4(tint*(.43*haze+.67*ray)+.5*ray*ribbon.y,strength);
}`;

// On a costume with puppet strings the light follows the actual taut
// threads. Other costumes keep their own particles and hand trails.
export function costumeAura(hero: HeroId, plan: Plan): Aura | undefined {
  const source = auras[hero];
  if (source?.kind !== 'thread') return;
  const arcs: Arc[] = [];
  for (const part of plan.parts) {
    if (part.kind !== 'cord') continue;
    const g = part.guide;
    if (g.length !== 6) continue;
    const [x, y, , u, v] = g;
    arcs.push([x, y, (x + u) / 2, (y + v) / 2, u, v]);
  }
  if (arcs.length) return { ...source, arcs };
}

export function createAura(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  aura: Aura,
  bind: (x: number, y: number) => () => Point
) {
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const start = uniform('startPoint'),
    control = uniform('controlPoint'),
    end = uniform('endPoint');
  const line = uniform('lineIndex');
  gl.uniform1i(uniform('kind'), kinds.indexOf(aura.kind));
  gl.uniform3f(
    uniform('tint'),
    (aura.color >> 16) / 255,
    ((aura.color >> 8) & 255) / 255,
    (aura.color & 255) / 255
  );
  const anchors = aura.arcs.map(([ax, ay, bx, by, cx, cy]) => [bind(ax, ay), bind(bx, by), bind(cx, cy)]);
  return () => {
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    anchors.forEach(([from, via, to], index) => {
      gl.uniform1f(line, index);
      const a = from(),
        b = via(),
        c = to();
      gl.uniform2f(start, a[0], a[1]);
      gl.uniform2f(control, b[0], b[1]);
      gl.uniform2f(end, c[0], c[1]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 194);
    });
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  };
}
