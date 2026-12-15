import * as THREE from 'three';
import {palaceMaterials} from './transport_palace_finish.js';
import {palaceKit,palaceY,palaceZ} from './transport_palace_kit.js';
import {buildAccess} from './transport_palace_access.js';
import {buildMarble,buildAtrium} from './transport_palace_atrium.js';
import {buildCrown} from './transport_palace_crown.js';
import {theatreWall} from './transport_palace_window.js';
import {buildSuite} from './transport_palace_suite.js';
import {fixtureLight} from './transport_palace_glints.js';
import {buildSkydeck} from './transport_palace_skydeck.js';
import {buildAscent} from './transport_palace_ascent.js';
import {buildTheatre} from './transport_palace_theatre.js';
import {buildLibrary} from './transport_palace_library.js';
import {buildSalon} from './transport_palace_salon.js';

// Use the actual occupied volumes for world queries. Exclude the individual
// crystal drops, leaves, seams and decorative trim from the raycasting list.
function receiver(name,boxes){
  const positions=[],indices=[],cube=new THREE.BoxGeometry(),p=cube.attributes.position;
  for(const c of boxes){
    const i0=positions.length/3;
    for(let j=0;j<p.count;j++)positions.push(c.x+2*c.hx*p.getX(j),
      (c.y0+c.h)*.5-palaceY+(c.h-c.y0)*p.getY(j),c.z-palaceZ+2*c.hz*p.getZ(j));
    for(const j of cube.index.array)indices.push(i0+j);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);
  geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  const obj=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  obj.visible=false;obj.name='xuanhai-structure-'+name;obj.userData.impactSurface='metal';
  return obj;
}

// Every view into a side room must cross at least one of these openings.
// Oversize the rectangles to keep the reveals and the stair landings visible.
// Never cull the shared partitions or the collision receivers.
function portal(x,z,y0,y1,w,d){
  return new THREE.Box3(new THREE.Vector3(x-w,palaceY+y0-.25,palaceZ+z-d),
    new THREE.Vector3(x+w,palaceY+y1+.25,palaceZ+z+d));
}
// From close to the glass neither door need be in the camera frustum.
// Test the same three levels for the main eye and the reflected eye.
const stage=[
  portal(0,theatreWall.z,.8,3.76,theatreWall.lowerHalf,.53),
  portal(0,theatreWall.z,8.34,10.35,theatreWall.gardenHalf,.53),
  ...[-8.79,8.79].map(x=>portal(x,theatreWall.z,0,7.27,1.54,.53))
];
function roomViews(group){
  const find=name=>group.getObjectByName('palace-'+name);
  const suite=find('suite'),library=find('library'),theatre=find('theatre'),ascent=find('ascent');
  const centre=['crown','salon','skydeck'].map(find);
  const frustum=new THREE.Frustum(),clip=new THREE.Matrix4();
  const horizon=portal(12,0,0,3.3,.53,1.91),books=portal(-12,0,0,7.27,.53,1.7);
  const stacks=portal(-17,12,0,7.27,1.81,.53);
  const sky=[portal(12,0,4.5,7.27,.53,2.45),...[-5.6,5.6].map(z=>portal(12,z,7.95,10.43,.53,1.6))];
  const seen=box=>frustum.intersectsBox(box);
  return camera=>{
    // Use the final eye transform, after this frame's movement and camera bob.
    camera.updateMatrixWorld(true);
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const p=camera.position,x=p.x,z=p.z-palaceZ,h=p.y-palaceY;
    const aft=z>11.7,west=x< -11.7&&z<12.4,east=x>11.7&&z<12.4;
    const throughStacks=seen(stacks),toLibrary=seen(books),toTheatre=stage.some(seen);
    const toSuite=seen(horizon),toSky=sky.some(seen);
    library.visible=west||toLibrary||throughStacks;
    theatre.visible=aft||toTheatre||throughStacks;
    suite.visible=(east&&h<4.5)||toSuite;
    ascent.visible=(east&&h>4.1)||toSky;
    const hall=(Math.abs(x)<12.35&&z<12.35)||toLibrary||toTheatre||toSuite||toSky;
    for(const part of centre)part.visible=hall;
    return hall;
  };
}

