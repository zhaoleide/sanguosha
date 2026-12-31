// The hero and occluded scenery use separate depth planes. Coordinates and
// joint radii are in the same space as the per-illustration pose data.
export const joints = `#version 300 es
precision highp float;
uniform int layer;
uniform vec2 size, face, waist, shoulder, hand, prop, tail;
uniform vec4 action; // shoulder rotation, wrist rotation, lift, extension
uniform vec4 body;   // waist rotation, head rotation, nod, wind
uniform float radius, t, power, side;

mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec2 bend(vec2 p,vec2 pivot,float a,float w){
  return mix(p,pivot+rot(a)*(p-pivot),w);
}
float joint(vec2 q,vec2 a,vec2 b,float r){
  vec2 d=b-a;
  float u=clamp(dot(q-a,d)/max(1.,dot(d,d)),0.,1.);
  return 1.-smoothstep(.34,1.,length(q-a-u*d)/r);
}

vec4 projectArt(vec2 grid, out float light){
  vec2 q=grid*size;
  float r=radius;
  float breath=sin(2.*t-.45);
  // A diving or suspended figure can have its head below its hips.
  float axis=sign(waist.y-face.y);
  float shoulderLine=axis*face.y+1.65*r;
  float upper=1.-smoothstep(shoulderLine,axis*waist.y+1.24*r,axis*q.y);
  vec2 normal=(q-face)/vec2(r*1.18,r*1.53);
  float head=1.-smoothstep(.86,1.67,length(normal));
  float cheek=max(0.,1.-dot(normal,normal));
  float tool=joint(q,hand,prop,max(33.,r*2.14));
  float forearm=joint(q,shoulder,hand,max(37.,r*2.27));
  float arm=max(forearm,tool)*(1.-head);
  float wrist=tool*(1.-head);
  float trunk=joint(q,face,waist,3.35*r);
  float fabric=joint(q,tail,mix(tail,waist,.32),max(64.,3.7*r));
  fabric*=1.-max(head,arm);
  float wave=sin(3.*t+.056*q.x-.046*q.y);
  float gust=body.w;
  vec3 p=vec3(q,0.);
  p.xy+=fabric*vec2(4.8*cos(2.*t+q.y*.048)+side*gust*9.,6.2*wave-13.*gust);
  p.z+=fabric*(wave*21.+gust*37.);

  // Rotate the held prop with the wrist, then rotate the whole chain at
  // the shoulder. Extension is toward the camera rather than a planar scale.
  p.xy=bend(p.xy,hand,action.y,wrist);
  p.xy=bend(p.xy,shoulder,action.x,arm);
  float beyond=clamp(length(q-shoulder)/max(19.,distance(hand,shoulder)),.0,1.);
  float grip=arm*max(wrist,beyond);
  p.y-=grip*action.z*axis;
  p.z+=grip*action.w;
  // A reach enlarges the hand around its grip. Avoid projecting a hand
  // near the frame edge out of view or pulling the scenery along with it.
  p.xy-=(hand-.5*size)*grip*action.w*(.87/680.);
  vec2 neck=face+vec2(0.,1.32*r*axis);
  p.xy=bend(p.xy,neck,body.y,head);
  p.y+=head*body.z*r*axis;
  p.x-=head*side*cheek*r*(.032*sin(t)+.068*power);
  p.z+=head*cheek*6.;
  p.xy=bend(p.xy,waist,body.x,max(upper,max(arm,head)));
  p.y-=axis*(1.36*breath+.8*sin(t)+1.65*power)*max(head,upper);
  p.z+=trunk*(4.4*breath+12.*power);
  light=1.+.046*wave*fabric+.027*breath*upper+.084*power;

  // A reduced follow-through on the distant plane keeps fine transparent
  // edges coherent. Clamp motion at cropped edges to avoid exposing a seam.
  if(layer==0){
    p.xy=mix(q,p.xy,.39+.36*max(trunk,arm));
    p.z=0.;
  }
  vec2 edge=smoothstep(vec2(0.),vec2(.205),min(grid,1.-grid));
  // Keep the face rigid when the hair extends above the crop.
  edge.x=mix(edge.x,1.,head);
  edge.y=mix(edge.y,smoothstep(0.,1.9*r,face.y),head)*smoothstep(0.,.72*r,q.y);
  p.xy=mix(q,p.xy,edge);
  float zoom=1.031+.009*cos(t)+(layer==0?.026:.061)*power;
  vec2 pan=vec2(1.6*sin(t),.55*cos(2.*t));
  // Zoom into the gaze instead of the centre of a tall frame. Some
  // standing poses have only a few pixels above the headdress.
  float pivot=mix(face.y*.5,.41*size.y,smoothstep(18.,88.,face.y));
  pan.y+=(zoom-1.)*(.5*size.y-pivot);
  vec2 clip=((p.xy-.5*size)*zoom+pan)/size*vec2(2.,-2.);
  return vec4(clip,0.,1.-p.z*min(edge.x,edge.y)/680.);
}`;

