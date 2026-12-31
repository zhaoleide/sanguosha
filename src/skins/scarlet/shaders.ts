// Coarse grid for the water, a skinned surface for the dancer and parametric
// strips for floating silk. All three share the same perspective camera.
export const vertex = `#version 300 es
precision highp float;
precision highp int;
in vec2 grid;
uniform int layer;
uniform float t, flourish, gust, sweep, lean;
out vec2 uv;
out float light;
out float opacity;
const vec2 size = vec2(1536.,1024.);
const vec2 center = vec2(768.,512.);
mat2 rot(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
void bend(inout vec2 p,vec2 joint,float angle,float weight){
  p+=weight*(rot(angle)*(p-joint)+joint-p);
}

vec3 dancer(vec2 q){
  float x=q.x, y=q.y;
  vec3 p=vec3(q,0.);
  float idle=1.-.76*max(0.,sweep);
  float breath=sin(2.*t-.3);
  float head=(1.-smoothstep(279.,345.,y))* (1.-smoothstep(730.,796.,x)*(1.-smoothstep(68.,98.,y)));
  float hair=(1.-smoothstep(260.,622.,x))*(1.-smoothstep(430.,524.,y));
  float arm=(1.-smoothstep(666.,775.,x))*smoothstep(444.,533.,y);
  float train=smoothstep(1020.,1510.,x)*smoothstep(654.,814.,y)*(1.-smoothstep(813.,1018.,y));
  float chest=(1.-smoothstep(402.,680.,y))*smoothstep(279.,380.,y);
  float shoulder=1.-smoothstep(520.,807.,y);
  float sleeve=(1.-smoothstep(310.,490.,x))*smoothstep(492.,606.,y)*(1.-smoothstep(729.,940.,y));

  // Delay motion down the length of the hair and the silk train.
  float wave=sin(3.*t+x*.010+y*.006);
  p.y+=hair*(39.*wave+17.*sin(2.*t+x*.017)-89.*gust);
  p.x+=hair*13.*sin(3.*t+x*.006);
  p.z+=hair*(62.*wave-50.);
  p.y+=train*(28.*sin(3.*t-x*.013)+39.*cos(2.*t-x*.008)-87.*gust);
  p.z+=train*43.*sin(3.*t-x*.009);
  p.y+=sleeve*(20.*cos(3.*t-x*.012)-36.*gust);
  // A short chain lags behind the hair ornament.
  float chain=(1.-smoothstep(26.,68.,abs(x-548.)))*smoothstep(194.,294.,y)*(1.-smoothstep(363.,406.,y));
  bend(p.xy,vec2(557.,174.),.086*sin(4.*t-.7)+.21*gust-.11*lean,chain);
  float earring=(1.-smoothstep(12.,24.,abs(x-667.)))*smoothstep(260.,290.,y)*(1.-smoothstep(333.,354.,y));
  bend(p.xy,vec2(666.,262.),.15*sin(t*4.+.5)+.3*gust-.14*lean,earring);
  // Articulated wrist, elbow and shoulder, with the gripped silk following the hand.
  float reach=smoothstep(389.,502.,y)*(1.-smoothstep(674.,752.,x))*(1.-smoothstep(633.,902.,y));
  bend(p.xy,vec2(452.,580.),.08*idle*cos(3.*t)+.19*sweep,reach*(1.-smoothstep(393.,500.,x)));
  bend(p.xy,vec2(617.,539.),.116*idle*sin(2.*t-.45)+.205*sweep,arm*(1.-smoothstep(521.,643.,x))*(1.-smoothstep(633.,902.,y)));
  bend(p.xy,vec2(739.,396.),.08*idle*sin(2.*t)+.298*sweep,reach);
  p.z+=reach*(27.*cos(2.*t)+70.*sweep);
  float high=smoothstep(735.,796.,x)*(1.-smoothstep(95.,136.,y));
  bend(p.xy,vec2(895.,34.),.17*idle*sin(2.*t+1.)+.33*sweep,high*smoothstep(860.,938.,x));
  bend(p.xy,vec2(750.,75.),.08*idle*sin(t+.3)+.252*sweep,high);
  // Neck, shoulders and waist. The face follows a rounded volume when turning.
  float turn=.12*sin(t-.65)-.21*lean;
  float cheek=max(0.,1.-dot((q-vec2(741.,209.))/vec2(97.,118.),(q-vec2(741.,209.))/vec2(97.,118.)));
  p.z+=head*(cheek*44.-(x-738.)*turn);
  p.x+=head*(17.+cheek*40.)*turn;
  bend(p.xy,vec2(732.,304.),.072*sin(t-.5)+.029*sin(2.*t)+lean*.205,head);
  p.y-=shoulder*(8.*breath+6.*sin(t)-16.*lean);
  p.x+=chest*4.*breath;
  p.z+=chest*9.*breath;
  bend(p.xy,vec2(904.,699.),.054*sin(t+.55)-.151*lean,1.-smoothstep(564.,815.,y));
  p.x+=9.*sin(t-.4)-18.*lean*(1.-smoothstep(730.,1000.,y));
  // Keep cropped fabric and hair extending off the edges on the backswing.
  if(p.x>x) p.x=mix(x,p.x,smoothstep(0.,270.,x));
  if(p.x<x) p.x=mix(p.x,x,smoothstep(1290.,1536.,x));
  if(p.y>y) p.y=mix(y,p.y,smoothstep(0.,140.,y)*(1.-high)+high);
  light=1.+.047*hair*wave+.045*train*wave+.04*breath*chest+.085*flourish;
  return p;
}

// Parametric fabric: travel along the stream, then twist each cross-section
// around its tangent. The two edges exchange depth at every fold.
vec3 curve(float u){
  if(layer==1){
    float a=u*4.64-1.41;
    float w=3.*t-11.*u;
    vec3 loop=vec3(820.+(483.+44.*sin(w)+83.*gust)*cos(a),
      404.+(322.+48.*sin(2.*t-9.*u))*sin(a)+53.*sin(w)-gust*99.,
      104.*sin(w)-110.);
    vec3 hand = dancer(vec2(974.,49.));
    if(u>.81)return mix(loop,dancer(vec2(346.,616.)),smoothstep(.81,1.,u));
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
  vec3 p;
  if(layer==0){
    p=vec3(grid*size,0.);
  }else if(layer==4){
    p=dancer(grid*size);
  }else{
    p=silk(grid);
  }
  float distanceToCamera=1.-p.z/2300.;
  float zoom=layer==0?1.036:1.065+.014*cos(t)+.054*flourish;
  vec2 pan=vec2(9.*sin(t),4.*cos(2.*t))*(layer==0?.65:1.);
  vec2 coord=((p.xy-center)*zoom+pan)/size*vec2(2.,-2.);
  gl_Position=vec4(coord,0.,distanceToCamera);
}`;

