// GPU-generated ribbons: the strip travels along a gesture-specific path.
// Its normal, twist, depth and width vary along the path, independently
// of the camera. No sprite sheets or video frames are needed.
export const trailVertex = `#version 300 es
precision highp float;
uniform vec2 size, prop, hand, face;
uniform float side, t, power, age, stroke;
uniform int effect, shape;
out vec2 uv;
out float glow;
const float tau=6.2831853;
vec3 path(float u){
  float i=stroke;
  float a=age-.052*i;
  float phase=5.*u-4.2*a+.34*i;
  float progress=clamp(a/1.66,0.,1.);
  vec2 p;
  float z=0.;
  if(effect==0 || effect==1){
    // Swept silk and fan currents, curled around the lower body.
    float y=mix(.9,.53,power)+.065*i;
    p=size*vec2(.5+side*1.45*(u-.5),y+.144*sin(phase)+.055*cos(9.*u-2.*t));
    z=37.*sin(phase+1.);
  }else if(effect==2){
    // Ripples orbit the held object, opening into a spiral.
    float theta=tau*u+3.*a+i;
    float radius=9.+i*7.+progress*(42.+14.*i)+12.*u;
    p=prop+radius*vec2(cos(theta),.48*sin(theta)-.23*cos(theta));
    z=60.*sin(theta);
  }else if(effect==3){
    p=vec2(size.x*(1.24*u-.12),prop.y+(.5-i)*6.+16.*sin(phase*1.75)-progress*40.);
    z=38.*sin(phase*2.);
  }else if(effect==5){
    float theta=tau*u+.48*a*(i-1.);
    float radius=(.37+.041*i)*size.x*(.75+.25*progress);
    p=size*vec2(.5,.82)+radius*vec2(cos(theta),.37*sin(theta));
    z=32.*sin(theta);
  }else if(effect==6){
    // Arrow light travels from the nock towards the frame edge.
    p=mix(hand,prop,1.58)+vec2(side*size.x*(u-.76+a-.87),i*3.-6.*u);
    z=48.*u;
  }else{
    // A tapered blade arc follows the weapon side and passes the grip.
    float theta=3.22*(u-.5)+.53-1.48*(a-.73)+.07*i;
    float radius=.67*size.x+5.*i;
    p=mix(hand,prop,.24)+radius*vec2(side*(cos(theta)-.84),sin(theta));
    z=42.*cos(theta);
  }
  if(shape==6)p.y+=2.4*sin(111.*u+16.*a)+1.1*cos(273.*u-20.*a);
  return vec3(p,z);
}
void main(){
  float u=float(gl_VertexID/2)/144.;
  float v=float(gl_VertexID%2)*2.-1.;
  vec3 p=path(u);
  vec2 tangent=normalize(path(u+.001).xy-path(u-.001).xy);
  float angle=10.*u-3.*t+2.*age+stroke;
  float width=effect==0?18.:effect==4?9.:effect==1?6.:4.2;
  float taper=effect==5?1.:sin(u*3.14159);
  width*=taper/(1.+stroke*.45);
  float twist=effect==0?cos(angle):1.;
  p.xy+=vec2(-tangent.y,tangent.x)*v*width*twist;
  p.z+=width*v*sin(angle);
  float avoid=smoothstep(27.,68.,distance(p.xy,face));
  float flash=effect==4?1.-smoothstep(.98,1.55,age):1.;
  glow=avoid*taper*power*flash;
  uv=vec2(u,v);
  gl_Position=vec4((p.xy/size-.5)*vec2(2.,-2.),0.,1.-p.z/500.);
}`;

