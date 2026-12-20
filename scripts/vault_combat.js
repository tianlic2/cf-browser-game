import * as T from 'three';
import {cards} from './progression.js';
import {hardCase} from './vault_stage.js';

// Single borrowed primary, independent of permanent ownership and loadout.
export function supplyDrop(scene){
  const list=cards.filter(c=>c.tier>=5&&c.id!=='cfv_deagle');
  let crate,beacon,remaining,fall,deck,choice,active=false;
  function clear(){active=false;crate?.removeFromParent();remaining=30+Math.random()*25}
  clear();
  function step(dt,player,place,notify,ready){
    if(!active){
      remaining-=dt;
      if(remaining>0||!ready||!player.onGround)return;
      const p=place();
      if(!p){remaining=2;return}
      if(!crate){
        crate=hardCase().root;crate.name='field-supply';crate.scale.setScalar(.32);
        beacon=new T.Mesh(new T.CylinderGeometry(.09,.32,8,12),new T.MeshBasicMaterial({
          transparent:true,opacity:.36,depthWrite:false,blending:T.AdditiveBlending}));
        beacon.position.y=4;crate.add(beacon);
      }
      choice=list[Math.floor(Math.random()*list.length)];
      beacon.material.color.setHex(choice.tier===6?0xff415f:0xffac39);
      deck=p.y+.19;crate.position.copy(p);crate.rotation.y=player.yaw;scene.add(crate);
      active=true;fall=.85;remaining=48;
      notify('军械空投抵达　·　靠近光柱领取试用武器');
    }
    remaining-=dt;fall=Math.max(0,fall-dt);
    crate.position.y=deck+fall*fall*4.5;beacon.material.opacity=.46+Math.sin(remaining*5)*.21;
    if(ready&&!fall&&player.pos.distanceToSquared(crate.position)<1.45&&place(crate.position)){
      clear();return choice;
    }
    if(remaining<=0)clear();
  }
  return {clear,step};
}

export function resonance(scene,exposed,damage,flash){
  let last,until,arc,arcLife=0;
  function reset(){last=null;until=0;arcLife=0;arc?.removeFromParent()}
  function step(dt){
    if(arcLife>0){
      arcLife-=dt;arc.material.opacity=Math.max(0,arcLife*5);
      if(arcLife<=0)arc.removeFromParent();
    }
  }
  function chain(a,b){
    if(!arc){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(39),3));
      arc=new T.Line(geo,new T.LineBasicMaterial({color:0xa3eeff,transparent:true,blending:T.AdditiveBlending}));
      arc.frustumCulled=false;
    }
    const attr=arc.geometry.attributes.position,p=new T.Vector3();
    for(let i=0;i<=12;i++){
      p.lerpVectors(a,b,i/12);
      if(i&&i<12){p.y+=Math.random()*.32-.16;p.x+=Math.random()*.26-.13}
      attr.setXYZ(i,p.x,p.y,p.z);
    }
    attr.needsUpdate=true;arcLife=.2;arc.material.opacity=1;scene.add(arc);
  }
  function strike(style,hit,enemies,time,fx){
    const enemy=hit?.object.userData.enemy;
    if(style==='aurora'&&enemy&&!enemy.dead)enemy.chill=1.6;
    if(style==='thunder'){
      if(!enemy){last=null;return}
      if(last!==enemy||until<time){last=enemy;until=time+1.15;return}
      last=null;
    }else if(style!=='solar'||!hit)return;
    const center=hit.point.clone(),bolt=style==='thunder';
    if(!enemy&&hit.face)center.addScaledVector(hit.face.normal.clone().transformDirection(hit.object.matrixWorld),.05);
    if(fx)flash(center,bolt?0x88ddff:0xffab48,true);
    const radius=bolt?4.8:2.9;
    let linked=0;
    for(const e of enemies){
      if(e===enemy||e.dead)continue;
      const p=e.group.position.clone();p.y+=.87;
      const d=p.distanceTo(center);
      if(d>=radius||!exposed(center,p))continue;
      if(fx&&bolt)chain(center,p);
      if(fx)flash(p,bolt?0x66caff:0xff8c36,true);
      damage(e,bolt?40:Math.ceil(68*(1-d/radius)),p.sub(center).normalize());
      if(bolt&&++linked>=1)break;
    }
  }
  return {reset,step,strike};
}
