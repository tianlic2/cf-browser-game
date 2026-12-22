import * as T from 'three';
import {palaceVisibility} from './ruins_palace_visibility.js?v=palace-2';

// Only the underground gallery has a polished floor. The court has no mirror pass.
// There are no screen effects, shadows or recursive reflectors in this pass.
const stoneY=-16.2;
const appearance={
  red:[.122,.019,.009],wood:[.089,.041,.024],dark:[.021,.014,.01],
  teal:[.021,.076,.07],brick:[.051,.041,.032],stone:[.274,.246,.195],
  bronze:[.22,.122,.039],gold:[.73,.462,.172],paving:[.122,.12,.112],
  lamp:[14.8,5.4,1.28],jade:[.62,5.41,4.82]
};
function proxyMaterial(key,field){
  const light=key==='lamp'||key==='jade';
  return new T.ShaderMaterial({
    name:'palace-transfer-'+key,side:T.DoubleSide,vertexColors:true,
    uniforms:{baseTone:{value:new T.Vector3(...(appearance[key]||appearance.brick))},litVault:field},
    defines:{SOURCE:light?1:0},
    vertexShader:`
      varying vec3 pigment,pos,dir;
      uniform vec3 baseTone;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        pos=world.xyz;
        dir=mat3(modelMatrix)*normal;
        pigment=color*baseTone;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 pigment,pos,dir;
      uniform highp sampler3D litVault;
      void main(){
        #if SOURCE
          gl_FragColor=vec4(pigment,1.);
        #else
          vec4 q=texture(litVault,(pos.xzy+vec3(31.,25.,18.))/vec3(55.,66.,18.));
          vec3 n=normalize(dir)*(gl_FrontFacing?1.:-1.);
          float e=q.a*q.a*6.5;
          vec3 lamp=q.rgb*2.-1.;
          float shade=max(0.,dot(n,lamp));
          vec3 rim=vec3(.096,.114,.141)*(.78+.38*n.y);
          vec3 local=vec3(1.1,.63,.286)*e*(.29+.9*shade);
          gl_FragColor=vec4(pigment*(rim+local),1.);
        #endif
      }`
  });
}

