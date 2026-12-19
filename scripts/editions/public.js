import * as T from 'three';
import {makeFinish} from './atelier.js';
import {project} from './projection.js';
import {installEditionCards} from './cards.js';
import {createRegaliaFX} from './regalia.js';
import {seriesEffects} from './series.js';
import {createMark} from './horizon.js';
import {sceneGlass,createCurtain} from './aurora.js';
import {createThunderArcs} from './thunder_arcs.js';
import {createThunderStrike} from './thunder_strike.js';
import {axeSweep} from './sweep.js';
import {editionSkins} from './catalog.js';

// Coordinates in the public models' idle view-root space. The paint is baked
// once per vertex. Each attached effect follows its original animated bone.
const frames={
  cfv_m4a1:[4,.106,-.059,-.074,.385],
  cfv_deagle:[4,.176,-.105,-.341,.285],
  ak:[48,.151,-.127,-.25,.844],
  barrett:[1,-.058,-.068,-.014,.54],
  knife:[46,0,-.24,0,.505],
};
function bind(id,view,glass){
  const blade=id==='knife',kind=blade?'blade':id==='cfv_deagle'?'pistol':'rifle';
  const [bone,x,y,z,length]=frames[id],joint=view.bones[bone];
  const basis=new T.Matrix4().makeScale(length,length,-length);
  if(blade)basis.set(0,length,0,0, 0,0,length,0, length,0,0,0, 0,0,0,1);
  basis.setPosition(x,y,z);
  const mount=joint.matrixWorld.clone().invert().multiply(view.root.matrixWorld).multiply(basis);
  const parts=(id==='cfv_m4a1'?view.partMeshes.slice(0,2):[view.gun]).map(mesh=>{
    const g=mesh.geometry,p=new T.Vector3();
    const coords=new Float32Array(g.attributes.position.count*3);
    const inv=view.root.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    for(let i=0;i<coords.length/3;i++){
      mesh.getVertexPosition(i,p).applyMatrix4(inv);
      coords.set(project(id,p.x,p.y,p.z),3*i);
    }
    g.setAttribute('atelierPos',new T.BufferAttribute(coords,3));
    return {mesh,stock:mesh.material};
  });
  const looks=new Map();
  for(const {id:skin} of editionSkins(id)){
    const u={royalBasis:{value:new T.Matrix3()},chronos:{value:0},
      tide:{value:new T.Vector2()},laurel:{value:0}};
    if(skin==='aurora')Object.assign(u,glass.uniforms);
    const materials=parts.map(({stock})=>makeFinish(id,skin,stock,u));
    looks.set(skin,{u,materials});
  }
  let arcs=null,sweep=null;
  if(looks.has('thunder')){
    // Discharge around the grip, axe poll and blade / rear sight and slide /
    // M4 carry handle, tapered handguard and front sight.
    const profile=blade?[[0,.043,.058],[.68,.043,.061],[.84,.055,.212],[1,.025,.17]]:
      kind==='pistol'?[[0,.068,.117],[.14,.078,.127],[.36,.078,.105],[.78,.062,.096],[1,.053,.084]]:
      [[0,.050,.051],[.32,.051,.06],[.36,.050,.111],[.62,.048,.094],
       [.68,.052,.045],[.85,.049,.046],[.91,.032,.098],[1,.028,.017]];
    arcs=createThunderArcs(kind,profile);
    arcs.root.matrixAutoUpdate=false;arcs.root.matrix.copy(mount);
    arcs.root.visible=false;joint.add(arcs.root);
    if(blade)sweep=axeSweep(view);
  }
  let previous;
  return (skin,time,rotation,interval,pulse)=>{
    const look=looks.get(skin);
    if(previous!==skin){
      parts.forEach(({mesh,stock},i)=>mesh.material=look?look.materials[i]:stock);
      if(arcs)arcs.root.visible=skin==='thunder';
      previous=skin;
    }
    sweep?.(skin,view.clip,view.seconds/view.duration(view.clip),interval,time);
    if(!look)return;
    const {u}=look;
    const select=view.clip==='select',phase=select?T.MathUtils.clamp(view.seconds/view.duration('select'),0,1):0;
    const glow=Math.sin(Math.PI*phase);
    u.royalBasis.value.setFromMatrix4(rotation);
    u.chronos.value=time;u.laurel.value=pulse;u.tide.value.set(phase,glow);
    if(skin==='thunder'){
      const charge=.14+.86*(interval?Math.sin(Math.PI*view.seconds/view.duration(view.clip)):glow);
      arcs.update(time,charge);
    }
  };
}

export function publicEditions(scene,sound){
  installEditionCards();
  const glass=sceneGlass(),rigs=new Map(),rotation=new T.Matrix4();
  const fx={
    imperial:createRegaliaFX(scene),solar:createRegaliaFX(scene,'solar'),
    star:createRegaliaFX(scene,'star'),moon:createRegaliaFX(scene,'moon'),
    eclipse:seriesEffects(scene,sound,createMark,k=>k?[[181,47,.082],[1047,392,.035],[1568,784,.022]]:[[285,77,.054],[476,1410,.026]]),
    aurora:seriesEffects(scene,sound,createCurtain,k=>k?[[138,54,.069],[659,660,.03],[987,990,.026],[1976,1974,.016]]:[[493,987,.022],[1479,1481,.016]]),
    thunder:createThunderStrike(scene,sound)
  };
  const pool=Object.values(fx);
  function effect(id,skin){
    if(skin!=='imperial')return fx[skin];
    return id==='knife'?fx.moon:id==='cfv_deagle'?fx.star:id==='barrett'?fx.solar:fx.imperial;
  }
  let current=null;
  return {
    bind(id,view){if(view&&frames[id])rigs.set(id,bind(id,view,glass))},
    pose(id,skin,time,camera,interval=0){
      current=skin;
      const run=rigs.get(id);
      if(!run)return;
      rotation.makeRotationFromQuaternion(camera.quaternion);
      run(skin,time,rotation,interval,effect(id,skin)?.pulse?.(time)||0);
    },
    capture(renderer){if(current==='aurora')glass.capture(renderer)},
    award(id,skin,pos,time,head){effect(id,skin)?.award(pos,time,head)},
    update(time,camera){for(const e of pool)e.update(time,camera)},
    clear(){current=null;for(const e of pool)e.clear()},
  };
}