export const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform int layer;
uniform sampler2D art, lid;
uniform float t, blink;
in vec2 uv;
in float light;
in float opacity;
out vec4 color;
vec3 shine(vec2 at,float phase){
  vec2 d=(uv*vec2(1536.,1024.)-at)*.075;
  float pulse=pow(.5+.5*cos(t*4.+phase),18.);
  d=abs(d);
  float glow=.85*exp(-3.*length(d))+
    .64*(exp(-18.*d.x-1.7*d.y)+exp(-1.9*d.x-21.*d.y));
  return vec3(1.,.84,.49)*pulse*glow;
}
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
  }else if(layer==4){
    color=texture(art,uv);
    vec2 eye=(uv*vec2(1536.,1024.)-vec2(695.,182.))/vec2(120.,56.);
    if(blink>0. && all(greaterThan(eye,vec2(0.))) && all(lessThan(eye,vec2(1.)))){
      vec4 lashes=texture(lid,eye);
      color.rgb=mix(color.rgb,lashes.rgb,lashes.a*min(1.,blink*4.));
    }
    color.rgb*=light;
    color.rgb+=shine(vec2(666.,291.),1.)+shine(vec2(563.,212.),2.4)
      +shine(vec2(741.,446.),4.4)+shine(vec2(482.,558.),.2)
      +shine(vec2(869.,711.),2.)+shine(vec2(967.,512.),5.5)
      +shine(vec2(604.,166.),3.3)+shine(vec2(763.,171.),.45);
  }else{
    color=texture(art,uv);
    color.a=opacity*(.54+.33*color.r+.28*color.g);
    color.rgb*=light*vec3(1.18,1.1,1.25);
    color.rgb+=vec3(.31,.19,.11)*smoothstep(.95,1.,abs(2.*uv.y-1.));
  }
}`;
