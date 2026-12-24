import {dragonRig} from './editions/zhulong.js';
import {forgedFrame,dragonFrame} from './original_forging.js';
import {isForged} from './editions/catalog.js';
import {signature,present} from './ultimate.js';
import {legend} from './editions/legends.js';
import {m4Ultimate,m4Forms} from './editions/m4_ultimate.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {crest} from './editions/crest.js';
import {alignAssembly} from './editions/metal.js';
import {serviceKit} from './editions/service.js';

const paint={
  ak:[0x344052,0xdf3921,0xba67ff],cfv_m4a1:[0xc3ab81,0x9cc3da,0x59d3cb],
  barrett:[0x959267,0xdfab65,0xff6428],cfv_deagle:[0xc4d3da,0xe88748,0xff5941]
};
const themes={
  eclipse:[0x271c43,0x9875c8,0xbf69ff],solar:[0x241c19,0xebaf43,0xff862c],
  imperial:[0x281a16,0xffc253,0xff3a20],aurora:[0x114263,0xb8faff,0x45edff],
  thunder:[0x102041,0x5c94d2,0x71dfff]
};
export const theme=(id,skin)=>id==='barrett'&&skin==='imperial'?'solar':skin;
export function hue(id,skin,lv){
  return lv===8?0xff681b:lv<5?paint[id]?.[lv-2]:themes[theme(id,skin)]?.[2];
}

// Static pieces are welded per material and moving assembly. Only the
// hinges, rotating rings and facets need separate transforms during play.
function assembly(root){
  const groups=new Map();
  function add(geo,mat,x,y,z,rx=0,ry=0,rz=0){
    geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);
    if(!groups.has(mat))groups.set(mat,[]);
    groups.get(mat).push(geo.index?geo.toNonIndexed():geo);
  }
  return {add,finish(){
    for(const [mat,list] of groups){
      const mesh=new T.Mesh(mergeGeometries(list),mat);mesh.name='forge-inlay';root.add(mesh);
    }
  }};
}
// Profiles follow the same forward/up millimetre stations as the original
// receivers. Each part is joined to the receiver or to the moving magazine.
const fittings={
  // fore-end start/end, centre, half height/width; rear comb; barrel jacket;
  // magazine shoe endpoints and half width
  ak:[[228,360,83,35,24],[-268,-96,84,23],[448,578,86,12],[180,-128,228,-85,19]],
  cfv_m4a1:[[178,347,85,31,33],[-227,-110,104,26],[434,553,85,12],[88,-111,159,-96,18]],
  barrett:[[320,614,86,35,37],[-282,-115,122,35],[665,922,92,20],[84,-69,218,-84,28]],
  cfv_deagle:[[81,190,67,21,18],null,null,[-44,-68,4,-70,20]]
};
function build(view,id,skin,lv){
  if(lv===8)return dragonRig(view,dragonFrame());
  if(lv===7&&(id==='ak'||id==='barrett'||(id==='cfv_m4a1'&&skin==='imperial')))
    return legend(view,id,skin,assembly);
  if(id==='cfv_m4a1'&&lv===7&&Object.hasOwn(m4Forms,skin))return m4Ultimate(view,skin,assembly);
  if(lv>=6)return crest(view,id,theme(id,skin),lv,assembly,fittings[id]);
  return serviceKit(view,lv);
}

export function evolutionRig(view,frame){
  const id=view.id;
  if(!fittings[id])return null;
  const stock=view.parts.map(m=>m.material),cache=new Map();
  const receiver=view.gun;
  let active,frames,forged=false;
  return (skin,lv,time,stage,fx)=>{
    const key=skin+'-'+lv;
    const next=isForged(id,skin,lv);
    if(next!==forged){
      frames??=forgedFrame(view.parts,id==='ak');
      for(const bind of frames)bind(next);
      forged=next;
    }
    if(receiver?.userData?.flatTopCount){
      const count=lv===7&&skin==='aurora'?receiver.userData.flatTopCount:Infinity;
      if(receiver.geometry.drawRange.count!==count)receiver.geometry.setDrawRange(0,count);
    }
    if(active){active.group.visible=active.badge.visible=false}
    if(lv===1||lv===5){
      if(lv===1)view.parts.forEach((m,i)=>m.material=stock[i]);
      active=null;return;
    }
    if(lv<5)view.parts.forEach((m,i)=>m.material=stock[i]);
    if(!cache.has(key)){
      const item=build(view,id,skin,lv);
      const materials=new Set(item.mats);
      for(const root of [item.group,item.badge])root.traverse(m=>{if(m.isMesh)materials.add(m.material)});
      for(const mat of materials)alignAssembly(mat,frame);
      cache.set(key,item);
    }
    active=cache.get(key);
    if(active.mats)view.parts.forEach((m,i)=>m.material=active.mats[i]);
    active.group.visible=active.badge.visible=true;
    active.step(time,lv>=7?stage:0,fx);
    return active.contacts;
  };
}

// Apply to the grip frame before sampling the hands, so both grips follow
// the same transform. Original clip timing and magazine events stay intact.
export function evolutionMotion(view,skin,lv){
  if(lv<6||!(view.clip==='select'||view.clip==='reload'))return;
  const t=T.MathUtils.clamp(view.seconds/view.duration(view.clip),0,1);
  const form=signature(view.id,skin,lv);
  if(form&&view.clip==='select'){
    present(view.body,form,t);
    view.root.updateMatrixWorld(true);
    return;
  }
  if(lv===8){
    const roll=(a,b,c,d)=>T.MathUtils.smoothstep(t,a,b)*(1-T.MathUtils.smoothstep(t,c,d));
    const cup=roll(.012,.16,.51,.695),lock=roll(.445,.514,.518,.59),rack=roll(.56,.70,.74,.96);
    const b=view.body;
    b.rotation.z+=.168*cup-.081*lock-.172*rack;
    b.rotation.y+=.067*cup-.084*rack;
    b.rotation.x+=.048*lock-.034*cup;
    b.position.x-=.021*cup;b.position.y+=.015*cup+.012*lock;
    b.position.z+=.022*rack-.015*cup;
    view.root.updateMatrixWorld(true);
    return;
  }
  if(isForged(view.id,skin,lv)){
    // Rotate the well into the off hand. The shoe seats at .525 and
    // the receiver rocks back into the shoulder on the rack stroke.
    const ramp=(a,b)=>T.MathUtils.smoothstep(t,a,b);
    const tilt=ramp(.018,.157)*(1-ramp(.52,.752));
    const seat=ramp(.463,.525)*(1-ramp(.525,.613));
    const rack=ramp(.601,.722)*(1-ramp(.74,.934));
    const body=view.body;
    body.rotation.z+=.237*tilt-.084*seat-.119*rack;
    body.rotation.y-=.092*tilt+.036*rack;
    body.rotation.x+=.047*seat-.041*rack;
    body.position.x-=.026*tilt;body.position.y+=.018*tilt+.012*seat;
    body.position.z-=.022*tilt-.011*rack;
    view.root.updateMatrixWorld(true);
    return;
  }
  const draw=view.clip==='select',blend=Math.sin(Math.PI*t)**2*(lv===7?1:.54);
  const style=theme(view.id,skin),swing=style==='thunder'?-.18:style==='aurora'?.24:style==='solar'?.09:.15;
  view.body.rotation.z+=swing*blend*(draw?1.25:Math.cos(Math.PI*t));
  view.body.rotation.y+=blend*(draw?-.055:.032);
  view.body.position.y+=blend*(draw?.012:.009);
  view.root.updateMatrixWorld(true);
}
