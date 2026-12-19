import * as T from 'three';
import {theme,hue} from './evolution.js';

// Short tonal layers share the game's mute state and limiter.
export function cue(sfx,skin,event){
  const c=sfx.ctx;
  if(!c||c.state!=='running'||!sfx.enabled||sfx.muted||!sfx.master)return;
  const root=({solar:104,imperial:196,aurora:392,thunder:147,eclipse:82})[skin]||261.63;
  const shot=event==='shot',upgrade=event==='upgrade';
  const notes=shot?[1,3.02]:upgrade?[1,1.5,2,3]:[1,2,2.5];
  notes.forEach((n,i)=>{
    const voice=c.createOscillator(),gain=c.createGain(),start=c.currentTime+i*(shot?.006:.068);
    const freq=n*(upgrade?330:root),span=shot?.105:.42;
    voice.type=(skin==='thunder'||skin==='eclipse')&&i===0?'triangle':'sine';
    voice.frequency.setValueAtTime(freq,start);
    voice.frequency.exponentialRampToValueAtTime(freq*(shot?.28:event==='wake'?1.5:1.003),start+span);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime((shot?.073:.05)/(1+i*.5),start+.005);
    gain.gain.exponentialRampToValueAtTime(.0001,start+span);
    voice.connect(gain);sfx.send(gain,.12);voice.start(start);voice.stop(start+span+.01);
  });
}

// Four short-lived, depth-tested bursts. A single instanced mesh per burst,
// no map lights, hit targets, or timers.
export function bursts(scene){
  const pool=[],dummy=new T.Object3D();
  let index=0;
  function make(){
    const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),44);
    mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.name='evolution-impact';
    return {mesh};
  }
  function update(now){
    for(const b of pool){
      const {mesh,start,style,final}=b;
      if(!mesh.parent)continue;
      const p=(now-start)/(final?.72:.46);
      if(p<0||p>=1){mesh.removeFromParent();continue}
      mesh.material.opacity=(1-p*p)*.86;
      for(let i=0;i<mesh.count;i++){
        const a=i*2.39996+.9*p,rad=(.36+.53*((i*7)%11)/10)*(final?1.52:1);
        const r=rad*(style==='eclipse'?1-p:Math.sqrt(p));
        const q=i%3===0;
        dummy.position.set(Math.sin(a)*r,style==='solar'?Math.sin(a*3)*.075:
          style==='imperial'?(1-p)*(i%5)*.62-.25:Math.sin(a*7)*r+.23*p,Math.cos(a)*r);
        dummy.rotation.set(a*p,a,i*3.1);
        dummy.scale.set(.012,.064,.015);
        if(style==='imperial'||style==='thunder'){
          dummy.rotation.set(0,a,style==='thunder'?Math.sin(i)*.46:0);
          dummy.scale.set(.011,q&&final?1.8:.31,.011);
        }else if(style==='solar'){
          dummy.rotation.set(0,a,0);dummy.scale.set(.025,.023,.16);
        }else if(style==='aurora')dummy.scale.set(.034,.145,.042);
        else dummy.scale.set(.041,.085,.034);
        dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {update,clear(){for(const b of pool)b.mesh.removeFromParent()},
    play(id,skin,pos,now,lv,stage,fx,head){
      if(lv<6||!fx)return;
      const slot=index++%4,b=pool[slot]??=make(),m=b.mesh;
      b.style=theme(id,skin);b.start=now;b.final=lv===7&&(stage===4||head);
      m.position.copy(pos);m.position.y+=head?1.6:1;
      m.count=(fx===2?20:9)+(lv===7?6:0)+stage*4;
      m.material.color.setHex(hue(id,skin,lv));scene.add(m);update(now);
    }
  };
}