// Only render the space over the marble, never the rest of the ship. Reproject
// the last image through the corresponding camera to keep it locked to geometry.
function marblePass(group,marble,materials){
  const updateViews=roomViews(group);
  const eye=new THREE.PerspectiveCamera(),target=new THREE.Vector3(),saved=new THREE.Color();
  let rt,last=-Infinity,captures=0,faces=0,cube;
  const lastEye=new THREE.Vector3(),lastLook=new THREE.Quaternion();
  const suite=group.getObjectByName('palace-suite');
  // The narrow library and stair doors contribute little to the honed
  // floor. The much wider theatre glazing needs a reflected view as well.
  const beyondDoors=['library','ascent'].map(name=>group.getObjectByName('palace-'+name));
  const theatre=group.getObjectByName('palace-theatre');
  const parked=[];
  const glass=suite.getObjectByName('xuanhai-suite-mirror');
  const lookingGlass=new THREE.PerspectiveCamera(),frustum=new THREE.Frustum(),clip=new THREE.Matrix4();
  const centre=glass.position.clone().add(new THREE.Vector3(0,palaceY,palaceZ));
  const door=new THREE.Sphere(new THREE.Vector3(12,palaceY+1.65,palaceZ),2.38);
  let portrait,portraits=0;
  function vanity(renderer,camera,slow){
    const p=camera.position;
    if(p.x<centre.x+.04||p.y>palaceY+4.3||Math.abs(p.z-palaceZ)>8)return;
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!frustum.intersectsObject(glass))return;
    if(!portrait){
      portrait=new THREE.WebGLRenderTarget(slow?192:320,slow?244:404,{type:rt.texture.type});
      portrait.texture.name='xuanhai-dressing-mirror';
      glass.material.map=portrait.texture;
      glass.material.needsUpdate=true;
    }
    // An off-axis projection through the actual oval frame. Start at the
    // glass plane so the bulkhead cannot occlude the view from the virtual eye.
    const dx=p.x-centre.x,dy=centre.y-p.y,dz=p.z-centre.z;
    const {x:w,y:h}=glass.scale;
    lookingGlass.position.copy(p);lookingGlass.position.x=centre.x-dx;
    lookingGlass.rotation.y=-Math.PI/2;
    lookingGlass.near=dx;lookingGlass.far=dx+22;
    lookingGlass.projectionMatrix.makePerspective(dz-w,dz+w,dy+h,dy-h,dx,dx+22);
    lookingGlass.projectionMatrixInverse.copy(lookingGlass.projectionMatrix).invert();
    lookingGlass.updateMatrixWorld(true);
    glass.visible=false;
    try{
      renderer.setRenderTarget(portrait);renderer.setClearColor(0x51382d,1);renderer.clear();
      renderer.render(suite,lookingGlass);portraits++;
    }finally{glass.visible=true;}
  }
  // Two local probes, each rendered once over six frames. Keep the partly
  // populated target unbound to avoid sampling a face while writing to it.
  function sampleRoom(renderer){
    if(faces===12)return;
    const room=Math.floor(faces/6),side=faces%6;
    if(side===0){
      const dest=new THREE.WebGLCubeRenderTarget(192,{
        type:rt.texture.type,minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:false});
      cube=new THREE.CubeCamera(.07,48,dest);
      cube.coordinateSystem=renderer.coordinateSystem;
      cube.updateCoordinateSystem();
      cube.position.set(room?17.2:0,palaceY+(room?1.7:2.45),palaceZ+(room ? .65 : 0));
      cube.updateMatrixWorld(true);
    }
    const dest=cube.renderTarget;
    dest.texture.generateMipmaps=side===5;
    renderer.setRenderTarget(dest,side);
    renderer.clear();
    renderer.render(group,cube.children[side]);
    if(side===5){
      materials.probes[room].probe.value=dest.texture;
      materials.probes[room].presence.value=.125;
    }
    faces++;
  }
  group.userData.mirrorStats=()=>({captures,faces,portraits,width:rt?.width??0,height:rt?.height??0});
  return (renderer,camera,frameMs)=>{
    const now=performance.now();
    if(!group.visible){last=-Infinity;return;}
    // Both static probes must see the entire scene, including behind the eye.
    const hall=faces<12||!group.userData.pastLanding||updateViews(camera);
    if(camera.position.y> -7.3||camera.position.y<palaceY+.05){last=-Infinity;return;}
    // Ease in reflections over a handful of frames as the player descends.
    for(const {presence} of materials.probes){
      if(presence.value>0&&presence.value<1)presence.value+=.125;
    }
    if(now-last<(frameMs>36?100:49)&&faces===12)return;
    // The stone now uses only a low-frequency reflection. The dressing
    // mirror above keeps its own sharp target and refresh cadence.
    const width=frameMs>36?384:512;
    if(!rt){
      rt=new THREE.WebGLRenderTarget(width,Math.max(128,Math.min(720,Math.round(width/camera.aspect))),{
        type:renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType});
      rt.texture.generateMipmaps=true;rt.texture.minFilter=THREE.LinearMipmapLinearFilter;
      rt.texture.name='xuanhai-mirror';materials.mirror.value=rt.texture;
    }
    const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    const shadow=renderer.shadowMap.autoUpdate,xr=renderer.xr.enabled,alpha=renderer.getClearAlpha();
    renderer.getClearColor(saved);
    const visible=marble.visible,stageVisible=theatre.visible;
    try{
      renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;
      sampleRoom(renderer);
      if(now-last<(frameMs>36?100:49))return;
      vanity(renderer,camera,frameMs>36);
      if(!hall){last=now;return;}
      // The dressing mirror remains real-time. The stone only needs a
      // slow update for the moving sky when the eye is completely still.
      if(faces===12&&captures>0&&now-last<155&&camera.position.distanceToSquared(lastEye)<.000025&&
         Math.abs(camera.quaternion.dot(lastLook))>.999998&&Math.abs(eye.fov-camera.fov-6)<.02&&
         eye.aspect===camera.aspect)return;
      // At the ocean window the opaque partition fills the entire view of
      // the hall. Leave the last marble capture parked if the door is behind us.
      if(camera.position.x>12.2&&camera.position.z<palaceZ+12){
        frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
        if(!frustum.intersectsSphere(door)){last=now;return;}
      }
      eye.position.copy(camera.position);eye.position.y=2*palaceY-eye.position.y;
      eye.up.set(0,1,0).applyQuaternion(camera.quaternion);eye.up.y*=-1;
      target.set(0,0,-1).applyQuaternion(camera.quaternion);target.y*=-1;
      eye.lookAt(target.add(eye.position));
      eye.fov=camera.fov+6;eye.aspect=camera.aspect;eye.near=.1;eye.far=65;
      eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
      materials.project.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
      frustum.setFromProjectionMatrix(materials.project.value);
      theatre.visible=stage.some(box=>frustum.intersectsBox(box));
      marble.visible=false;
      for(const room of beyondDoors)if(room.visible){room.visible=false;parked.push(room);}
      renderer.setRenderTarget(rt);renderer.setClearColor(0x362a20,1);renderer.clear();
      renderer.render(group,eye);
      lastEye.copy(camera.position);lastLook.copy(camera.quaternion);
      materials.amount.value=1;last=now;captures++;
    }finally{
      theatre.visible=stageVisible;
      for(const room of parked)room.visible=true;
      parked.length=0;
      marble.visible=visible;renderer.setRenderTarget(old,face,level);renderer.setClearColor(saved,alpha);
      renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadow;
    }
  };
}

