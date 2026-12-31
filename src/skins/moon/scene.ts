import { loadImage, renderer, type Scene } from '../motion/renderer';
import { dance, pearl, period, performanceTime, smooth } from './choreography';
import { moonlight } from './ribbons';
import { weave } from './mesh';

const quad = `#version 300 es
  in vec2 grid;
  out vec2 uv;
  void main() {
    uv = grid;
    gl_Position = vec4(grid*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  }`;

const sky = `#version 300 es
  precision highp float;
  in vec2 uv;
  uniform sampler2D layer;
  out vec4 result;
  void main() {
    result = texture(layer,uv);
  }`;

const skin = (size: number) => `#version 300 es
  layout(location=0) in vec2 local;
  layout(location=1) in vec2 coord;
  layout(location=2) in vec3 blend;
  layout(std140) uniform Bones { mat3 rig[${size}]; };
  out vec2 uv, pos;
  out float light;
  void main() {
    mat3 a = rig[int(blend.x)], b = rig[int(blend.y)];
    mat3 frame = a*(1.-blend.z) + b*blend.z;
    vec3 p = frame * vec3(local,1.);
    // Orthographic lens. Light follows the rotating cloth normals.
    pos = p.xy;
    uv = coord;
    vec3 n = normalize(cross(frame[0],frame[1]));
    light = clamp(.92 + .08*n.z + dot(n.xy,vec2(-.15,-.18)),.8,1.14);
    gl_Position = vec4(pos*vec2(1./512.,-1./768.)+vec2(-1.,1.),0.,1.);
  }`;

const fabric = `#version 300 es
  precision highp float;
  in vec2 uv, pos;
  in float light;
  uniform vec2 orb;
  uniform sampler2D layer;
  out vec4 result;
  void main() {
    vec4 c = texture(layer,uv);
    vec2 d = (pos-orb)/112.;
    float bounce = exp(-dot(d,d));
    result = vec4(c.rgb*light + vec3(.19,.118,.038)*bounce*c.a,c.a);
  }`;

// The light occupies only the square around the pearl.
const halo = `#version 300 es
  in vec2 grid;
  out vec2 delta;
  uniform vec2 orb;
  void main() {
    delta=(grid-.5)*288.;
    gl_Position=vec4((orb+delta)*vec2(1./512.,-1./768.)+vec2(-1.,1.),0.,1.);
  }`;

const glint = `#version 300 es
  precision highp float;
  in vec2 delta;
  uniform float accent, clock;
  uniform sampler2D layer;
  out vec4 result;
  void main() {
    vec2 v = delta;
    float d = length(v);
    if (d>144.) discard;
    vec3 color = texture(layer,(v+40.)/vec2(textureSize(layer,0))).rgb;
    float a = 1.-smoothstep(23.,31.,d);
    vec3 glow = vec3(1.,.62,.16)*(.5*exp(-d*d/2048.) + .13*exp(-d*d/7400.));
    float angle = clock * 3.14159265 / 4.;
    float c = cos(angle), s = sin(angle);
    vec2 axis = abs(mat2(c,s,-s,c)*v);
    float ray = max(exp(-axis.x*.48-axis.y*.022),exp(-axis.y*.48-axis.x*.022));
    float ring = abs(d-36.-accent*14.);
    float halo = exp(-ring*ring*.44) * (.28+.20*cos(4.*atan(v.y,v.x)+angle));
    vec3 edge = vec3(1.,.73,.26) * (.88*ray+halo);
    result = vec4(color*a + glow*(.86+.54*accent)+edge,a);
  }`;

export async function prepareMoon(portrait: string, read = loadImage) {
  const [image, backdrop, lining] = await Promise.all([
    read(portrait),
    read(portrait.replace(/\.webp$/, '-sky.webp')),
    read(portrait.replace(/\.webp$/, '-silk.webp')),
  ]);
  return {
    image,
    title: '天镜司月',
    duration: period,
    mount: (canvas: HTMLCanvasElement) => createScene(canvas, image, backdrop, lining),
  };
}

function createScene(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  backdrop: HTMLImageElement,
  lining: HTMLImageElement
): Scene {
  const { sheet, vertices: points, elements, joints, pose: paletteAt } = weave(image, lining);
  const indexCount = elements.length;
  const context = renderer(canvas);
  const { gl, link, texture, surface, dispose } = context;
  const lights = moonlight(context);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const stars = link(quad, sky);
  const paint = surface(stars, 1, 1, texture(backdrop));
  const actor = link(skin(joints), fabric);
  const atlas = texture(sheet);
  sheet.width = sheet.height = 0; // The GPU now owns the copy needed for playback.
  const moon = link(halo, glint);
  const orb = surface(moon, 1, 1, atlas);
  const actorLight = gl.getUniformLocation(actor, 'orb');
  const moonPos = gl.getUniformLocation(moon, 'orb');
  const moonTime = gl.getUniformLocation(moon, 'clock');
  const emphasis = gl.getUniformLocation(moon, 'accent');

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vertices = gl.createBuffer(),
    indices = gl.createBuffer(),
    palette = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 2 ? 3 : 2, gl.FLOAT, false, 28, i * 8);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, elements, gl.STATIC_DRAW);
  gl.bindBuffer(gl.UNIFORM_BUFFER, palette);
  gl.bufferData(gl.UNIFORM_BUFFER, joints * 12 * 4, gl.DYNAMIC_DRAW);
  gl.uniformBlockBinding(actor, gl.getUniformBlockIndex(actor, 'Bones'), 0);
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, palette);

  function draw(time: number, elapsed = Infinity) {
    const seconds = performanceTime(time, elapsed);
    const accent = smooth(0.15, 0.8, elapsed) - smooth(0.8, 2.16, elapsed);
    const pose = dance(seconds);
    const [x, y] = pearl(seconds, pose);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(stars);
    paint(0);
    lights.behind(seconds);
    gl.useProgram(actor);
    gl.uniform2f(actorLight, x, y);
    gl.bindVertexArray(vao);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.bindBuffer(gl.UNIFORM_BUFFER, palette);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, paletteAt(seconds, pose.frames));
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
    lights.front(seconds, pose, accent);
    gl.useProgram(moon);
    gl.uniform1f(moonTime, seconds);
    gl.uniform1f(emphasis, accent);
    gl.uniform2f(moonPos, x, y);
    orb(0);
  }

  return {
    draw,
    dispose() {
      lights.dispose();
      gl.deleteVertexArray(vao);
      for (const b of [vertices, indices, palette]) gl.deleteBuffer(b);
      dispose();
    },
  };
}
