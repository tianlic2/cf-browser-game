import {evolutionRig,theme} from '../evolution.js';
import {bursts} from '../evolution_effects.js';
import * as T from 'three';
import {makeFinish} from './atelier.js';

import {installEditionCards} from './cards.js';
import {createRegaliaFX} from './regalia.js';
import {seriesEffects} from './series.js';
import {createMark} from './horizon.js';
import {sceneGlass,createCurtain} from './aurora.js';
import {createThunderArcs} from './thunder_arcs.js';
import {createThunderStrike} from './thunder_strike.js';
import {axeSweep} from './sweep.js';
import {signature} from '../ultimate.js';
import {finishers} from './finishers.js';
import {editionSkins} from './catalog.js';

// Arc profiles in metres from the player's hand. Each silhouette has its
// own support points independent of weapon sway, the magazine and forearms.
const frames={
  cfv_m4a1:[-.045,.085,.637],cfv_deagle:[-.038,.072,.249],
  ak:[],barrett:[],knife:[-.103,0,.488],
};
function bind(id,view,glass){
  const blade=id==='knife',kind=blade?'blade':id==='cfv_deagle'?'pistol':'rifle';
  const joint=view.body;
  const [start,h,length]=frames[id];
  const mount=new T.Matrix4();
  if(length){
    mount.makeScale(length,length,-length).setPosition(0,h,-start);
    if(blade)mount.set(length,0,0,0, 0,0,length,start, 0,-length,0,0, 0,0,0,1);
  }
  const frame={value:new T.Matrix3()};
  const evolve=evolutionRig(view,frame);
  const parts=view.parts.map(mesh=>({mesh,stock:mesh.material}));
  const looks=new Map();
  for(const {id:skin} of editionSkins(id)){
    const u={finishFrame:frame,chronos:{value:0},
      tide:{value:new T.Vector2()},laurel:{value:0}};
    if(skin==='aurora')Object.assign(u,glass.uniforms);
    const materials=parts.map(({stock})=>makeFinish(id,skin,stock,u));
    looks.set(skin,{u,materials});
  }
  let arcs=null,sweep=null;
  if(looks.has('thunder')){
    // Discharge around the grip, axe poll and blade / rear sight and slide /
    // M4 carry handle, tapered handguard and front sight.
    const profile=blade?[[0,.035,.038],[.64,.035,.041],[.77,.039,.167],[.91,.04,.234],[1,.023,.108]]:
      kind==='pistol'?[[0,.068,.081],[.14,.078,.109],[.36,.076,.083],[.78,.071,.077],[1,.066,.088]]:
      [[0,.038,.047],[.07,.039,.111],[.33,.039,.089],[.36,.041,.045],
       [.65,.043,.049],[.72,.027,.088],[.77,.019,.019],[1,.021,.021]];
    arcs=createThunderArcs(kind,profile);
    arcs.root.matrixAutoUpdate=false;arcs.root.matrix.copy(mount);
    arcs.root.visible=false;joint.add(arcs.root);
    if(blade)sweep=axeSweep(view);
  }
  let previous,previousRank;
  return (skin,time,rotation,interval,pulse,lv,stage,fx)=>{
    frame.value.setFromMatrix4(rotation);
    const look=looks.get(skin);
    if(previous!==skin||previousRank!==lv){
      let mats=look?.materials;
      if(look&&lv>=6&&lv!==8){
        look.ranks??={};
        mats=look.ranks[lv]??=parts.map(({stock})=>makeFinish(id,skin,stock,look.u,lv));
      }
      parts.forEach(({mesh,stock},i)=>mesh.material=mats?.[i]||stock);
      previous=skin;previousRank=lv;
    }
    if(arcs)arcs.root.visible=skin==='thunder'&&fx>0;
    const contacts=evolve?.(skin,lv,time,stage,fx);
    sweep?.(fx?skin:'stock',view.clip,view.seconds/view.duration(view.clip),interval,time);
    if(!look)return;
    const {u}=look;
    const select=view.clip==='select',phase=select?T.MathUtils.clamp(view.seconds/view.duration('select'),0,1):0;
    const glow=Math.sin(Math.PI*phase);
    u.chronos.value=time;u.laurel.value=pulse;u.tide.value.set(phase,glow);
    if(skin==='thunder'&&fx){
      const charge=.14+.86*(interval?Math.sin(Math.PI*view.seconds/view.duration(view.clip)):glow);
      arcs.update(time,charge,contacts);
    }
  };
}

export function publicEditions(scene,sound,contact,feedback={visuals:true,audio:true}){
  installEditionCards();
  const glass=sceneGlass(),rigs=new Map(),rotation=new T.Matrix4();
  const burst=bursts(scene),ultimate=finishers(scene,contact);
  const fx={
    imperial:createRegaliaFX(scene),solar:createRegaliaFX(scene,'solar'),
    star:createRegaliaFX(scene,'star'),moon:createRegaliaFX(scene,'moon'),
    eclipse:seriesEffects(scene,createMark),
    aurora:seriesEffects(scene,createCurtain),
    thunder:createThunderStrike(scene,sound,contact)
  };
  const pool=Object.values(fx);
  function effect(id,skin){
    if(skin!=='imperial')return fx[skin];
    return id==='knife'?fx.moon:id==='cfv_deagle'?fx.star:id==='barrett'?fx.solar:fx.imperial;
  }
  let current=null;
  return {
    bind(id,view){if(view&&frames[id])rigs.set(id,bind(id,view,glass))},
    pose(id,skin,time,camera,interval=0,lv=1,stage=0,intensity=2){
      current=intensity?skin:null;
      const run=rigs.get(id);
      if(!run)return;
      if(camera.isOrthographicCamera)rotation.identity();
      else rotation.makeRotationFromQuaternion(camera.quaternion);
      run(skin,time,rotation,interval,effect(id,skin)?.pulse?.(time)||0,lv,stage,intensity);
    },
    capture(renderer){if(current==='aurora')glass.capture(renderer)},
    award(id,skin,pos,time,head,lv=5,stage=0,intensity=2){
      const form=signature(id,skin,lv);
      const detail=feedback.visuals?intensity:0;
      if(form?.id===4||(!form&&skin==='thunder')){
        fx.thunder.award(pos,time,head,!!form,detail,feedback.audio);
      }else if(!form&&lv>=5&&feedback.audio){
        sound?.skinCue?.(theme(id,skin),'kill');
      }
      if(!detail)return;
      if(form){
        ultimate.play(form.id,pos,time,head,stage,detail);
        return;
      }
      if(skin!=='thunder')effect(id,skin)?.award(pos,time,head);
      burst.play(id,skin,pos,time,lv,stage,detail,head);
    },
    update(time,camera){ultimate.update(time,camera);burst.update(time);for(const e of pool)e.update(time,camera)},
    clearVisuals(){ultimate.clear();burst.clear();for(const e of pool)e.clear(false)},
    clear(){current=null;ultimate.clear();burst.clear();for(const e of pool)e.clear()},
  };
}