export function palaceSurface(x,y,z){
  if(z<13.8||y>=-5.15)return null;
  if(z<29){
    if(z>25.84&&x> -8.65&&x< -1.11&&Math.abs(z-27.42)<.885)return 'carpet';
    if(x>11.39&&x<19.45&&Math.abs(z-25.87)<.784)return 'carpet';
    if(z<25.84&&Math.abs(x+10.05)<.728||z<24.47&&Math.abs(x-20.75)<.728)return 'carpet';
    return 'marble';
  }
  const level=y-palaceY;
  if(z>53){
    if(level<.15&&x>13.98&&x<16.82&&z<65)return 'marble';
    if(Math.abs(level-4.5)<.12&&(Math.abs(z-55.035)<1.12||Math.abs(Math.abs(x)-19.67)<1.135))return 'carpet';
    return 'wood';
  }
  if(x< -12)return Math.abs(x+13.45)<.76?'carpet':'wood';
  if(x>10.936&&x<=12&&Math.abs(level-4.5)<.1&&Math.abs(z-41)<1.305)return 'carpet';
  if(x>12&&level>4.4){
    if(Math.abs(z-41)<1.305&&x<19.08||Math.abs(Math.abs(z-41)-5.61)<.97||Math.abs(x-20.53)<.97&&Math.abs(z-41)<4.64)return 'carpet';
    return 'marble';
  }
  if(Math.abs(level-4.5)<.1&&Math.abs(Math.abs(x)-10.046)<.675&&Math.abs(z-41)<10.48)return 'carpet';
  if(y<palaceY+.2){
    if(x>12){
      const sofa=Math.abs(x-16.25)<3.225&&Math.abs(z-38.87)<2.62;
      const bed=Math.abs(x-17.03)<3.215&&Math.abs(z-45.75)<2.54;
      return sofa||bed?'carpet':'wood';
    }
    if(Math.hypot(Math.abs(x)-7.5,z-36.32)<2.075||Math.hypot(Math.abs(x)-7.43,z-45.04)<1.63)return 'carpet';
  }
  return 'marble';
}

