import {riverIvy,marketJars} from './canal_market.js';
import {canalFilm} from './canal_film.js';
import * as T from 'three';
import {makeKit} from './foundry_kit.js';
import {indexMasonry} from './ruins_geometry.js?v=palace-2';
import {indexStaticBrushes} from './brush_collision.js?v=ruins-1';
import {bounds,west,east,canalFoot,canalName} from './canal_plan.js';
import {shutter,canalSurfaces} from './canal_surfaces.js';
import {town} from './canal_town.js';
import {weather,willows,canalWater} from './canal_weather.js';
import {dawn} from './ruins_dawn.js?v=palace-3';

export async function buildCanal(scene,report,audio){
  const root=new T.Group(),colliders=[],obstacles=[],topdown=[];
  root.name='canal-town';
  let seed=75352;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const [{materials,lamps,bake,clock,garden,puddle},sky]=await Promise.all([canalSurfaces(),new T.CubeTextureLoader().loadAsync(
    ['px','nx','py','ny','pz','nz'].map(s=>new URL('../assets/transport-materials/sky/'+s+'.webp',import.meta.url).href))]);
  report(.25);
  sky.colorSpace=T.SRGBColorSpace;
  const k=makeKit(root,materials,colliders,obstacles,topdown);
  // Align grain with long rails and beams before indexing. Upright posts keep
  // their vertical grain, with no changes to the shared kit or other maps.
  function prepareMillwork(geo,key){
    if(['wood','red','dark'].includes(key)){
      const {position:p,uv}=geo.attributes;
      for(let i=0;i<p.count;i+=3){
        const a=i*3,v=p.array;
        const dx=Math.max(v[a],v[a+3],v[a+6])-Math.min(v[a],v[a+3],v[a+6]);
        const dy=Math.max(v[a+1],v[a+4],v[a+7])-Math.min(v[a+1],v[a+4],v[a+7]);
        const dz=Math.max(v[a+2],v[a+5],v[a+8])-Math.min(v[a+2],v[a+5],v[a+8]);
        if(dx>Math.max(dz,dy)*1.75||(dz>dy*1.75&&dy>.001)){
          for(let j=i;j<i+3;j++)uv.setXY(j,uv.getY(j),-uv.getX(j));
        }
      }
    }
    indexMasonry(geo);
  }
  function finish(name){
    const part=k.flush('canal-'+name,true,prepareMillwork);
    for(const m of part.children){
      const id=m.material.name;
      m.userData.impactSurface=/wood|dark|red|panel|bale|silk/.test(id)?'wood':id==='brass'?'metal':'stone';
      if(id==='paving'&&name==='banks')m.castShadow=false;
    }
  }
  town(k,finish,lamps,rand);report(.58);
  willows(k,root,rand,materials,garden,clock);finish('willows');
  // Continue the town beyond the accessible embankments. Low silhouettes
  // at the bends keep the river from ending against an empty horizon.
  for(const s of [-1,1]){
    for(let i=0;i<23;i++){
      const x=4.8*(i-11),h=5+rand()*8,z=s*(34+rand()*6+(Math.abs(x)<9?12:0));
      k.box(x,h/2-.45,z,5.3,h+1,7,i%3?'plaster':'wood');
      if(Math.abs(x)<10){
        k.box(x,1.32,z-s*3.42,5.3,3.42,.46,'brick');
        for(let bay=-1;bay<=1;bay++)shutter(k,x+bay*1.57,4.32,z-s*3.61,1.51,2.32,s>0?Math.PI:0,bay===-1?1:3);
      }
      k.box(x,h,z,5.9,.42,7.7,'roof');
      k.box(x,h+.51,z,4.6,.75,6.3,'roof');
      for(let j=-1;j<=1;j++)k.box(x+j*1.33,h-1.67,z-s*3.54,.86,1.13,.1,j===0?'lamp':'dark');
    }
    for(let i=0;i<10;i++)k.box(51*s,4.55,-35+i*7,6,9+rand()*5,7,'brick');
    k.box(s*29.5,-.12,0,47,.2,94,'paving');
    for(const bank of [-1,1]){
      const x=bank*9.2,z=s*35;
      k.box(x,3.2,z,6.6,6.52,8.1,'plaster');
      k.box(x,.56,z,6.69,1.13,8.22,'brick');
      for(let i=-2;i<=2;i++){
        k.box(x+i*1.31,3.31,s*30.88,.118,6.62,.16,'red');
        for(const y of [2.2,4.95]){
          k.box(x+i*1.31+.5,y,s*30.93,.86,1.68,.1,i%3===0?'lamp':'dark');
          for(let j=1;j<4;j++)k.box(x+i*1.31+j*.244,y,s*30.85,.072,1.8,.079,'wood');
        }
      }
      for(const y of [3.55,6.55]){
        k.box(x,y,z,7.25,.23,9.4,'roof');k.box(x,y-.15,z,6.9,.13,9.12,'wood');
      }
      for(let bay=-1;bay<=1;bay++){
        const a=z+bay*2.55;
        for(const y of [2.21,4.94])shutter(k,bank*5.81,y,a,2.34,2.16,-bank*Math.PI/2,
          y<3?(bay?2:0):bay===1?3:1,0xe2d7b9);
        k.box(bank*5.8,3.25,a-1.233,.22,6.62,.165,'wood');
        k.box(bank*5.8,3.25,a+1.233,.22,6.62,.165,'wood');
      }
      for(const y of [1.1,3.48,5.97])k.box(bank*5.82,y,z,.36,.144,8.29,'wood');
      for(const dir of [-1,1]){
        k.face([[x,8.2,z-4.76],[x,8.2,z+4.76],[x+dir*3.74,6.63,z+4.76],[x+dir*3.74,6.63,z-4.76]],'roof');
      }
      k.box(x,8.25,z,.28,.232,9.57,'roof');
      k.box(bank*5.98,-.5,s*38,.4,1.12,14,'stone');
      k.box(bank*6.3,-.13,s*42,.97,.48,7,'brick');
    }
  }
  k.flush('canal-horizon',false,indexMasonry);
  riverIvy(root,materials,rand);
  const siteEvents=marketJars(root,obstacles,materials,audio);
  bake(colliders);report(.8);
  const sunPosition=[-32,59,-38];dawn(root,sunPosition,sky);
  const dome=root.getObjectByName('ruins-morning-sky');
  dome.material.fragmentShader=dome.material.fragmentShader.replace('sky+=vec3(1.,.68,.36)','sky=sky*.83+vec3(.041,.108,.225); sky+=vec3(.06,.074,.1)');
  const signs=root.getObjectByName('mill-stencils');
  signs.material.normalMap=materials.wood.normalMap;
  signs.material.normalScale.setScalar(.11);
  signs.material.roughnessMap=materials.wood.roughnessMap;
  const quality={level:1,type:T.UnsignedByteType,reflections:0};
  const film=canalFilm(quality);
  const {drops}=weather(root,lamps,clock,rand);
  const beforeRender=canalWater(root,sky,clock,quality,drops);
  // The navigation layer already contains all twenty treads. Do not
  // draw them a second time as shoulder-high obstacles on the radar.
  for(let j=topdown.length-1;j>=0;j--){
    const b=topdown[j];
    if(!b.z&&b.hz===3.2&&Math.abs(b.x)<9)topdown.splice(j,1);
  }
  const physical=colliders.filter(b=>!b.actorOnly);
  indexStaticBrushes(physical,bounds);
  indexStaticBrushes(colliders,bounds);
  root.updateMatrixWorld(true);scene.add(root);report(1);
  // The spawn yards face their respective exits, not the blank rear of the tea shop.
  const spawns={player:west,enemy:east};
  return {name:'烟雨水巷',source:'canal',bounds,colliders,physical,obstacles,topdown,visuals:[root],spawns,
    spawnYaws:{player:west.map(([x,,z])=>Math.atan2(x+33,z-Math.sign(z)*7.2))},
    floorY:-3,voidY:-1.18,stepHeight:.43,footSupportRadius:.13,
    navigationMaxHeight:1.81,navigationStep:.5,navigationLinkClimb:.43,
    smoothGroundTransitions:true,groundSnap:.22,uphillViewRecovery:3.7,downhillViewRecovery:3.7,
    film,prepareRender(r,scene){film.prepare(r,scene,this)},
    setQuality(level,recovery){quality.level=level;quality.recovery=recovery},
    setActive(active){if(!active){film.release();beforeRender.release()}},
    footMaterialAt:(x,y,z)=>canalFoot(x,y,z,puddle),placeName:canalName,beforeRender,
    siteEvents,update(t){clock.value=t;siteEvents.update(t)},
    background:sky,environment:sky,fog:new T.FogExp2(0x799ab1,.0167),
    renderLook:{sunPosition,sunIntensity:2.12,sunColor:0xc5defc,exposure:1.14,
      hemiIntensity:1.53,hemiSky:0xc0deff,hemiGround:0x817269}};
}
