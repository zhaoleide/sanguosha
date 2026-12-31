import { type XY, type Point, dance, mix, pearl, period } from './choreography';
import type { renderer } from '../motion/renderer';

// Narrow strips of light behind and in front of the dancer carry the painted
// highlights across the gaps between limbs. They never displace the painting.
const vertex = `#version 300 es
  layout(location=0) in vec2 point;
  layout(location=1) in vec4 values;
  out vec4 v;
  void main() {
    gl_Position=vec4(point*vec2(1./512.,-1./768.)+vec2(-1.,1.),0.,1.);
    v=values;
  }`;

const fragment = `#version 300 es
  precision highp float;
  in vec4 v;
  uniform float beat;
  out vec4 result;
  void main(){
    float u=v.x, x=v.y;
    float spark = pow(.5+.5*cos(6.2831853*(u-beat)),36.);
    float broad = exp(-x*x*4.);
    float core = 1.-smoothstep(.012,.045+fwidth(x)*.7,abs(x));
    float side = abs(x-.19*sin(9.*u+1.));
    float edge = 1.-smoothstep(.004,.027+fwidth(x)*.5,side);
    float power = v.z * (.23*broad + .64*core + .21*edge + spark*.45*broad);
    vec3 color = mix(vec3(1.,.56,.16),vec3(.06,.78,1.),v.w);
    result = vec4(mix(color, vec3(1.,.98,.86),core*.55)*power, 0.);
  }`;

type Painting = ReturnType<typeof renderer>;
type Curve = [XY,XY,XY,XY];
const steps = 48;
const rate = 60;
function position([a,b,c,d]: Curve, t: number): XY {
  const v = 1-t;
  return [0,1].map(i => a[i]*v*v*v + 3*b[i]*v*v*t + 3*c[i]*v*t*t + d[i]*t*t*t) as XY;
}

let orbit: Point[] | undefined;
function tail(t: number): XY {
  orbit ??= Array.from({length:period*rate},(_,i) => pearl(i/rate));
  const tick = ((t%period+period)%period)*rate;
  const i = Math.floor(tick);
  const a = orbit[i], b = orbit[(i+1)%orbit.length];
  return [mix(a[0],b[0],tick-i),mix(a[1],b[1],tick-i)];
}

export function moonlight({gl,link}: Painting) {
  const program = link(vertex,fragment);
  const beat = gl.getUniformLocation(program,'beat');
  const data = new Float32Array(12800);
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,24,0);
  gl.vertexAttribPointer(1,4,gl.FLOAT,false,24,8);
  let count = 0;

  function strip(at: (t: number)=>XY, width: number, amount: number, tint = 0, trail = false) {
    let a = at(0), b = a;
    for (let i=0; i<=steps; i++) {
      const u = i/steps;
      const next = i===steps ? b : at((i+1)/steps);
      const dx = next[0]-a[0], dy = next[1]-a[1];
      const fade = trail ? u : Math.sin(Math.PI*u);
      const scale = width*(.4+.6*fade) / (Math.hypot(dx,dy)||1);
      // Duplicate endpoints join triangle strips with degenerate triangles.
      for (let j=i===0 ? -1 : 0; j<(i===steps ? 3 : 2); j++) {
        const sign = j<=0 ? -1 : 1;
        data[count++] = b[0]-dy*scale*sign;
        data[count++] = b[1]+dx*scale*sign;
        data[count++] = u;
        data[count++] = sign;
        data[count++] = amount*fade;
        data[count++] = tint;
      }
      a=b;
      b=next;
    }
  }
  function arc(c: Curve, width: number, amount: number, tint=0) {
    strip(t=>position(c,t),width,amount,tint);
  }
  function flush(t: number) {
    gl.useProgram(program);
    gl.uniform1f(beat,t*3/period);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,count/6);
    count=0;
  }

  return {
    behind(t: number) {
      arc([[250,131],[30,256],[329,448],[755,408]],15,.58,1);
      arc([[403,468],[81,356],[-90,591],[312,614]],15,.64,1);
      arc([[810,426],[1107,532],[644,702],[176,693]],20,.75);
      arc([[561,627],[52,685],[-10,803],[120,854]],16,.86,1);
      arc([[328,809],[82,945],[891,986],[351,1091]],18,.75,1);
      arc([[633,1007],[6,1083],[293,1095],[468,1221]],13,.84,1);
      arc([[389,1326],[288,1188],[764,1131],[540,1246]],13,.87);
      flush(t);
    },
    front(t: number, pose: ReturnType<typeof dance>, accent: number) {
      const [x,y] = pose.frames.spine.at(327,529);
      arc([[x-20,y-94],[x-170,y+11],[x+387,y+45],[x+185,y-12]],8,.49);
      arc([[415,928],[154,813],[484,730],[683,648]],8,.78);
      arc([[408,854],[841,1011],[204,996],[263,1110]],15,.83);
      arc([[290,1177],[195,998],[675,1036],[533,938]],8,.6);
      strip(u=>tail(t-.45*(1-u)),22,1+accent*.4,0,true);
      strip(u=>tail(t-.31*(1-u)),7,.7,.57,true);
      flush(t);
    },
    dispose() {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buffer);
    },
  };
}
