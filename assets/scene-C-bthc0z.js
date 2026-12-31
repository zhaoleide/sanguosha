import{l as D,r as E,b as q,p as L,a as A}from"./scene-iKJn3bno.js";import"./index-Cs0iZyk_.js";const I=`
M0 407 Q24 358 99 315 L37 307 Q86 269 171 298 Q151 276 74 277
Q135 257 197 303 Q229 320 281 311 Q355 326 387 290
Q426 267 470 276 Q482 243 506 218 L512 202
Q487 210 495 193 L473 181 485 170 474 169 486 155 481 139
L489 129 472 124 480 115 491 110 480 92 497 88 499 65 521 75
Q484 27 566 0 L681 0 705 11 708 0 723 13 741 42 748 54
Q788 30 868 12 L875 3 892 5 906 1 922 3
Q953 13 969 28 L1003 44 1048 72 Q1049 77 1008 62
L1022 84 Q1022 91 996 63 L1010 103 Q1004 116 980 73 L972 65
Q983 91 981 96 Q976 104 963 70 L913 49 875 58 787 88
Q821 102 826 170 L813 158 802 191
Q817 222 794 273 Q796 305 771 297 L780 315
Q896 362 917 365 C1009 384 1040 435 1015 498
Q1017 516 1024 556 Q1032 595 1004 656 Q993 694 981 750
L1044 771 Q1131 780 1230 776 C1402 766 1451 722 1536 704 L1536 1024 H0
V588 Q105 527 198 554 C291 402 414 502 495 534
Q565 501 605 498 L674 433 697 379
Q563 485 431 479 Q333 437 277 448 Q125 475 77 462 Q26 456 0 428 Z`,U=["M0 374 Q16 289 140 294 C170 301 203 360 378 373 Q260 411 178 352 Q24 282 0 374","M147 291 C110 145 272 135 442 277 C311 188 160 168 166 276 C193 323 291 298 338 318 L197 378 Z","M180 304 Q119 164 281 183 C165 181 149 253 180 304","M229 308 Q200 172 368 223 Q268 197 261 309 L323 336 Z","M323 207 Q392 208 464 291 Q332 189 268 279 L254 309 Q228 242 323 207","M410 275 L431 219 428 262 444 280 Z","M511 200 Q429 216 473 276 L527 238 Z","M487 105 Q446 103 458 67 Q465 52 492 61 Q444 54 472 98 Z","M510 84 Q476 35 475 96 L512 131 Z","M485 94 Q438 96 439 140 Q433 121 485 115 Z","M501 143 Q463 141 458 172 L501 169 Z","M740 98 Q865 119 790 259 Q888 134 756 98","M685 379 L711 358 701 402 669 438 644 453 Z","M708 354 Q684 408 667 439 L633 456 680 367 Z","M702 369 L671 435 650 443 Q653 428 688 386 Z","M590 436 Q405 521 286 455 Q436 535 584 449","M72 427 Q142 510 294 442 Q171 517 72 427","M684 378 Q621 476 571 492 Q650 459 661 438 Z","M242 417 C104 481 108 298 234 302 Q38 284 9 400 Q39 336 147 341 Q72 495 242 417"];function _(s){const o=document.createElement("canvas");o.width=1536,o.height=1024;const e=o.getContext("2d");e.fill(new Path2D(I));for(const t of U)e.fill(new Path2D(t));e.globalCompositeOperation="destination-out",e.fill(new Path2D(`M386 628 Q424 615 454 608 L514 597 Q605 587 633 565 L742 477
    Q804 528 843 587 L859 591 826 647 775 685 746 688 712 719 649 752 643 785
    Q606 796 510 761 C448 731 427 673 375 628 Z`)),e.fill(new Path2D("M299 700 Q341 742 496 755 Q442 749 401 812 Q350 825 330 883 Q303 807 299 700 Z")),e.fill(new Path2D("M15 417 Q29 354 75 346 Q28 432 118 469 L42 452 Z")),e.globalCompositeOperation="source-in",e.drawImage(s,0,0,o.width,o.height),e.globalCompositeOperation="destination-over";for(let t=0;t<11;t++)e.lineWidth=t%3===0?.7:1.3,e.strokeStyle=t%3===0?"#ffc68eab":"#271218ce",e.beginPath(),e.moveTo(556,213+70*Math.sin(t*3)),e.bezierCurveTo(413,394-t*12,214,28+t*22,36+t*10,304+31*Math.cos(t)),e.stroke();return o}function O(s){const o=document.createElement("canvas");o.width=480,o.height=224;const e=o.getContext("2d");e.scale(4,4);function t(h,d,g,l,p){e.save(),e.translate(h,d),e.rotate(l),e.scale(g/46,p?.87:1);const c=e.createLinearGradient(0,-13,0,7);c.addColorStop(0,"rgba(181,83,72,0)"),c.addColorStop(.44,p?"#ad5848":"#bc655a"),c.addColorStop(.85,"#de8778"),c.addColorStop(1,"#aa5149");const r=-10+s*22;e.beginPath(),e.moveTo(9,-13),e.lineTo(33,-13),e.lineTo(47,1),e.bezierCurveTo(37,r,15,r,-2,0),e.fillStyle=c,e.fill(),e.beginPath(),e.moveTo(-4,-1),e.bezierCurveTo(14,r+2,33,r+2,47,1),e.bezierCurveTo(31,r-2,14,r-2,-4,-1),e.fillStyle="#361014",e.fill();for(let i=0;i<7;i++){const a=.08+i*.042,n=p?1-a:a,f=46*n,u=3*n*(1-n)*r;e.beginPath(),e.moveTo(f+1,u),e.quadraticCurveTo(f,u+2,f+(p?5:-5),u+5*s-2),e.lineTo(f-1,u),e.fill()}e.restore()}return t(9,35,45,-.126,!1),t(85,18,25,-.825,!0),o}const j=`#version 300 es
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
}`,N=`#version 300 es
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
}`,R=`#version 300 es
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
}`,V=`#version 300 es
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
}`,X="./assets/skins/diaochan/";function H(){return Promise.all(["moon","silk","5"].map(s=>D(X+s+".webp")))}function K(s,o){const{gl:e,link:t,texture:h,surface:d,dispose:g}=E(s),l=t(j,N),p=e.getUniformLocation(l,"t"),c=e.getUniformLocation(l,"age"),r=e.getUniformLocation(l,"resolution"),i=t(R,V);e.useProgram(i);const a=m=>e.getUniformLocation(i,m),n={t:a("t"),blink:a("blink"),flourish:a("flourish"),gust:a("gust"),sweep:a("sweep"),lean:a("lean")};e.uniform1i(a("lid"),1);const f=h(o[0]),u=h(o[1],!0),T=h(_(o[2])),M=Array.from({length:9},(m,v)=>h(O(v/8))),k=d(i,1,1,f),y=d(i,160,28,u),C=d(i,192,128,T);function z(m,v=1/0){const x=m%L,w=x*2*Math.PI/L,b=q(x),{flourish:Q,sweep:P,lean:Z,gust:S}=A(v);e.useProgram(l),e.uniform1f(p,w),e.uniform1f(c,Math.min(v,3)),e.uniform1f(r,s.width/1536),e.useProgram(i),e.viewport(0,0,s.width,s.height),e.uniform1f(n.t,w),e.uniform1f(n.blink,b),e.uniform1f(n.flourish,Q),e.uniform1f(n.gust,S),e.uniform1f(n.sweep,P),e.uniform1f(n.lean,Z),e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,M[Math.round(b*8)]),e.activeTexture(e.TEXTURE0),k(0),y(1),y(2),e.useProgram(l),e.drawArrays(e.POINTS,0,16),e.useProgram(i),C(4),Q>0&&y(3),e.useProgram(l),e.drawArrays(e.POINTS,16,v<2.74?153:111)}return{draw:z,dispose:g}}export{K as createScene,H as loadScene};
