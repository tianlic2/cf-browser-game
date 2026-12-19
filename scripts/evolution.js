import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {weapons} from './progression.js';

// Dimensions in the same grip frame as original_armory, measured in metres.
const fit={
  ak:[.024,.077,.055,.344,.615,1],cfv_m4a1:[.024,.077,.05,.337,.592,1],
  barrett:[.037,.091,.107,.486,1.08,1.42],cfv_deagle:[.017,.062,.04,.137,.211,.50]
};
const paint={
  ak:[0x344052,0xdf3921,0xba67ff],cfv_m4a1:[0xbfcbd8,0x71cdf8,0x2cdfff],
  barrett:[0x76868f,0xe0ad58,0xff6428],cfv_deagle:[0xc4d3da,0xe88748,0xff5941]
};
const themes={
  eclipse:[0x271c43,0x9875c8,0xbf69ff],solar:[0x241c19,0xebaf43,0xff862c],
  imperial:[0x281a16,0xffc253,0xff3a20],aurora:[0x114263,0xb8faff,0x45edff],
  thunder:[0x102041,0x5c94d2,0x71dfff]
};
export const theme=(id,skin)=>id==='barrett'&&skin==='imperial'?'solar':skin;
export function hue(id,skin,lv){
  return lv<5?paint[id]?.[lv-2]:themes[theme(id,skin)]?.[2];
}

