import { surface, painting } from '../puppet/shaders';

// Only the ribbons and the lake occupy this program. Both ends of the
// long ribbon use the wrist positions from the articulated dancer.
export const vertex = `#version 300 es
precision highp float;
precision highp int;
in vec2 grid;
uniform int layer;
uniform float t, flourish, gust;
uniform vec2 high, low;
out vec2 uv;
out float light;
out float opacity;
const vec2 size = vec2(1536.,1024.);
const vec2 center = vec2(768.,512.);
// Parametric fabric: travel along the stream, then twist each cross-section
// around its tangent. The two edges exchange depth at every fold.
vec3 curve(float u){
  if(layer==1){
    float a=u*4.64-1.41;
    float w=3.*t-11.*u;
    vec3 loop=vec3(820.+(483.+44.*sin(w)+83.*gust)*cos(a),
      404.+(322.+48.*sin(2.*t-9.*u))*sin(a)+53.*sin(w)-gust*99.,
      104.*sin(w)-110.);
    vec3 hand = vec3(high,0.);
    if(u>.81)return mix(loop,vec3(low,0.),smoothstep(.81,1.,u));
    return mix(hand,loop,smoothstep(0.,.121,u));
  }
  if(layer==2){
    return vec3(-170.+u*805.,172.+113.*sin(6.5*u+2.*t)+39.*cos(11.*u-3.*t),
      -90.+86.*sin(8.*u-2.*t));
  }
  return vec3(-230.+2040.*u,1110.-495.*flourish+82.*sin(6.*u-2.*t)+109.*cos(u*4.+gust*4.6),
    156.+84.*sin(6.*u+2.*t));
}
vec3 silk(vec2 st){
  float u=st.x,v=st.y*2.-1.;
  vec3 p=curve(u);

  vec2 dir=normalize(curve(u+.001).xy-curve(u-.001).xy);
  float twist=layer==1? (9.8*u-2.*t+.67*sin(13.*u-3.*t)) : (10.*u+2.*t);
  float fold=sin(12.*v+16.*u-4.*t);
  float width=layer==1? 97.+28.*sin(10.*u-2.*t):layer==2?65.:119.;
  if(layer==1)width*=(.12+.88*smoothstep(0.,.115,u))*(1.-.9*smoothstep(.84,1.,u));
  p.xy+=vec2(-dir.y,dir.x)*width*(v*cos(twist)+.068*fold*sin(twist));
  p.z+=width*(v*sin(twist)+.08*fold*cos(twist));
  light=1.04+.25*sin(twist*2.+.4*fold)+.17*fold+.18*sin(17.*u-3.*t);
  opacity=layer==3?flourish:.85;
  opacity*=layer==2?1.-smoothstep(.83,1.,u):1.;
  uv=vec2(st.x*(layer==2?2.:3.),st.y);
  return p;
}
void main(){
  uv=grid;
  light=1.; opacity=1.;
  vec3 p=layer==0 ? vec3(grid*size,0.) : silk(grid);
  gl_Position=vec4((p.xy-center)/size*vec2(2.,-2.),0.,1.-p.z/2300.);
}`;

export const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform int layer;
uniform sampler2D art;
uniform float t;
in vec2 uv;
in float light;
in float opacity;
out vec4 color;
void main(){
  if(layer==0){
    vec2 p=uv;
    float depth=smoothstep(.447,.96,p.y);
    float wave=sin(648.*p.y+17.*p.x+5.*t)+.65*sin(420.*p.y-31.*p.x+3.*t);
    p+=depth*vec2(.006*wave,.004*sin(242.*p.y+wave+4.*t));
    color=texture(art,p);
    color.rgb*=.87+.07*sin(3.*t+14.*p.x)+.13*depth*wave;
    vec2 halo=(uv-vec2(.84,.08))*vec2(1.5,1.);
    color.rgb+=vec3(1.,.64,.39)*(.12+.05*cos(2.*t))*exp(-15.*dot(halo,halo));
  }else{
    color=texture(art,uv);
    color.a=opacity*(.54+.33*color.r+.28*color.g);
    color.rgb*=light*vec3(1.18,1.1,1.25);
    color.rgb+=vec3(.31,.19,.11)*smoothstep(.95,1.,abs(2.*uv.y-1.));
  }
}`;

export const portrait = surface + `
uniform sampler2D lid;
uniform float t;
vec3 shine(vec2 at,float phase){
  vec2 d=(uv*vec2(1536.,1024.)-at)*.075;
  float pulse=pow(.5+.5*cos(t*4.+phase),18.);
  d=abs(d);
  float glow=.85*exp(-3.*length(d))+
    .64*(exp(-18.*d.x-1.7*d.y)+exp(-1.9*d.x-21.*d.y));
  return vec3(1.,.84,.49)*pulse*glow;
}
` + painting(`
    vec2 eye=(uv*vec2(1536.,1024.)-vec2(695.,182.))/vec2(120.,56.);
    if(blink>0. && all(greaterThan(eye,vec2(0.))) && all(lessThan(eye,vec2(1.)))){
      vec4 lashes=texture(lid,eye);
      ink=mix(ink,lashes.rgb,lashes.a*min(1.,blink*4.));
    }

    ink+=shine(vec2(666.,291.),1.)+shine(vec2(563.,212.),2.4)
      +shine(vec2(741.,446.),4.4)+shine(vec2(482.,558.),.2)
      +shine(vec2(869.,711.),2.)+shine(vec2(967.,512.),5.5)
      +shine(vec2(604.,166.),3.3)+shine(vec2(763.,171.),.45);
`);