export function hallOptics(group,uniforms){
  const mirror=new T.PerspectiveCamera(),space=new T.Scene();
  const materials=new Map(),proxies=new Map();
  group.updateWorldMatrix(true,true);
  const cull=palaceVisibility(group);
  group.traverse(m=>{
    if(!m.isMesh||m.material.transparent||!['ruins-palace-shell','ruins-processional-hall','ruins-palace-coffer','ruins-throne','ruins-treasury',
      'ruins-campaign-walls','ruins-palace'].includes(m.parent.name))return;
    const key=m.material.name;
    if(!materials.has(key))materials.set(key,['dragon','casting','intaglio'].includes(key)?m.material:proxyMaterial(key,uniforms.litVault));
    const o=new T.Mesh(m.geometry,materials.get(key));
    o.matrix.copy(m.matrixWorld);o.matrixAutoUpdate=false;
    proxies.set(m,o);space.add(o);
  });
  space.background=new T.Color(.013,.012,.014);
  const opt={type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true};
  const floor=new T.WebGLRenderTarget(1,1,opt);
  const noPlanes=[];
  const up=new T.Vector3(0,1,0),dir=new T.Vector3(),prev=new T.Vector3(),look=new T.Vector3();
  const lastDir=new T.Vector3(),oldViewport=new T.Vector4(),oldScissor=new T.Vector4();
  const plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4(),texMatrix=new T.Matrix4();
  const state={frames:0,failed:0,calls:0,tris:0,limited:false};
  const floorMap={value:null},gain={value:0};
  Object.assign(uniforms,{floorMap,floorProjection:{value:texMatrix},floorGain:gain});
  let last=-Infinity,scale=0,slow=0,cooldown=0;
  function projection(camera){
    const eye=camera.position;
    mirror.position.set(eye.x,2*stoneY-eye.y,eye.z);
    look.copy(dir).reflect(up).add(mirror.position);
    mirror.up.setFromMatrixColumn(camera.matrixWorld,1).reflect(up).normalize();
    mirror.lookAt(look);
    mirror.near=camera.near;mirror.far=camera.far;
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    // Overscan leaves room for the distorted edge and short cache reuse.
    const e=mirror.projectionMatrix.elements;
    e[0]*=.887;e[5]*=.887;
    mirror.updateMatrixWorld(true);
    texMatrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
      .multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    plane.set(up,-stoneY-.027).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    corner.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
    const dot=clip.dot(corner);
    if(dot<.0001)return false;
    clip.multiplyScalar(2/dot);
    e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    return true;
  }
  const suspend=()=>{gain.value=0;last=-Infinity;};
  function capture(renderer,scene,camera,force=false,frameMs){
    const {x,y,z}=camera.position;
    if(!group.visible||!group.parent?.visible||!camera.isPerspectiveCamera||y>= -3.1)return suspend();
    camera.updateWorldMatrix(true,false);
    cull(camera);
    const quality=uniforms.estateQuality.value;
    if(quality===0){
      if(floor.width>1){floorMap.value=null;floor.setSize(1,1);}
      return suspend();
    }
    if(y> -3.45||!renderer.extensions.has('EXT_color_buffer_float'))return suspend();
    // The driver can discard the render target on a lost context.
    // Rebuild once the renderer has restored its internal state.
    if(renderer.getContext().isContextLost()){
      floorMap.value=null;
      return suspend();
    }
    const now=performance.now()*.001;
    if(now<cooldown)return;
    camera.getWorldDirection(dir);
    renderer.getCurrentViewport(oldViewport);
    const targetWidth=oldViewport.z,targetHeight=oldViewport.w;
    const zoom=camera.projectionMatrix.elements[5];
    if(Number.isFinite(frameMs))slow=T.MathUtils.clamp(slow+(frameMs>31?2:-.4),0,42);
    if(slow>=30)state.limited=true;
    if(slow<4)state.limited=false;
    // One plane runs through the open west doorway. Fade at the far
    // limits of both floors, including frames that reuse the last capture.
    const hall=Math.min(x+16.45,20.45-x,z+13.5,33.25-z);
    const treasury=Math.min(x+29.45,-14.6-x,z-2.9,17.08-z);
    const feather=T.MathUtils.smoothstep(Math.max(hall,treasury),0,.89)
      *T.MathUtils.smoothstep(1/Math.hypot(1,zoom)+.04-dir.y,0,.08);
    const visible=feather>0&&y>stoneY+.11;
    if(!visible)return suspend();
    const cinema=quality>1&&!state.limited;
    const width=Math.min(state.limited?416:cinema?1024:704,
      Math.max(256,Math.round(targetWidth/(cinema?64:96))*48));
    const height=Math.min(768,Math.max(128,Math.round(width*targetHeight/Math.max(1,targetWidth))));
    const shift=prev.distanceToSquared(camera.position),turn=lastDir.dot(dir);
    const dirty=force||last===-Infinity||width!==floor.width||height!==floor.height||
      Math.abs(zoom-scale)>.013||shift>(state.limited?.36:.09)||turn<.984;
    // The previous projection still maps the same static world positions
    // during pure rotation. Stay well inside the overscan, even when scoped.
    const angle=.045/Math.max(1,zoom,Math.abs(camera.projectionMatrix.elements[0]));
    const moved=shift>.00008||turn<1-.5*angle*angle;
    const renderFloor=dirty||(moved&&now-last>1/(state.limited?12:cinema?30:20));
    if(!renderFloor){gain.value=feather;return;}
    const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    const clear=renderer.autoClear,scissor=renderer.getScissorTest(),xr=renderer.xr.enabled;
    const shadows=renderer.shadowMap.enabled,clipPlanes=renderer.clippingPlanes;
    renderer.getViewport(oldViewport);renderer.getScissor(oldScissor);
    const before=renderer.info.render;
    const calls=before.calls,tris=before.triangles;
    try{
      renderer.xr.enabled=false;renderer.autoClear=true;renderer.shadowMap.enabled=false;
      renderer.clippingPlanes=noPlanes;
      if(!projection(camera))return suspend();
      cull(mirror,proxies);
      floor.setSize(width,height);renderer.setRenderTarget(floor);
      renderer.render(space,mirror);
      floorMap.value=floor.texture;
      gain.value=feather;last=now;scale=zoom;prev.copy(camera.position);lastDir.copy(dir);state.frames++;
      state.calls=before.calls-calls;state.tris=before.triangles-tris;
    }catch(err){
      suspend();cooldown=now+3;
      if(++state.failed===1)console.warn('Palace reflection suspended',err);
    }finally{
      renderer.setRenderTarget(target,face,level);
      if(!target){renderer.setViewport(oldViewport);renderer.setScissor(oldScissor);renderer.setScissorTest(scissor);}
      renderer.autoClear=clear;renderer.xr.enabled=xr;
      renderer.clippingPlanes=clipPlanes;renderer.shadowMap.enabled=shadows;
    }
  }
  group.userData.polish=capture;
  group.userData.surfaceStats=()=>({...state,quality:uniforms.estateQuality.value,width:floor.width,height:floor.height,active:!!gain.value});
  return capture;
}
