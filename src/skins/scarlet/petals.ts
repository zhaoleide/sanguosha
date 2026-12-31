// Draw the distant petals before the figure and the near petals after it.
// Integer revolutions and off-screen wrap points keep the nine-second loop seamless.
export const petalVertex = `#version 300 es
precision highp float;
uniform float t, age, resolution;
out vec4 scatter;
out float alpha;
float random(float seed){return fract(sin(seed*87.33)*413.179);}
void main(){
  float i=float(gl_VertexID)+1.;
  float scale=random(i);
  float a=random(i+82.);
  float b=random(i+6.2);
  float depth=.25+scale*.75;
  bool dust=i>31.&&i<128.;
  bool burst=i>=128.;
  float f=fract(a+t/6.28318530718);
  vec2 p=vec2(-140.+1800.*fract(b-t/6.28318530718),
              -170.+1390.*f);
  float wind=t*3.+41.*scale;
  p+=depth*vec2(91.*sin(wind),76.*sin(wind+8.*f));
  float size=(18.+58.*scale*scale)*resolution;
  alpha=.56+.41*depth;
  if(dust){
    size=(7.+22.*a)*resolution;
    p.y=1024.-p.y;
    alpha=(.35+.35*sin(wind))*(.36+.62*scale);
  }
  if(burst){
    float flight=clamp((age-b*.58)/2.15,0.,1.);
    vec2 velocity=vec2(1450.*(.14+a),-150.-880.*scale);
    p=vec2(345.,554.)+velocity*flight;
    p.y+=795.*flight*flight;
    p.x+=58.*sin(wind+flight*7.);
    size*=.88;
    alpha=sin(flight*3.14159);
  }
  if(!dust)alpha*=.18+.82*smoothstep(60.,160.,distance(p,vec2(734.,194.)));
  scatter=vec4(t*(2.+floor(a*4.))+43.*i,cos(5.*t+96.*b),scale,dust?1.:0.);
  gl_Position=vec4(p/vec2(768.,-512.)+vec2(-1.,1.),0.,1.);
  gl_PointSize=size;
}`;

export const petalFragment = `#version 300 es
precision highp float;
in vec4 scatter;
in float alpha;
out vec4 color;
void main(){
  vec2 d=gl_PointCoord*2.-1.;
  if(scatter.w>.5){
    float r=length(d);
    color=vec4(1.,.71+.25*exp(-10.*r),.47,alpha*(exp(-4.*r)+.95*exp(-54.*r*r)));
    return;
  }
  float c=cos(scatter.x),s=sin(scatter.x);
  d=mat2(c,s,-s,c)*d;
  float flip=scatter.y;
  d.y=(d.y+.52*d.x*d.x-.09)/(.13+.46*abs(flip));
  float r=length(vec2(1.09*d.x,d.y*(1.+.64*d.x)));
  float soft=.06+.2*smoothstep(.83,1.,scatter.z);
  vec3 rose=mix(vec3(.65,.016,.095),vec3(1.,.41,.52),clamp(.38-.38*d.y+.25*flip,0.,1.));
  rose+=vec3(.42,.4,.3)*pow(max(0.,1.-abs(r-.82)),12.);
  color=vec4(rose,alpha*(1.-smoothstep(.8-soft,.8+soft,r)));
}`;
