export const vertex = (count: number) => `#version 300 es
precision highp float;
layout(location=0) in vec2 point;
layout(location=1) in vec2 atlas;
layout(location=2) in vec4 weights;
layout(location=3) in vec4 cloth;
layout(location=4) in vec4 seam;
layout(std140) uniform Skeleton { mat3 joints[${count}]; };
uniform vec2 size;
out vec2 uv,mask;
out float illumination;
flat out int pass;
void main(){
  pass=int(weights.w);
  // Rigid parts use the spare cloth slot for the source rim of a cropped edge.
  uv=(pass==2?point+cloth.xy:point)/size;
  mask=atlas;
  vec2 pixel=point;
  illumination=1.;
  if (pass!=0) {
    mat3 a=joints[int(weights.x)],b=joints[int(weights.y)];
    mat3 joint=a*(1.-weights.z)+b*weights.z;
    if (cloth.w>0.) {
      mat3 left=joints[int(cloth.x)],right=joints[int(cloth.y)];
      mat3 panel=left*(1.-cloth.z)+right*cloth.z;
      mat3 next=joints[int(seam.x)]*(1.-seam.z)+joints[int(seam.y)]*seam.z;
      joint=joint*(1.-cloth.w-seam.w)+panel*cloth.w+next*seam.w;
    }
    vec3 p=joint*vec3(point,1.);
    vec3 n=normalize(cross(joint[0],joint[1]));
    illumination=clamp(.94+.06*n.z+dot(n.xy,vec2(-.13,-.15)),.83,1.13);
    pixel=p.xy;
    // Body vertices use this attribute for the two crop weights. Only
    // detached pieces need explicit mask coordinates in the atlas.
    if (pass==1) pixel=mix(point,pixel,atlas);
  }
  gl_Position=vec4((pixel/size-.5)*vec2(2.,-2.),0.,1.);
}`;

export const surface = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D painting,materials;
uniform vec2 size;
uniform vec4 eyeL,eyeR;
uniform float blink;
in vec2 uv,mask;
in float illumination;
flat in int pass;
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
  vec3 brow=textureLod(painting,(eye.xy+p.x*axis-.28*v)/size,1.).rgb;
  vec3 cheek=textureLod(painting,(eye.xy+p.x*axis+.37*v)/size,1.).rgb;
  vec3 skin=mix(brow,cheek,.55)*vec3(.97,.85,.83);
  vec3 lash=vec3(.117,.051,.047);
  vec3 closed=mix(mix(pigment,skin,mask),lash,ink*min(1.,4.*arch));
  return mix(pigment,closed,smoothstep(.0,.5,blink));
}

`;

export const painting = (face: string) => `
void main(){
  vec3 ink=texture(painting,uv).rgb;
  vec2 texel=1./vec2(textureSize(materials,0));
  if (pass==2) {
    float alpha=texture(materials,mask).a;
    color=vec4(ink*illumination,alpha);
    return;
  }
  vec2 at=clamp(uv*size,vec2(.5),size-.5);
  vec3 control=textureLod(materials,at*texel,0.).rgb;
  vec2 samplePoint=at+vec2(size.x*float(pass+1),0.);
  vec3 fill=textureLod(materials,samplePoint*texel,0.).rgb;
  if(pass==0) {
    color=vec4(mix(ink,fill,control.r),1.);
    return;
  }
  ${face}
  color=vec4(mix(ink,fill,control.g)*illumination,control.b);
}`;

export const fragment =
  surface +
  painting(`
  if(blink>.002) {
    ink=closeLid(ink,eyeL);
    ink=closeLid(ink,eyeR);
  }`);
