import * as T from 'three';
import {ImperialGold,uniforms} from './gold.js';
import {createRegaliaFX} from './regalia.js';
import {seriesEffects} from './series.js';
import {night} from './eclipse.js';
import {bindHorizon,setTide,createMark} from './horizon.js';
import {sceneGlass,crystal,createCurtain} from './aurora.js';
import {ThunderMetal} from './storm.js';
import {facetDistances} from './thunder_finish.js';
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
    const g=mesh.geometry,art=g.attributes.position.clone(),rest=art.clone(),p=new T.Vector3();
    const inv=basis.clone().invert().multiply(view.root.matrixWorld.clone().invert()).multiply(mesh.matrixWorld);
    for(let i=0;i<art.count;i++){
      mesh.getVertexPosition(i,p).applyMatrix4(inv);
      rest.setXYZ(i,p.x,p.y,p.z);
      art.setXYZ(i,p.x*48,26+48*p.z,p.y*48);
    }
    g.setAttribute('artRest',art);
    if(id!=='ak'&&id!=='barrett'){
      g.setAttribute('thunderRest',rest);
      g.setAttribute('facetDistance',facetDistances(rest));
    }
    return {mesh,stock:mesh.material};
  });
  const looks=new Map();
  for(const {id:skin} of editionSkins(id)){
    const u=uniforms();
    u.tide={value:new T.Vector2()};
    const materials=parts.map(({stock})=>{
      const map=stock.map;
      if(skin==='aurora')return crystal(Object.assign(u,glass.uniforms),map,id);
      if(skin==='eclipse'){
        const m=night(u,map,id);
        bindHorizon(m,u,new T.Vector2(blade?64:40,0),blade?7:3.5,blade);
        return m;
      }
      if(skin==='imperial'){
        const gold=new ImperialGold({name:'imperial-gold',map,metalness:.98,roughness:.29,
          anisotropy:.24,envMapIntensity:1.58,side:T.DoubleSide});
        gold.court=u;return gold;
      }
      const m=new ThunderMetal();
      m.map=map;m.basis=u.royalBasis;
      m.current.value.set(0,0,+blade,+(kind==='rifle'));
      return m;
    });
    looks.set(skin,{u,materials});
  }
  let arcs=null,sweep=null;
  if(looks.has('thunder')){
    arcs=createThunderArcs(kind,blade?[[0,.043,.058],[.68,.043,.061],[.84,.055,.212],[1,.025,.17]]:undefined);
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
    const {u,materials}=look;
    const select=view.clip==='select',phase=select?T.MathUtils.clamp(view.seconds/view.duration('select'),0,1):0;
    const glow=Math.sin(Math.PI*phase);
    u.royalBasis.value.setFromMatrix4(rotation);
    u.chronos.value=time;u.ceremony.value=glow;u.sweep.value=24+52*phase;u.laurel.value=pulse;
    if(skin==='eclipse'){
      setTide(u,phase,select,false);
      if(!select)u.tide.value.set(.48+.025*Math.sin(time*1.6),.47+.08*Math.sin(time*2.1));
    }
    if(skin==='aurora')u.tide.value.set(phase,glow);
    if(skin==='thunder'){
      const charge=.14+.86*(interval?Math.sin(Math.PI*view.seconds/view.duration(view.clip)):glow);
      for(const m of materials){m.current.value.x=time;m.current.value.y=charge;}
      arcs.update(time,charge);
    }
  };
}

export function publicEditions(scene,sound){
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