export const figureVertex = joints + `
in vec2 grid;
out vec2 uv;
out float light;
void main(){
  uv=grid;
  gl_Position=projectArt(grid,light);
}`;

export const figureFragment = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D art, rig;
uniform float blink, t, power;
uniform vec2 size, prop, hand;
uniform vec4 eyeL, eyeR;
uniform vec3 tint;
uniform int layer;
in vec2 uv;
in float light;
out vec4 color;

// Eye coordinates are local to each eye's inner/outer corners. Paint skin
// down to a moving curved lash line, preserving the lower lid and brows.
vec3 closeLid(vec3 pigment,vec4 eye){
  vec2 axis=eye.zw-eye.xy;
  float span=length(axis);
  if(span<2.1)return pigment;
  vec2 v=vec2(-axis.y,axis.x);
  vec2 d=uv*size-eye.xy;
  vec2 p=vec2(dot(d,axis),dot(d,v))/max(1.,span*span);
  if(p.x<-.15 || p.x>1.15 || abs(p.y)>.49)return pigment;
  float arch=max(0.,1.-pow(abs(p.x-.5)*1.72,2.));
  float edge=mix(-.26,.166,blink)*arch;
  float aa=max(.032,.5/span);
  float ink=1.-smoothstep(.04,.04+aa,abs(p.y-edge));
  float mask=smoothstep(-.45,-.16,p.y)*(1.-smoothstep(edge,edge+aa,p.y));
  mask*=smoothstep(.0,.38,arch);
  vec3 brow=textureLod(art,(eye.xy+p.x*axis-.28*v)/size,1.).rgb;
  vec3 cheek=textureLod(art,(eye.xy+p.x*axis+.37*v)/size,1.).rgb;
  vec3 skin=mix(brow,cheek,.55)*vec3(.97,.85,.83);
  vec3 lash=vec3(.117,.051,.047);
  vec3 closed=mix(mix(pigment,skin,mask),lash,ink*min(1.,4.*arch));
  return mix(pigment,closed,smoothstep(.0,.5,blink));
}

void main(){
  // R = coverage. GB = signed vector to the nearest visible background
  // texel, in half-texel increments. Only revealed borders need filling.
  vec3 data=textureLod(rig,uv,0.).rgb;
  if(layer==0){
    vec2 offset=(data.gb*255.-128.)*.5;
    // Thin flyaways expose both sides of an outline. Soften the lookup
    // across its medial axis, where the nearest edge switches abruptly.
    vec2 texel=1./vec2(textureSize(rig,0));
    float dist=length(offset);
    float extend=1.+min(.66,3./max(1.,dist));
    vec2 behind=uv+offset*texel*extend;
    float lod=clamp(log2(1.+dist)*.85,0.,3.);
    vec3 base=textureLod(art,behind,lod).rgb;
    if(dist>0.){
      vec2 smoothOffset=(textureLod(rig,uv,2.).gb*255.-128.)*.5;
      float seam=smoothstep(.7,3.7,distance(smoothOffset,offset));
      base=mix(base,textureLod(art,uv+smoothOffset*texel,3.7).rgb,seam);
    }
    color=vec4(base*(.98-.16*power+.022*cos(2.*t+8.*uv.x)),1.);
    return;
  }
  vec3 rgb=texture(art,uv).rgb;
  if(blink>0.)rgb=closeLid(closeLid(rgb,eyeL),eyeR);
  vec2 at=uv*size;
  float pulse=pow(.5+.5*sin(t*3.+at.x*.084-at.y*.036),6.);
  float glint=pow(max(0.,max(rgb.r,rgb.b)-.52)*2.,4.)*pulse;
  float focus=exp(-.042*distance(at,prop))+.5*exp(-.039*distance(at,hand));
  color=vec4(rgb*light+tint*(.19*glint+focus*.25*power),data.r);
}`;