export function createPalace(data,palaceLight){
  const root=new THREE.Group(),rooms=new THREE.Group(),materials=palaceMaterials(palaceLight,palaceY,palaceZ),ticks=[];
  root.name='transport-palace';rooms.name='xuanhai-atrium';
  root.position.set(0,palaceY,palaceZ);root.add(rooms);
  function build(name,fn,parent=rooms){
    const start=data.colliders.length;
    const kit=palaceKit(name,materials,data.colliders);
    const tick=fn(kit);
    if(tick)ticks.push(tick);
    const group=kit.finish(name==='marble');
    parent.add(group);
    if(data.colliders.length>start)parent.add(receiver(name,data.colliders.slice(start)));
    return group;
  }
  build('access',buildAccess,root);
  const marble=build('marble',buildMarble);
  fixtureLight(build('gallery',buildAtrium));
  // At the head of the hold stairs only a narrow slice of gallery can be
  // seen. The second flight of the opposite stairs is behind a solid return.
  const behindTurn=[build('crown',buildCrown),build('salon',buildSalon),build('suite',buildSuite)];
  fixtureLight(rooms.getObjectByName('palace-suite'),true);
  const skydeck=build('skydeck',buildSkydeck),ascent=build('ascent',buildAscent);
  const library=build('library',buildLibrary),theatre=build('theatre',buildTheatre);
  behindTurn.push(skydeck,ascent,library,theatre);
  const capture=marblePass(rooms,marble,materials);
  data.floorY=palaceY;
  rooms.visible=false;
  return {root,capture,update(t,camera){
    if(!camera)return;
    const p=camera.position;
    // From the lower hold the distant gallery is already framed by the
    // doorway. Make it visible before descending, without running a mirror
    // pass while only the high landing can be seen.
    const throughHold=p.x> -11.65&&p.x< -4&&p.z>1&&p.y< -2.45;
    rooms.visible=throughHold||(p.y< -5.3&&p.z>15.5)||(p.y< -5.02&&p.z>28.7);
    if(!rooms.visible)return;
    const clear=p.y< -6.65||p.z>26.8;
    rooms.userData.pastLanding=clear;
    for(const room of behindTurn)room.visible=clear;
    if(clear)for(const tick of ticks)tick(t);
  }};
}