// Keep the authored machining, moving magazine and sight glass. Tint in
// grip coordinates so receiver cuts line up across separate moving parts.
function coating(stock,id,lv){
  const m=stock.clone(),original=stock.onBeforeCompile.bind(stock);
  m.customProgramCacheKey=()=>stock.customProgramCacheKey()+'-rank-'+lv;
  m.onBeforeCompile=(s,r)=>{
    original(s,r);
    s.uniforms.enamel={value:new T.Color(paint[id][lv-2])};
    s.vertexShader='attribute vec3 atelierPos; varying vec3 workshopUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworkshopUV=atelierPos;');
    s.fragmentShader='uniform vec3 enamel; varying vec3 workshopUV;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float u=workshopUV.x, v=workshopUV.y;
      float seam=abs(fract(11.*u+v*1.8)-.5);
      float plate=smoothstep(.21,.24,u)*(1.-smoothstep(.80,.82,v));
      float grain=dot(diffuseColor.rgb,vec3(.36,.52,.12));
      vec3 steel=vec3(.58,.72,.86)*grain;
      vec3 finish=mix(steel,enamel*(.14+grain*2.1),${lv===2?'.36':lv===3?'(.13+.76*step(.31,seam))*plate':'(.06+.8*step(.442,seam))*plate'});
      diffuseColor.rgb=mix(finish,diffuseColor.rgb,step(.976,vMapUv.y));
      roughnessFactor*=.8;
    `);
  };
  return m;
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
const metal=(color,roughness=.28)=>new T.MeshStandardMaterial({color,roughness,metalness:.66});
function blade(length,height,thickness,sweep=.23){
  const shape=new T.Shape();
  shape.moveTo(0,0);shape.lineTo(length*sweep,height);shape.lineTo(length,height*.78);
  shape.lineTo(length*.74,0);shape.closePath();
  return new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:true,bevelSegments:2,
    bevelThickness:thickness*.25,bevelSize:thickness*.26,curveSegments:1});
}
function build(view,id,skin,lv){
  const [width,h,base,front,muzzle,k]=fit[id],style=theme(id,skin);
  const advanced=lv>=6,ultimate=lv===7;
  const polar=style==='aurora',arc=style==='thunder',royal=style==='imperial',sun=style==='solar';
  const [dark,edge,accent]=themes[style]||[0x212a38,paint[id][lv-2],paint[id][lv-2]];
  const shell=metal(dark),trim=metal(edge,.21),light=new T.MeshBasicMaterial({color:accent});
  const white=metal(royal?0xffefc6:polar?0xd2fbff:arc?0x83bedf:0x555066,.22);
  const crystal=new T.MeshStandardMaterial({color:accent,roughness:.14,metalness:.32,emissive:accent,emissiveIntensity:.36,flatShading:true});
  const group=new T.Group(),fixed=assembly(group),wings=[],wheels=[],shards=[];
  group.name='evolution-'+style+'-'+lv;
  const add=fixed.add,box=(x,y,z)=>new T.BoxGeometry(x,y,z);
  const ring=(r,t)=>new T.TorusGeometry(r,t,6,36);
  const facet=(x,y,z)=>new T.OctahedronGeometry(1).scale(x,y,z);
  const small=lv<5?trim:light;
  for(const sign of [-1,1]){
    const x=sign*width;
    // Serialized receiver badge, brushed chevrons and recessed energy strip.
    add(box(.003,.022*k,.111*k),shell,x,h,-base);
    for(let j=0;j<lv;j++)add(box(.004,.012*k,.0026*k),small,x+sign*.002,h,-base+(.045-j*.008)*k,.38);
    add(box(.004,.002*k,.077*k),lv>=4?light:trim,x+sign*.001,h+.009*k,-base-.014*k);
    if(lv>=3){
      for(let i=0;i<4;i++)add(blade(.031*k,.019*k,.002*k),i===2?trim:shell,x,h-.009*k,-base-(.076+i*.034)*k,0,Math.PI/2);
      add(box(.005*k,.003*k,.16*k),lv>=4?light:trim,x,h+.014*k,-base-.126*k);
    }
    if(!advanced)continue;
    const sx=x+sign*.007*k,station=base+.022*k;
    // Faceted housing and a concentric bearing with independently rotating teeth.
    add(facet(.012*k,.034*k,.064*k),shell,sx,h,-station);
    add(ring(.022*k,.003*k),trim,sx+sign*.009*k,h,-station,0,Math.PI/2);
    add(facet(.011*k,.016*k,.016*k),crystal,sx+sign*.01*k,h,-station);
    const wheel=new T.Group();group.add(wheel);wheels.push(wheel);
    wheel.position.set(sx+sign*.013*k,h,-station);
    const rotor=assembly(wheel);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      rotor.add(box(.002*k,.005*k,.0022*k),j%3?trim:light,0,Math.cos(a)*.020*k,Math.sin(a)*.020*k,a);
    }
    rotor.finish();
    const wing=new T.Group();group.add(wing);wings.push({wing,sign});
    wing.position.set(sx,h+.004*k,-front);
    const parts=assembly(wing);
    const count=ultimate?7:4;
    for(let i=0;i<count;i++){
      const u=i/count,z=(i*.027-.031)*k,y=(royal?.013:.006)*u*k;
      const len=(arc?.069:sun?.085:royal?.105:polar?.092:.08)*k*(1-.4*u);
      const rise=(ultimate?.042:.024)*k*(1.08-.55*u);
      if(polar||style==='eclipse'){
        parts.add(facet(.01*k,rise*.61,len*.63),i%2?crystal:white,0,y,z,-.38);
        parts.add(facet(.011*k,.003*k,len*.52),light,0,y,z,-.38);
      }else{
        parts.add(blade(len,rise,.006*k,royal?.55:.22),i%2&&ultimate?white:trim,0,y-rise*.32,z,-.1,-Math.PI/2);
        parts.add(blade(len*.8,rise*.65,.007*k),shell,sign*.002*k,y-rise*.29,z,-.1,-Math.PI/2);
        parts.add(box(.013*k,.002*k,len*.68),light,0,y+.003*k,z+len*.41,-.1);
      }
    }
    // Swept crowns read from the side even at rest. Keep the centreline
    // clear and flatten the heavy rifle bank below the scope.
    if(ultimate){
      const n=arc?3:polar?6:5;
      for(let i=0;i<n;i++){
        const u=i/(n-1),len=(arc?.153:polar?.142:sun?.097:.163)*k*(1-u*.48);
        const rise=(sun?.013:arc?.010:.020)*k;
        const x=sign*(.006+.004*u)*k,y=(.012+.012*u)*k,z=(-.053+.096*u)*k;
        const a=-(sun?.29:arc?.19:polar?.52:.39)-u*(sun?.26:arc?.28:.56);
        if(polar||style==='eclipse'){
          parts.add(facet(.010*k,rise*.51,len*.57),i%2?crystal:white,x,y-Math.sin(a)*len*.47,z+Math.cos(a)*len*.47,a);
          parts.add(facet(.011*k,rise*.12,len*.47),light,x,y-Math.sin(a)*len*.47,z+Math.cos(a)*len*.47,a);
        }else{
          const pin=(l,r,d)=>blade(l,r,d,arc?.14:.47).rotateY(-Math.PI/2);
          parts.add(pin(len,rise,.006*k),trim,x,y,z,a);
          parts.add(pin(len*.91,rise*.61,.008*k),royal?white:shell,x+.001*k,y+.003*k,z,a);
          parts.add(pin(len*.76,rise*.13,.009*k),light,x+.0015*k,y+.004*k,z,a);
          if(arc)parts.add(box(.012*k,.021*k,.01*k),white,x,y-Math.sin(a)*len*.75,z+Math.cos(a)*len*.75,a);
        }
      }
    }
    parts.finish();
    if(ultimate){
      // Tail stock armour and a separate, forward-reaching energy rail.
      add(blade(.128*k,.035*k,.006*k),royal?white:shell,x,h-.017*k,.022*k,0,-Math.PI/2);
      add(box(.008*k,.004*k,.118*k),trim,x,h+.013*k,.073*k);
      add(box(.013*k,.018*k,.167*k),shell,sx,h,-front);
      add(box(.014*k,.003*k,.16*k),light,sx,h+.009*k,-front);
    }
  }
  if(advanced){
    const station=sun?.70:id==='cfv_deagle'?.157:.41;
    for(let j=0;j<(arc?8:3);j++){
      const z=-Math.min(muzzle-.042,station+j*(arc?.012:.019)*k);
      const r=(sun?.024:id==='cfv_deagle'?.032:arc?.027:.024)*k;
      add(ring(r,.0028*k),j%2?light:trim,0,view.anchors.muzzle.position.y,z);
    }
    if(polar||style==='eclipse'||ultimate){
      for(let i=0;i<(ultimate?10:5);i++){
        const gem=new T.Mesh(facet(.004*k,.009*k,.017*k),i%3?crystal:light);
        group.add(gem);shards.push(gem);
      }
    }
  }
  fixed.finish();
  const badge=new T.Group(),mag=view.body.getObjectByName('magazine');
  if(mag&&advanced){
    const mount=assembly(badge);
    for(const sign of [-1,1]){
      const pos=view.anchors.mag.position;
      mount.add(facet(.005*k,.019*k,.014*k),crystal,sign*.014*k,pos.y,pos.z);
      mount.add(ring(.018*k,.002*k),trim,sign*.015*k,pos.y,pos.z,0,Math.PI/2);
    }
    mount.finish();mag.add(badge);
  }
  view.body.add(group);
  const mats=lv<5?view.parts.map(mesh=>coating(mesh.material,id,lv)):null;
  return {group,badge,mats,step(time,stage,fx){
    const clip=view.clip,phase=T.MathUtils.clamp(view.seconds/view.duration(clip),0,1);
    const draw=clip==='select'?1-phase:0,reload=clip==='reload'?Math.sin(Math.PI*phase):0;
    const kick=clip.startsWith('fire')?Math.exp(-view.seconds*15):0;
    const intensity=fx*.5,charge=stage*.22+kick*.8+reload*.7;
    const open=(ultimate?.24:.09)+intensity*(stage>=2?.66:.0)+.55*reload+.45*kick+.85*draw;
    for(const {wing,sign} of wings){
      wing.rotation.z=-sign*(.13+open*.57);
      wing.rotation.x=-.09*reload-.065*kick-.045*stage*intensity;
      wing.rotation.y=sign*(.035+open*.18);
      wing.position.y=h+.004*k+(.024*reload+.009*kick)*k;
    }
    for(const [i,w] of wheels.entries())w.rotation.x=time*(sun?2:1)*(1+stage*.3)*(i?1:-1)+phase*reload*6;
    for(const [i,g] of shards.entries()){
      const a=i*2.4+time*(1+stage*.15);
      const r=k*(.034+.008*Math.sin(i+time)+open*.018+draw*.115+reload*.042);
      g.position.set(Math.cos(a)*r,h+Math.sin(a)*r,-front+k*(.16*i/shards.length-.03));
      g.rotation.set(a,a*.6,i+time);g.visible=fx>0;
    }
    group.scale.setScalar(1-.35*draw);
    light.color.setHex(accent).multiplyScalar(.65+intensity*(.47+.21*Math.sin(time*3)+charge));
    crystal.emissiveIntensity=.18+intensity*(.34+charge);
    badge.rotation.z=reload*(polar?.34:arc?-.22:.14);
    badge.scale.setScalar(1+reload*(ultimate?.32:.12));
  }};
}

export function evolutionRig(view){
  const id=view.id;
  if(!fit[id])return null;
  const stock=view.parts.map(m=>m.material),cache=new Map();
  let active;
  return (skin,lv,time,stage,fx)=>{
    const key=skin+'-'+lv;
    if(active){active.group.visible=active.badge.visible=false}
    if(lv===1||lv===5){
      if(lv===1)view.parts.forEach((m,i)=>m.material=stock[i]);
      active=null;return;
    }
    if(lv<5)view.parts.forEach((m,i)=>m.material=stock[i]);
    if(!cache.has(key))cache.set(key,build(view,id,skin,lv));
    active=cache.get(key);
    if(active.mats)view.parts.forEach((m,i)=>m.material=active.mats[i]);
    active.group.visible=active.badge.visible=true;
    active.step(time,lv===7?stage:0,fx);
  };
}

// Apply to the grip frame before sampling the hands, so both grips follow
// the same transform. Original clip timing and magazine events stay intact.
export function evolutionMotion(view,skin,lv){
  if(lv<6||!(view.clip==='select'||view.clip==='reload'))return;
  const t=T.MathUtils.clamp(view.seconds/view.duration(view.clip),0,1);
  const draw=view.clip==='select',blend=Math.sin(Math.PI*t)**2*(lv===7?1:.54);
  const style=theme(view.id,skin),swing=style==='thunder'?-.18:style==='aurora'?.24:style==='solar'?.09:.15;
  view.body.rotation.z+=swing*blend*(draw?1.25:Math.cos(Math.PI*t));
  view.body.rotation.y+=blend*(draw?-.055:.032);
  view.body.position.y+=blend*(draw?.012:.009);
  view.root.updateMatrixWorld(true);
}