export const trailFragment = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 tint;
uniform int effect;
uniform float t, age;
in vec2 uv;
in float glow;
out vec4 color;
void main(){
  float x=abs(uv.y);
  float edge=1.-smoothstep(.0,.21,1.-x);
  float line=exp(-x*6.);
  float fold=.5+.5*sin(uv.x*31.+uv.y*8.-5.*age+sin(14.*uv.x-2.*t));
  vec3 gold=vec3(1.,.81,.4);
  if(effect==0){
    vec3 silk=tint*vec3(.94,.57,.69)*(.67+.55*fold);
    color=vec4(mix(silk,gold,edge*.87),glow*(.71+.22*edge));
  }else{
    float a=line+.32*(1.-x)+.11*fold*(1.-x*x);
    if(effect==5)a*=.44+.56*step(.18,fract(uv.x*48.));
    color=vec4(tint+line*vec3(.78,.65,.52),a*glow);
  }
}`;

export const sparkVertex = `#version 300 es
precision highp float;
uniform vec2 size, face, prop;
uniform float density, t, age, side, drift;
uniform int shape;
out vec4 info;
out float opacity;
const float tau=6.2831853;
float hash(float k){return fract(sin(k*87.33)*413.179);}
void main(){
  float id=float(gl_VertexID);
  float a=hash(id+32.), b=hash(id+8.), depth=hash(id+19.);
  bool mote=id>=30. && id<73.;
  bool burst=id>=73.;
  float speed=shape==4?4.:1.;
  float wind=2.*t+tau*b;
  float f=fract(a+drift*speed*t/tau);
  vec2 p=size*vec2(-.15+1.3*fract(b+t/tau),1.34*f-.17);
  p+=vec2(15.*sin(wind+f*6.),13.*cos(t*3.+depth*21.));
  float radius=mote?1.+depth*3.:4.+depth*9.;
  opacity=mote?.35+.29*sin(4.*t+tau*a):.36+.49*depth;
  if(burst){
    float u=clamp((age-.32-.39*b)/1.67,0.,1.);
    float angle=tau*a;
    vec2 velocity=vec2(cos(angle)-.49*side,sin(angle)-.47)*(72.+162.*depth);
    p=prop+velocity*u;
    p.y+=u*u*98.;
    radius*=.77;
    opacity=sin(u*3.14159);
  }
  if(shape==4)radius*=1.6;
  opacity*=smoothstep(14.,48.,distance(p,face));
  info=vec4(t*(2.+floor(a*4.))+43.*a,cos(5.*t+96.*b),depth,mote?1.:0.);
  gl_Position=vec4((p/size-.5)*vec2(2.,-2.),0.,1.);
  gl_PointSize=max(1.,radius*density);
}`;

export const sparkFragment = `#version 300 es
precision highp float;
precision highp int;
uniform vec3 tint;
uniform int shape;
in vec4 info;
in float opacity;
out vec4 color;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r=length(q);
  vec3 rgb=tint;
  float a;
  if(info.w>.5){
    a=exp(-5.*r)+exp(-21.*r*r);
    rgb+=.44;
  }else if(shape<=1){
    float c=cos(info.x),s=sin(info.x);
    vec2 v=mat2(c,s,-s,c)*q;
    v.y=(v.y+.39*v.x*v.x-.12)/(.27+.64*abs(info.y));
    float d=length(vec2(v.x*1.18,v.y*(shape==1?1.86:1.24+.6*v.x)));
    rgb*=.58+.53*smoothstep(-.56,.21,v.y);
    rgb+=vec3(.45,.35,.2)*pow(max(0.,1.-abs(d-.69)),9.);
    a=1.-smoothstep(.58,.92,d);
  }else if(shape==4){
    a=.67*exp(-40.*abs(q.x+.34*q.y))*(1.-abs(q.y));
  }else if(shape==5){
    a=exp(-15.*abs(r-.58))*.63+exp(-26.*dot(q+.29,q+.29));
    rgb+=.29;
  }else if(shape==7){
    a=exp(-4.6*length(vec2(q.x*1.7,q.y*.7)))*(1.-r);
    rgb+=vec3(.85,.42,.16);
  }else{
    vec2 v=abs(q);
    float star=exp(-17.*v.x-2.*v.y)+exp(-17.*v.y-2.*v.x);
    a=shape==3?exp(-5.*r*r):star+exp(-5.*r);
    rgb+=vec3(.76,.58,.4)*a;
  }
  color=vec4(rgb,a*opacity);
}`;
