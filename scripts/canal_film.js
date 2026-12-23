import * as T from 'three';

// Capture linear radiance, including direct light, lanterns and reflected sky,
// once while loading. The BRDF convolution is shared across all roughness levels.
export function captureTown(r,world){
  const cube=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,minFilter:T.LinearFilter});
  const camera=new T.CubeCamera(.15,210,cube),filter=new T.PMREMGenerator(r);
  const previous=r.getRenderTarget(),auto=r.autoClear;
  const rain=world.getObjectByName('canal-drizzle'),glow=world.getObjectByName('canal-halos');
  try{
    r.autoClear=true;rain.visible=glow.visible=false;
    camera.position.set(3.4,2.82,6.5);camera.update(r,world);
    const result=filter.fromCubemap(cube.texture);
    result.texture.name='canal-dusk-hdri';
    return result;
  }finally{
    r.autoClear=auto;r.setRenderTarget(previous);rain.visible=glow.visible=true;
    cube.dispose();filter.dispose();
  }
}

const vertex=`varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const common=`varying vec2 st;
uniform sampler2D image,depthMap,vectors;
uniform vec2 px,jitter,planes;
uniform float quality;
uniform mat4 reproject;
float depthAt(vec2 q){
  float d=texture2D(depthMap,q).x;
  return planes.x/(1.-d*(1.-planes.x/planes.y));
}
// Static reconstruction also covers terrain, water, sky and all scenery.
// Moving surfaces override it only where their linear depth matches.
vec3 prior(vec2 uv,float z){
  vec4 prev=reproject*vec4(uv*2.-1.,texture2D(depthMap,uv).x*2.-1.,1.);
  vec3 old=vec3(.5+.5*prev.xy/max(.0001,prev.w),z*prev.w);
  vec4 motion=texture2D(vectors,uv);
  if(motion.z>0.&&abs(motion.z-z)<.009+.001*z)old=motion.xyw;
  return old;
}
vec3 colorAt(vec2 q){return texture2D(image,q).rgb;}
float peak(vec3 c){return max(c.r,max(c.g,c.b));}
`;

const resolve=common+`
uniform sampler2D history;
uniform float valid,focal;
float tap(vec2 offset,float z,float radius){
  float a=depthAt(st+offset),b=depthAt(st-offset);
  float delta=z-min(a,b)-max(0.,max(a,b)-z);
  return smoothstep(.004,.46*radius,delta)*(1.-smoothstep(radius,2.7*radius,delta));
}
void main(){
  float z=depthAt(st);
  vec3 center=colorAt(st);
  vec3 a=colorAt(st+vec2(px.x,0.)),b=colorAt(st-vec2(px.x,0.));
  vec3 c=colorAt(st+vec2(0.,px.y)),d=colorAt(st-vec2(0.,px.y));
  vec3 lo=min(center,min(min(a,b),min(c,d)));
  vec3 hi=max(center,max(max(a,b),max(c,d)));
  if(z<50.){
    vec2 span=px*clamp(.102*focal/z,1.4,16.);
    float occ=tap(vec2(span.x,0.),z,.135)+tap(vec2(0.,span.y),z,.135);
    if(quality>.5)occ+=tap(span*1.48,z,.25)+tap(vec2(-span.x,span.y)*1.48,z,.25);
    center*=1.-min(.34,occ*.113)*(1.-smoothstep(19.,50.,z));
  }
  vec3 prev=prior(st,z);
  vec2 q=prev.xy;
  if(valid>.5&&prev.z>0.&&all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){
    vec4 last=texture2D(history,q);
    float speed=length((st-q)/px-jitter);
    float visible=1.-smoothstep(.017+.008*z,.08+.04*z,abs(prev.z-last.a));
    visible=max(visible,1.-smoothstep(.04,.62,speed));
    float change=abs(peak(center)-peak(last.rgb));
    float reactive=smoothstep(.18,1.19,change)*smoothstep(.5,1.56,peak(hi));
    vec3 margin=(hi-lo)*.052+.005;
    vec3 clipped=clamp(last.rgb,min(center,lo)-margin,hi+margin);
    float weight=mix(.845,.49,smoothstep(.5,15.,speed))*visible*(1.-reactive);
    center=mix(center,clipped,weight);
  }
  gl_FragColor=vec4(center,z);
}`;

const bloom=common+`
vec3 lightAt(vec2 q){
  vec3 c=colorAt(q);
  return min(c,vec3(5.))*smoothstep(.52,1.55,peak(c));
}
void main(){
  vec2 d=px*1.13;
  vec3 v=lightAt(st+d)+lightAt(st-d)+lightAt(st+vec2(d.x,-d.y))+lightAt(st+vec2(-d.x,d.y));
  gl_FragColor=vec4(.25*v,1.);
}`;

const grade=common+`
uniform sampler2D halo;
uniform float shutter;
vec3 glow(vec2 d){
  return texture2D(halo,st+d).rgb+texture2D(halo,st-d).rgb
    +texture2D(halo,st+vec2(d.x,-d.y)).rgb+texture2D(halo,st+vec2(-d.x,d.y)).rgb;
}
void main(){
  vec4 now=texture2D(image,st);
  float z=now.a;
  vec3 col=now.rgb;
  vec2 centered=st-.5;
  float peripheral=smoothstep(.026,.235,length(centered));
  vec2 travel=((st-prior(st,z).xy)/px-jitter)*shutter;
  float speed=length(travel);
  travel*=min(1.,6./max(speed,.001))*peripheral;
  // Far-field circle of confusion and short virtual shutter. Reject crossings
  // at material depth edges so the skyline never bleeds into a player.
  float coc=(.43+.42*quality)*smoothstep(23.,70.,z)*peripheral;
  if(quality>.5&&(length(travel)>.38||coc>.19)){
    float weight=1.;
    for(int i=0;i<4;i++){
      float k=float(i);
      vec2 axis=vec2(cos(k*1.570796),sin(k*1.570796));
      vec4 v=texture2D(image,st+px*(axis*coc+travel*(k-1.5)*.31));
      float w=1.-smoothstep(.025*z+.04,.096*z+.1,abs(v.a-z));
      col+=w*v.rgb;weight+=w;
    }
    col/=weight;
  }
  vec3 light=glow(px*4.3)*.014+glow(px*10.5)*.008;
  if(quality>1.5)light+=glow(px*18.)*.004;
  col+=light;
  float haze=(1.-exp(-z*.009))*smoothstep(9.,68.,z);
  col=mix(col,vec3(.244,.357,.49),.30*haze);
  col*=1.-.25*dot(centered,centered);
  gl_FragColor=vec4(max(col,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const velocityVertex=`
uniform mat4 previous;
varying vec4 priorClip;
#include <skinning_pars_vertex>
#ifdef USE_SKINNING
  uniform mat4 lastBones[16];
#endif
void main(){
  vec3 transformed=position;
  #include <skinbase_vertex>
  #include <skinning_vertex>
  #ifdef USE_SKINNING
    vec4 p=bindMatrix*vec4(position,1.);
    vec4 before=lastBones[int(skinIndex.x)]*p*skinWeight.x+lastBones[int(skinIndex.y)]*p*skinWeight.y+
      lastBones[int(skinIndex.z)]*p*skinWeight.z+lastBones[int(skinIndex.w)]*p*skinWeight.w;
    priorClip=previous*before;
  #else
    priorClip=previous*vec4(position,1.);
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
}`;
const velocityFragment=`varying vec4 priorClip;
void main(){
  gl_FragColor=vec4(.5+.5*priorClip.xy/max(.001,priorClip.w),1./gl_FragCoord.w,priorClip.w);
}`;

function proxy(source){
  const previous=new T.Matrix4(),lastBones=new Float32Array(256);
  const mat=new T.ShaderMaterial({vertexShader:velocityVertex,fragmentShader:velocityFragment,
    uniforms:{previous:{value:previous},lastBones:{value:lastBones}},side:source.material.side});
  const geo=source.geometry;
  const mesh=source.isSkinnedMesh?new T.SkinnedMesh(geo,mat):new T.Mesh(geo,mat);
  if(source.isSkinnedMesh){
    mesh.skeleton=source.skeleton;mesh.bindMatrix.copy(source.bindMatrix);mesh.boundingSphere=source.boundingSphere;
    mesh.onBeforeRender=source.onBeforeRender;mesh.onAfterRender=source.onAfterRender;
  }
  mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false;
  function save(vp){
    previous.multiplyMatrices(vp,source.matrixWorld);
    if(source.isSkinnedMesh){
      previous.multiply(source.bindMatrixInverse);
      lastBones.set(source.skeleton.boneMatrices.subarray(0,256));
    }
  }
  return {mesh,save,frame:-1};
}

const samples=[[0,-.167],[-.25,.167],[.25,-.389],[-.375,-.056],[.125,.278],[-.125,-.278],[.375,.056],[-.4375,.389]];
function target(w,h,depthBuffer=false){
  return new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer,generateMipmaps:false});
}

export function canalFilm(quality){
  const u={};
  for(const name of ['image','depthMap','history','halo','vectors'])u[name]={value:null};
  for(const name of ['valid','shutter','quality','focal'])u[name]={value:0};
  for(const name of ['px','jitter','planes'])u[name]={value:new T.Vector2()};
  u.reproject={value:new T.Matrix4()};
  const pass=(name,fragmentShader,toneMapped=false)=>new T.ShaderMaterial({
    name,fragmentShader,vertexShader:vertex,uniforms:u,depthTest:false,depthWrite:false,toneMapped,blending:T.NoBlending});
  const temporal=pass('town TAA + contact',resolve),bright=pass('town bloom',bloom),display=pass('town grade',grade,true);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),temporal),flat=new T.Camera();
  quad.frustumCulled=false;
  const base=new T.Matrix4(),vp=new T.Matrix4(),old=new T.Matrix4(),inv=new T.Matrix4();
  const bounds=new T.Vector4(),eye=new T.Vector3(),clear=new T.Color(),moving=new T.Scene();
  const proxies=new WeakMap(),visible=[];
  const facing=new T.Quaternion();
  let buffers=null,age=0,frame=0,fov=0,probe=null;
  function prepare(r,scene,map){
    quality.hdr=r.capabilities.isWebGL2&&r.extensions.has('EXT_color_buffer_float')&&!quality.recovery;
    if(!quality.hdr)return;
    quality.type=T.HalfFloatType;
    if(!probe)probe=captureTown(r,scene);
    scene.environment=map.environment=probe.texture;
  }
  function release(){
    if(buffers)for(const rt of Object.values(buffers))rt.dispose();
    buffers=null;age=0;
    for(const k of ['image','history','halo','vectors','depthMap'])u[k].value=null;
    moving.clear();visible.length=0;
  }
  function ensure(w,h){
    if(buffers&&buffers.beauty.width===w&&buffers.beauty.height===h)return;
    release();
    const beauty=target(w,h,true);
    beauty.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);
    buffers={beauty,vectors:target(w,h,true),a:target(w,h),b:target(w,h),halo:target(Math.ceil(w/4),Math.ceil(h/4))};
    u.depthMap.value=beauty.depthTexture;u.px.value.set(1/w,1/h);
  }
  function track(o){
    if(!o.isMesh||o.isInstancedMesh||o.material.transparent||Array.isArray(o.material))return;
    let item=proxies.get(o);
    if(!item||item.mesh.geometry!==o.geometry){item?.mesh.material.dispose();item=proxy(o);proxies.set(o,item)}
    const mesh=item.mesh;
    mesh.matrixWorld.copy(o.matrixWorld);
    if(o.isSkinnedMesh)mesh.bindMatrixInverse.copy(o.bindMatrixInverse);
    if(!age||item.frame!==frame-1)item.save(vp);
    moving.add(mesh);
    mesh.visible=true;visible.push(item);
  }
  function render(r,world,cam,dt,paused,red,blue,items,grenades){
    if(!quality.hdr||r.getRenderTarget())return r.render(world,cam);
    r.getCurrentViewport(bounds);
    const w=Math.floor(bounds.z),h=Math.floor(bounds.w);
    if(!w||!h)return;
    ensure(w,h);
    if(dt>.2||paused||fov!==cam.fov||eye.distanceToSquared(cam.position)>9||Math.abs(facing.dot(cam.quaternion))<.967)age=0;
    const {beauty,vectors,a,b,halo}=buffers,write=frame%2?a:b,read=frame%2?b:a;
    const sample=samples[age%8],alpha=r.getClearAlpha();
    r.getClearColor(clear);base.copy(cam.projectionMatrix);cam.updateMatrixWorld();
    u.jitter.value.fromArray(sample);u.planes.value.set(cam.near,cam.far);
    cam.projectionMatrix.elements[8]-=2*sample[0]/w;
    cam.projectionMatrix.elements[9]-=2*sample[1]/h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    inv.copy(vp).invert();u.reproject.value.multiplyMatrices(age?old:vp,inv);
    u.focal.value=h*base.elements[5]*.5;u.quality.value=quality.level;
    u.valid.value=age?1:0;
    u.shutter.value=age&&!paused&&dt>0?Math.min(.38,.0035/dt):0;
    function draw(material,dest){
      r.setRenderTarget(dest);quad.material=material;r.render(quad,flat);
    }
    try{
      r.setRenderTarget(beauty);r.clear();r.render(world,cam);
      moving.clear();
      visible.length=0;
      for(const manager of [red,blue]){
        for(const e of manager.enemies)e.group.traverseVisible(track);
        for(const e of manager.corpses)e.group.traverseVisible(track);
      }
      for(const item of items)item.root.traverseVisible(track);
      for(const grenade of grenades)grenade.mesh.traverseVisible(track);
      r.setRenderTarget(vectors);r.setClearColor(0,0);r.clear();r.render(moving,cam);
      old.multiplyMatrices(base,cam.matrixWorldInverse);
      for(const it of visible){it.save(old);it.frame=frame}
      u.image.value=beauty.texture;u.vectors.value=vectors.texture;u.history.value=read.texture;
      draw(temporal,write);u.image.value=write.texture;
      draw(bright,halo);u.halo.value=halo.texture;
      draw(display,null);
      facing.copy(cam.quaternion);eye.copy(cam.position);fov=cam.fov;age++;frame++;
    }finally{
      r.setClearColor(clear,alpha);r.setRenderTarget(null);
      cam.projectionMatrix.copy(base);cam.projectionMatrixInverse.copy(base).invert();
    }
  }
  return {prepare,render,release,stats:()=>({...quality,frame,age,moving:visible.length,
    hdrName:probe?.texture.name,size:buffers?[buffers.a.width,buffers.a.height]:null})};
}
