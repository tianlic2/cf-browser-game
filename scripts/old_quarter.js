import * as T from 'three';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {glazing} from './field_breakage.js';
import {makeKit} from './foundry_kit.js';
import {streetLight,districtShader} from './quarter_finishes.js';
import {archStones,facadePanels} from './quarter_masonry.js';
import {cargoJoinery,closeCrateEdges} from './quarter_joinery.js';
import {indexMasonry} from './ruins_geometry.js?v=palace-2';
import {outdoorBatches} from './ruins_outdoors.js';
import {dawn} from './ruins_dawn.js?v=palace-3';
import {indexStaticBrushes,brushCandidates,brushBottom,brushTop} from './brush_collision.js?v=ruins-1';
import {buildWalkSurfaces} from './goldsrc_surface.js';

import {grainMap,packDetails} from './ruins_finish.js?v=palace-3';
import {ivyAtlas} from './ruins_ivy.js?v=quarter-1';

const sun=[-73,49,38],pi=Math.PI;
async function archive(key){
  const version=key==='survey'?'1':'stone-2';
  const r=await fetch(new URL('../assets/ui/field/quarter-'+key+'.u8?v='+version,import.meta.url));
  if(!r.ok)throw Error('街区数据加载失败 '+key);
  return gunzipSync(new Uint8Array(await r.arrayBuffer()));
}

function meshWire(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');g.strokeStyle='#ccc';g.lineWidth=5;
  g.beginPath();g.moveTo(0,0);g.lineTo(128,128);g.moveTo(128,0);g.lineTo(0,128);g.stroke();
  const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(4,4);return map;
}

async function finishes(){
  const materials={},images=new Map(),loader=new T.TextureLoader();
  const load=key=>{
    if(!images.has(key)){
      const path=key.startsWith('quarter-')?'ui/field/':'lingyin/temple-textures/';
      images.set(key,loader.loadAsync(new URL('../assets/'+path+key+'.webp',import.meta.url).href).then(t=>{
        t.wrapS=t.wrapT=T.RepeatWrapping;
        if(/albedo|Diffuse/.test(key))t.colorSpace=T.SRGBColorSpace;
        t.anisotropy=8;return t;
      }));
    }
    return images.get(key);
  };
  const grain=grainMap();
  const [field,baked]=await Promise.all([archive('sky'),archive('contact')]);
  const light=streetLight(field,sun);
  const header=new DataView(baked.buffer,baked.byteOffset,4).getUint32(0,true)+4;
  const [width,height,layout]=JSON.parse(new TextDecoder().decode(baked.subarray(4,header)));
  const contact=new T.DataTexture(baked.subarray(header),width,height,T.RedFormat);
  contact.minFilter=contact.magFilter=T.LinearFilter;contact.needsUpdate=true;
  async function mat(id,color,texture,scale=.45,props={}){
    const opts={color,roughness:.9,vertexColors:true,side:T.DoubleSide,...props};
    if(texture?.startsWith('quarter-')){
      [opts.map,opts.normalMap,opts.roughnessMap]=await Promise.all(
        ['Diffuse','nor_gl','arm'].map(channel=>load(texture+'-'+channel)));
      opts.normalScale=new T.Vector2(scale,scale);
      opts.roughness=.98;
    }else if(texture){
      const family=texture.split('-')[0];
      [opts.map,opts.normalMap,opts.roughnessMap]=await Promise.all([load(texture+'-albedo'),load(family+'-normal'),
        family==='roof'?null:load(family+'-roughness')]);
      opts.normalScale=new T.Vector2(scale,scale);
    }
    const m=materials[id]=new T.MeshStandardMaterial(opts);
    m.defaultAttributeValues={contactUV:[0,0],reveal:[8,8]};
    if(id==='asphalt'||id==='sand')m.defines.COBBLES=1;
    if(id==='wood')m.defines.BEAMS=1;
    if(id==='concrete')m.defines.ASHLAR=1;
    const flag=({concrete:'RENDER',cutstone:'RENDER',glass:'PANES',strap:'METAL_TRIM',steel:'METAL_TRIM',brick:'MORTAR',timber:'CARGO',lime:'WHITEWASH',asphalt:'PAVEMENT',sand:'PAVEMENT',slab:'PAVEMENT'})[id];
    if(flag)m.defines[flag]=1;
  }
  await Promise.all([
    mat('lime',0xfffcf7,'quarter-lime',.72),mat('slab',0xe1dbcc,'courtyard',.64),mat('concrete',0xd7d2bb,'stone',.52),
    mat('brick',0xf2dfce,'quarter-brick',.92),mat('asphalt',0xd0cdc7,'quarter-flags',.98),
    mat('wood',0xbfa588,'quarter-case',.43),mat('packing',0xb19370,'quarter-case',.48),
    mat('timber',0xfff6ed,'quarter-oak',.73),mat('cutstone',0xe6dfcc,'stone',.39),
    mat('strap',0x495053,null,0,{metalness:.62,roughness:.49}),mat('zinc',0xaaa99c,null,0,{metalness:.76,roughness:.36}),mat('teal',0xf0f9fa,'wood-teal',.33),
    mat('roof',0xb2bfcb,'roof',.47),mat('sand',0xb8b2a2,'quarter-flags',.61),
    mat('steel',0x778588,'plaster',.15,{metalness:.48,roughness:.63}),
    mat('rust',0xbc7251,'plaster',.24,{metalness:.38,roughness:.73}),
    mat('glass',0x45616b,null,0,{roughness:.28,metalness:.45,envMapIntensity:.57}),
    mat('grate',0x535453,null,0,{map:meshWire(),alphaTest:.28}),
    mat('cream',0xdcc9a2),mat('red',0xa83e21),mat('ochre',0xe3a438),
    mat('lamp',0xffefb6,null,0,{emissive:0xff9b49,emissiveIntensity:1.5}),
    mat('water',0x396166,null,0,{roughness:.37,transparent:true,opacity:.72,depthWrite:false})
  ]);
  await packDetails(materials);
  const apply=districtShader(contact,light,grain,materials.brick);
  for(const m of Object.values(materials)){
    if(m.userData.packedGrain)m.defines.STREET_DETAIL=1;
    m.onBeforeCompile=apply;
  }
  return {materials,layout,width,height};
}

function section([kind,axis,ix,iy,iz,d,rings]){
  const N=[ix/1e4,iy/1e4,iz/1e4],a=axis===0?1:0,b=axis===2?1:2;
  const vertices=[];
  const paths=rings.map(coords=>{
    const points=[];
    for(let j=0;j<coords.length;j+=2){
      const u=coords[j]/1e4,v=coords[j+1]/1e4;
      const p=[];p[a]=u;p[b]=v;p[axis]=(d/1000-u*N[a]-v*N[b])/N[axis];
      vertices.push(p);points.push(new T.Vector2(u,v));
    }
    return points;
  });
  const triangles=T.ShapeUtils.triangulateShape(paths[0],paths.slice(1));
  if(N[axis]*(axis===1?-1:1)<0)for(const f of triangles)[f[1],f[2]]=[f[2],f[1]];
  return {kind,N,plane:d/1000,vertices,triangles,paths,axis};
}

const finish={lime:'lime',brick:'brick',base:'concrete',yard:'asphalt',case:'packing',wood:'wood',plant:'teal',
  entry:'teal',steel:'steel',tank:'rust',roof:'roof',sand:'sand',grid:'grate',glass:'glass',sash:'glass',water:'water'};
function surface(s){
  const {N:[nx,ny,nz],kind,plane}=s;
  if(kind==='yard'&&Math.abs(ny)<.7)return 'concrete';
  if(kind==='lime'&&ny>.8)return 'slab';
  if(kind==='lime'&&ny===0){
    const tones=[0xf7e1c2,0xc1d4d7,0xdbb48d,0xd2cfc2,0xa5c2bb];
    return ['lime',tones[Math.abs(Math.round(plane*19+nx*5+nz*7))%tones.length]];
  }
  return finish[kind];
}

// Work in a panel's own tangent frame. A rectangle is valid only if it
// is entirely on masonry, including around oblique lintels and openings.
function dress(kit,{kind,N:[nx,ny,nz],plane,paths,axis},random,vines,corners){
  if(ny!==0||!['lime','brick','base','yard','case','grid','sash','entry','steel','wood'].includes(kind))return;
  const loops=paths.map(path=>path.map(p=>axis===0?[(plane*nz-p.y)/nx,p.x]:
    [(p.x-plane*nx)/nz,p.y]));
  const us=loops[0].map(p=>p[0]),ys=loops[0].map(p=>p[1]);
  const l=Math.min(...us),r=Math.max(...us),lo=Math.min(...ys),hi=Math.max(...ys);
  const span=r-l,H=hi-lo,mid=(l+r)/2,Y=(hi+lo)/2,yaw=Math.atan2(nx,nz);
  if(span<.55||H<.4)return;
  const at=(u,y,v)=>[nx*(plane+v)+nz*u,y,nz*(plane+v)-nx*u];
  const panel=(u,y,v,w,h,d,m)=>kit.box(...at(u,y,v),w,h,d,m,yaw);
  function inside(u,y){
    let ok=false;
    for(const loop of loops){
      let [a,b]=loop.at(-1);
      for(const [x,z] of loop){
        if((z>y)!==(b>y)&&u<(a-x)*(y-z)/(b-z)+x)ok=!ok;
        a=x;b=z;
      }
    }
    return ok;
  }
  function fits(u,y,w,h){
    const x0=u-w*.5+.002,x1=u+w*.5-.002,y0=y-h*.5+.002,y1=y+h*.5-.002;
    if(!inside(x0,y0)||!inside(x1,y0)||!inside(x1,y1)||!inside(x0,y1)||!inside(u,y))return false;
    for(const ring of loops){
      let [a,b]=ring.at(-1);
      for(const [x,z] of ring){
        if(Math.max(a,x)>x0&&Math.min(a,x)<x1&&Math.max(b,z)>y0&&Math.min(b,z)<y1){
          if(a===x||b===z)return false;
          const t0=(x0-x)/(a-x),t1=(x1-x)/(a-x),s0=(y0-z)/(b-z),s1=(y1-z)/(b-z);
          if(Math.max(0,Math.min(t0,t1),Math.min(s0,s1))<Math.min(1,Math.max(t0,t1),Math.max(s0,s1)))return false;
        }
        a=x;b=z;
      }
    }
    return true;
  }
  const band=(u,y,w,h,d,m)=>panel(u,y,d/2,w,h,d,m);
  function frame(u,y,w,h,t,d,m){
    for(const f of [-1,1]){
      band(u+f*(w-t)/2,y,t,h,d,m);
      band(u,y+f*(h-t)/2,w-2*t,t,d,m);
    }
  }
  if(kind==='lime'&&loops[0].length>=8)archStones(kit,at,loops,inside,lo);
  if(kind==='case'){
    // Faces of stacked crates may form a single stepped polygon.
    // Slice at each ledge first so an offset upper crate also gets a frame.
    const levels=[...new Set(ys)].sort((a,b)=>a-b);
    for(let j=1;j<levels.length;j++){
      const low=levels[j-1],high=levels[j],rows=Math.max(1,Math.round((high-low)/1.95)),h=(high-low)/rows;
      if(h<.52)continue;
      const cuts=[];
      for(const loop of loops){
        let [a,b]=loop.at(-1);
        const y=(low+high)/2;
        for(const [u,v] of loop){
          if((v>y)!==(b>y))cuts.push(u+(a-u)*(y-v)/(b-v));
          a=u;b=v;
        }
      }
      cuts.sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i+=2){
        const width=cuts[i]-cuts[i-1],cols=Math.max(1,Math.round(width/1.95)),w=width/cols;
        if(w<.54)continue;
        for(let col=0;col<cols;col++)for(let row=0;row<rows;row++){
          const x=cuts[i-1]+w*(col+.5),y=low+h*(row+.5);
          if(fits(x,y,w,h))cargoJoinery(kit,at,yaw,x,y,w,h,1+Math.abs(Math.round(x*23564+plane*1951+y*387581)),corners);
        }
      }
    }
    return;
  }
  if(kind==='grid'){
    if(fits(mid,Y,span,H)){
      frame(mid,Y,span,H,.038,.042,'steel');
      for(let u=l+2.5;u<r-.2;u+=2.5)band(u,Y,.041,H,.05,'steel');
    }
    return;
  }
  function windowBay(u,y,w,h,shutters){
    const tint=shutters?'teal':'steel';
    // Limestone reveals, stepped drip ledge, galvanized returns and sill brackets.
    for(const k of [-1,1]){
      band(u+k*(w*.5+.036),y,.082,h+.15,.129,'cutstone');
      panel(u+k*w*.328,y-h*.5-.119,.082,.115,.17,.137,'cutstone');
    }
    band(u,y+h*.5+.092,w+.25,.118,.172,'cutstone');
    band(u,y+h*.5+.166,w+.31,.047,.22,'cutstone');
    if(kit.windows){
      band(u,y,w,h,.014,['steel',0x2d343b]);
      kit.windows.push({center:at(u,y,.036),w,h,yaw,count:Math.max(2,Math.round(w/.52))});
    }else band(u,y,w,h,.045,'glass');
    frame(u,y,w,h,.087,.116,tint);
    const count=Math.max(2,Math.round(w/.52));
    for(let i=1;i<count;i++)band(u+w*(i/count-.5),y,.036,h-.12,.085,tint);
    band(u,y+h*.16,w-.13,.048,.091,tint);
    band(u,y-h/2-.02,w+.28,.105,.245,'cutstone');
    band(u,y-h/2-.079,w+.22,.032,.183,'steel');
    band(u,y+h/2+.035,w+.09,.094,.15,tint);
    if(shutters)for(const k of [-1,1]){
      const x=u+k*(w*.5+.2);
      band(x,y,.33,h,.075,'teal');
      for(let i=-5;i<=5;i++)panel(x,y+h*i*.077,.081,.302,.069,.054,'teal');
      for(const k of [-1,1])panel(x,y+h*k*.36,.113,.32,.054,.017,'strap');
    }
  }
  if(kind==='sash'||kind==='entry'){
    if(fits(mid,Y,span,H)){
      if(kind==='sash')windowBay(mid,Y,span,H,false);
      else{
        frame(mid,Y,span,H,.102,.12,'steel');
        band(mid,Y,.056,H,.063,'steel');
        for(const f of [-1,1])band(mid+f*span*.25,Y-.17,span*.46,.09,.086,'steel');
      }
    }
    return;
  }
  if(span<1.3||H<.77)return;
  const bays=Math.ceil(span/3.7),w=span/bays;
  const masonry=['lime','brick','yard','base'].includes(kind),industrial=kind==='steel';
  for(let i=0;i<bays;i++){
    const u=l+(i+.5)*w;
    if(fits(u,hi-.1,w,.19)){
      band(u,hi-.068,w,.124,.135,masonry?'concrete':'steel');
      band(u,hi-.157,w,.042,.088,'steel');
      if(masonry&&H>3.55&&hi>4.5&&fits(u,hi-.26,w,.5)){
        band(u,hi-.041,w,.078,.257,'cutstone');
        band(u,hi-.261,w,.114,.117,'cutstone');
        const n=Math.ceil(w/.42);
        for(let j=0;j<n;j++)band(u-w*.5+(j+.5)*w/n,hi-.199,.128,.198,.193,'cutstone');
      }
    }
    if(fits(u,lo+.16,w,.32)){
      if(masonry&&lo<7.75&&H>1.15){
        const steps=Math.max(1,Math.round(w/1.22)),pitch=w/steps;
        kit.face([at(u-w*.5,lo,.044),at(u+w*.5,lo,.044),at(u+w*.5,lo+.271,.044),at(u-w*.5,lo+.271,.044)],'concrete');
        for(let j=0;j<steps;j++){
          const a=u-w*.5+j*pitch+.005,b=a+pitch-.01;
          const stone=['cutstone',[0xdad1c0,0xf6e4cd,0xe7dfd4][(i*7+j)%3]];
          const p=[[.003,.066],[.209,.066],[.224,.081],[.25,.081],[.273,.041]];
          for(let t=1;t<p.length;t++){
            const [h,z]=p[t-1],[h2,z2]=p[t];
            kit.face([at(a,lo+h,z),at(b,lo+h,z),at(b,lo+h2,z2),at(a,lo+h2,z2)],stone);
          }
          for(const x of [a,b]){
            const side=[at(x,lo+.003,0),at(x,lo+.003,.066),at(x,lo+.25,.081),at(x,lo+.273,0)];
            kit.face(x===a?side:side.reverse(),stone);
          }
        }
      }else{
        band(u,lo+.116,w,.23,.052,masonry?'concrete':'steel');
        band(u,lo+.251,w,.049,.078,masonry?'concrete':'steel');
      }
    }
    if(industrial&&fits(u,Y,w,H)){
      kit.sheet(...at(u,Y,.014),w-.023,H-.025,'steel',yaw,Math.ceil(w/.24),.024);
    }
    if(!masonry)continue;
    if(H>3.2&&fits(u,lo+.51,w,1.02)&&kind!=='base'){
      band(u,lo+.487,w,.95,.033,'brick');
      band(u,lo+.995,w,.091,.068,'cutstone');
    }
    if(w>1.95&&H>2.3&&hi>3&&fits(u,hi-1.08,w-.1,2.14)&&random()<.32)
      vines.push({at,u:u-w*.21,y:hi-.04,length:1.1+random()*.92,yaw});
    if(H>3.25&&w>2.1&&fits(u,lo+1.45,w-.23,2.87)&&kind!=='base'&&i===0&&H>5.36){
      // Shallow delivery doors with galvanized canopies and a warm transom.
      const dw=Math.min(w-.33,2.31);
      band(u,lo+1.34,dw,2.65,.058,'teal');
      frame(u,lo+1.34,dw,2.65,.093,.105,'steel');
      for(let j=-2;j<=2;j++)band(u+j*dw/6,lo+1.35,.026,2.48,.066,'steel');
      for(const y of [.25,1.2,2.31])band(u,lo+y,dw,.07,.086,'steel');
      panel(u,lo+2.77,.21,dw+.22,.083,.45,'steel');
      panel(u,lo+2.66,.135,.52,.054,.1,'lamp');
    }
    if(w>2.2&&H>2.85&&hi>4.8&&i===bays-1&&fits(u,hi-1.45,w-.03,2.88)){
      const q=u+w*.34;
      kit.pipe(at(q,hi-2.3,.04),at(q,hi-2.3,.50),.032,'steel');
      kit.pipe(at(q,hi-2.43,.50),at(q,hi-2.29,.50),.204,'steel',10,.057);
      kit.pipe(at(q,hi-2.46,.50),at(q,hi-2.43,.50),.136,'lamp');
    }
    if(w>=2.25&&H>3.5&&kind!=='base'){
      for(let y=hi-1.72;y>lo+(i===0&&H>5.36?3.72:2.1);y-=3.34){
        const shutter=kind==='lime'&&w>2.95&&random()<.47;
        const ww=kind==='brick'?w*.72:1.45;
        if(fits(u,y,ww+(shutter?.9:.21),2.02))windowBay(u,y,ww,1.67,shutter);
      }
    }
    const x=u-w*.5+.12;
    if(H>2&&fits(x,Y,.21,H)&&kind!=='base'){
      if(i===0&&H>3.5){
        kit.pipe(at(x,lo+.11,.096),at(x,hi-.08,.096),.054,'steel');
        for(let y=lo+.52;y<hi-.22;y+=1.71)band(x,y,.17,.072,.16,'steel');
      }else if(kind==='brick'||i===0||bays>3)band(x,Y,.195,H,.10,'concrete');
    }
  }
}


function landmarks({box,beam,ring,pipe,sign}){
  // East switch house: recessed cooling banks and numbered service panels.
  const front=-45.867,x=38.89;
  for(const dir of [-1,1]){
    const z=dir>0?front:-48.802;
    const plate=(u,y,w,h,d,m)=>box(x+u,y,z+dir*d*.5,w,h,d,m);
    for(const u of [-3.76,-1.29,1.29,3.76])plate(u,6.15,.12,3.69,.135,'steel');
    for(const y of [4.49,5.05,7.81,7.97])plate(0,y,7.8,.13,.16,'steel');
    for(const side of [-1,1]){
      plate(side*2.52,6.45,2.2,2.39,.06,'glass');
      for(let i=0;i<15;i++)plate(side*2.52,5.4+i*.149,2.09,.064,.126,'steel');
      for(let i=0;i<6;i++)plate(side*2.52+(i-2.5)*.31,4.78,.135,.21,.099,'ochre');
    }
    plate(0,6.52,2.28,2.58,.07,'red');
    sign(x,6.86,z+dir*.09,2.1,2.35,'A',dir>0?0:pi,'#fff4d4');
    sign(x,5.61,z+dir*.09,1.88,.275,'SUBSTATION  04',dir>0?0:pi);
  }
  for(const side of [-1,1]){
    const wall=x+side*3.904;
    for(let j=0;j<16;j++)box(wall,6.11,-48.58+j*.166,.043,2.76,.069,'steel');
    for(const y of [4.65,7.55,7.94])box(wall,y,-47.337,.081,.095,2.94,'steel');
  }
  for(const f of [-1,1]){
    const u=x+f*2.75;
    box(u,7.92,-47.335,2.09,.21,2.75,'teal');
    for(const dz of [-.93,.93])box(u,8.037,-47.335+dz,2.14,.042,.085,'steel');
  }
  // West cistern. The bands follow the circumference above the support deck.
  const cx=-29.6266,cz=-49.042;
  for(const y of [6.14,6.33,7.79,9.39,9.58])ring(cx,y,cz,3.165,.061,'steel','y',32);
  for(let i=0;i<16;i++){
    const a=i*pi/8,u=cx+Math.sin(a)*3.133,v=cz+Math.cos(a)*3.133;
    box(u,7.87,v,.065,3.51,.066,'steel',a);
  }
  for(let j=0;j<6;j++){
    const a=j*pi/3;
    const feet=[cx+Math.sin(a)*2.12,1.873,cz+Math.cos(a)*2.12];
    box(feet[0],2.02,feet[2],.43,.32,.43,'concrete');
    pipe(feet,[feet[0],6.04,feet[2]],.096,'steel');
    beam([feet[0],3.94,feet[2]],[cx+Math.sin(a)*2.92,6.04,cz+Math.cos(a)*2.92],.082,.129,'steel');
  }
  for(const side of [-1,1])pipe([cx+side*.31,5.99,cz+3.34],[cx+side*.31,10.07,cz+3.34],.039,'steel');
  for(let i=0;i<13;i++)box(cx,6.23+i*.30,cz+3.34,.62,.043,.042,'steel');
  box(cx-3.21,7.79,cz,.087,2.51,2.25,'teal');
  sign(cx-3.265,7.79,cz,1.95,.65,'C–17',-pi/2);
  box(cx-1.26,7.8,cz+2.99,1.58,1.98,.08,'teal',-.4);
  sign(cx-1.29,7.8,cz+3.05,1.37,1.85,'B',-.4);
  for(const h of [6.26,9.46]){
    for(let j=0;j<32;j++){
      const theta=j*pi/16;
      box(cx+Math.sin(theta)*3.17,h,cz+Math.cos(theta)*3.17,.21,.058,.039,'cream',theta);
    }
  }
  pipe([cx+1.7,6,cz+2.82],[cx+1.7,9.88,cz+2.82],.119,'steel',12);
  for(const h of [6.4,8.5,9.52])ring(cx+1.7,h,cz+2.82,.127,.026,'ochre','y',12);
}

function zonePaint(root,sites){
  for(const site of sites){
    const c=document.createElement('canvas');c.width=c.height=512;
    const g=c.getContext('2d');
    g.strokeStyle=g.fillStyle=site.id==='A'?'#ff7039':'#ffd260';
    g.lineWidth=14;g.setLineDash([112,21]);g.beginPath();g.arc(256,256,224,0,2*pi);g.stroke();
    g.font='bold 335px sans-serif';g.textAlign='center';g.fillText(site.id,256,371);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
    const size=site.id==='A'?3.4:2.7;
    const mesh=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshStandardMaterial({
      map:tex,transparent:true,opacity:.78,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,depthWrite:false}));
    mesh.receiveShadow=true;mesh.rotation.x=-pi/2;mesh.position.set(site.x,site.y+.004,site.id==='B'?-45.79:site.z);root.add(mesh);
  }
}

// The canal stairs have narrow sloping stone caps. The boxes next to them
// sit tilted on the bank. Bind the visible top to its own solid once, so
// both the side sweep and the landing use the height nearest the player's feet.
function inclinedFootings(shell,colliders,surfaceAt){
  const tops=[];
  for(const {kind,vertices,N:[nx,ny,nz],plane} of shell){
    if(ny<.8||ny>=1||(kind!=='case'&&kind!=='lime'))continue;
    const xs=vertices.map(p=>p[0]),zs=vertices.map(p=>p[2]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    const span=Math.max(x1-x0,z1-z0),width=Math.min(x1-x0,z1-z0);
    if(kind==='lime'&&(span<2||width>.35))continue;
    const x=(x0+x1)/2,z=(z0+z1)/2;
    const level=(x,z)=>(plane-nx*x-nz*z)/ny;
    const solid=brushCandidates(colliders,x,z,0).find(c=>Math.abs(brushTop(c,x,z)-level(x,z))<.004);
    if(!solid||solid.inclinedTop)continue;
    const curb=kind==='lime';
    const end=curb ? solid.x+solid.hx : x1;
    solid.inclinedTop=(x,z,radius,stepLimit=Infinity)=>{
      // Clamp to the lip, never extrapolate a slope past its ends. The
      // rendered shell, including any cutouts, has the final say.
      let px=Math.max(x0+.0001,Math.min(end-.0001,x));
      const pz=Math.max(z0+.0001,Math.min(z1-.0001,z));
      if((px-x)**2+(pz-z)**2>radius*radius)return -Infinity;
      // When transferring from a tread to the side cap, the downhill
      // heel can reach it first. Keep the same step limit, and sample
      // only the part of the cap under the player's cylinder.
      if(curb&&px<=x1&&level(px,pz)>stepLimit&&nx!==0){
        const heel=(plane-ny*(stepLimit-.002)-nz*pz)/nx;
        if(heel>=x0&&heel<=x1&&Math.abs(heel-x)<=.35)px=heel;
      }
      // The final section of each cap levels out at the landing.
      const expected=Math.min(solid.h,level(px,pz));
      let y=surfaceAt(px,pz,expected+.004);
      // Quantised triangles along the cap have sub-millimetre seams.
      // Try a neighbour on the same cross-section, never a made-up height.
      if(curb&&Math.abs(y-expected)>.004)
        y=surfaceAt(px,pz+(pz<(z0+z1)/2 ? .001 : -.001),expected+.004);
      return Math.abs(y-expected)<.004?y:-Infinity;
    };
    tops.push({height:solid.inclinedTop,curb,x0,x1});
  }
  function inclinedFooting(x,z,low,high,radius,standingY){
    let best=-Infinity;
    for(const top of tops){
      const walking=standingY!==undefined;
      let y=top.height(x,z,radius,walking?high:Infinity);
      if(standingY!==undefined&&top.curb&&!Number.isFinite(y)){
        // Maintain contact at a level edge until the trailing heel clears
        // the solid. Starting a fall earlier causes a lateral ejection.
        const heel=top.height(x,z,.45);
        if(Math.abs(heel-standingY)<.003)y=heel;
        else if(Math.abs(heel-standingY)<.2)y=top.height(x,z,.32);
      }
      if(y>=low&&y<=high&&y>best)best=y;
    }
    return best;
  }
  // W + Space in the same frame starts with a frame-dependent fraction
  // of ground speed. Give a short hop from rest a consistent approach.
  // A running jump keeps its momentum and can still clear the entire curb.
  function jumpApproach(pos,wish,profile){
    const speed=Math.hypot(wish.x,wish.z);
    if(!speed)return 0;
    const dx=wish.x/speed,dz=wish.z/speed;
    for(const top of tops){
      const lip=top.height(pos.x+dx*.8,pos.z+dz*.8,.45);
      const rise=lip-pos.y;
      if(rise<.4||rise>profile.rise+profile.tuck)continue;
      if(!top.curb)return Math.min(speed,3);
      if(Math.abs(dz)>.9&&pos.x>=top.x0&&pos.x<=top.x1&&rise<profile.rise)
        return Math.min(speed,1.65);
    }
    return 0;
  }
  return {inclinedFooting,jumpApproach};
}

export async function buildQuarter(scene,report=()=>{}){
  const [bytes,{materials:mats,layout,width,height},sky]=await Promise.all([archive('survey'),finishes(),new T.CubeTextureLoader().loadAsync(
    ['px','nx','py','ny','pz','nz'].map(s=>new URL('../assets/transport-materials/sky/'+s+'.webp',import.meta.url).href))]);
  const data=JSON.parse(new TextDecoder().decode(bytes)),bounds=data.bounds;
  const zones=data.zones.map(([x0,y0,z0,x1,y1,z1])=>({x0,y0,z0,x1,y1,z1}));
  const banks=['enemy','player'].map(k=>data.starts[k].map((xyz,i)=>({xyz,yaw:data.angles[k][i]})));
  const colliders=data.cells.map(([v,p])=>{
    const [x0,y0,z0,x1,h,z1]=v.map(n=>n/1e5),planes=[];
    for(let i=0;i<p.length;i+=4)planes.push(p.slice(i,i+4));
    return {x:(x0+x1)/2,z:(z0+z1)/2,hx:(x1-x0)/2,hz:(z1-z0)/2,y0,h,planes,localStep:true};
  });
  // The player has a separately filtered array. Both bot squads share
  // this exact static prefix; later dynamic cover stays outside the grid.
  indexStaticBrushes(colliders,bounds);
  // A broad soffit may have no vertical wall triangle near the player.
  // Check the actual lower plane before standing up or entering a window.
  function headroom(x,z,feet,radius){
    let gap=Infinity;
    for(const c of brushCandidates(colliders,x,z,radius)){
      if(!c.planes||c.active===false||c.h<=feet)continue;
      const bottom=brushBottom(c,x,z,radius);
      if(bottom>feet+.001)gap=Math.min(gap,bottom-feet);
    }
    return gap;
  }
  const hasVerticalClearance=(x,z,y,h,r)=>headroom(x,z,y,r)>=h-.001;
  sky.colorSpace=T.SRGBColorSpace;
  const footings=[];
  const materialType=key=>{
    if(['packing','wood','teal','timber'].includes(key))return 'wood';
    if(['steel','rust','zinc','strap','grate'].includes(key))return 'metal';
    return key==='sand'?'grit':'stone';
  };
  const root=new T.Group(),obstacles=[],walk=[],kit=makeKit(root,mats,[],obstacles,[]);
  root.name='old-quarter';dawn(root,sun,sky);report(.29);
  const vines=[],shell=data.profiles.map(section);
  const charts=new Map(),reveals=new Map(),facades=new Map();
  for(const [id,s] of shell.entries()){
    if(['grid','water'].includes(s.kind))continue;
    const material=surface(s),key=Array.isArray(material)?material[0]:material;
    if(!charts.has(key)){charts.set(key,[]);reveals.set(key,[]);}
    const reveal=reveals.get(key),ys=s.vertices.map(p=>p[1]);
    const vertical=Math.abs(s.N[1])<.3,lo=Math.min(...ys),hi=Math.max(...ys);
    const uv=charts.get(key),[ox,oy,turn,rate,lowU,lowV]=layout[id];
    const first=footings.length;
    for(const f of s.triangles){
      const tri=f.map(i=>s.vertices[i]);
      if(!kit.face(tri,material))continue;
      for(const p of tri){
        const u=(p[s.axis===0?1:0]-lowU)*rate,v=(p[s.axis===2?1:2]-lowV)*rate;
        reveal.push(vertical?p[1]-lo:8,vertical?hi-p[1]:8);
        uv.push((ox+2.5+(turn?v:u))/width,(oy+2.5+(turn?u:v))/height);
      }
      walk.push(...tri[0],...tri[1],...tri[2]);
      footings.push(materialType(key));
    }
    if(footings.length-first===s.triangles.length&&['lime','brick','concrete'].includes(key)){
      if(!facades.has(key))facades.set(key,[]);
      facadePanels(s,facades.get(key));
    }
  }
  const {surfaceAt,surfacesAt,blockerAt,footMaterialAt,flatFooting}=buildWalkSurfaces(walk,footings);
  const slopes=inclinedFootings(shell,colliders,surfaceAt);
  const district=kit.flush('district',true,(geo,key)=>{
    if(facades.has(key))geo.userData.facades=facades.get(key);
    const uv=charts.get(key);
    if(uv.length!==geo.attributes.position.count*2)throw Error('Invalid light chart '+key);
    geo.setAttribute('contactUV',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('reveal',new T.Float32BufferAttribute(reveals.get(key),2));
    const scale={asphalt:1.91,sand:1,brick:3.25/3.12,lime:1.04,concrete:1.26,slab:1.22}[key]||1;
    const tex=geo.attributes.uv;
    for(let i=0;i<tex.count;i++){
      const u=tex.getX(i)*scale,v=tex.getY(i)*scale;
      const edge=geo.attributes.reveal;
      // Timber lintels and horizontal stringers should be sawn along
      // their length. Vertical cladding keeps its own grain direction.
      if(key==='wood'&&edge.getX(i)+edge.getY(i)<.87)tex.setXY(i,v,-u*.74);
      else tex.setXY(i,u,v);
    }
  });
  for(const mesh of district.children){
    const type=materialType(Object.keys(mats).find(key=>mesh.material===mats[key]));
    if(type==='wood'||type==='metal')mesh.userData.impactSurface=type;
    mesh.castShadow=true;
  }
  report(.57);
  kit.windows=[];
  const random=buildDetails(data,kit,vines,shell);
  const windows=glazing(root,kit.windows,mats.glass);
  creepers(root,vines,random);
  const detail=kit.flush('streets',false,indexMasonry);
  for(const mesh of detail.children)mesh.castShadow=!['glass','water','lamp'].includes(mesh.name.slice(8));
  kit.finish();report(.88);
  // The sign textures identify east as A. Use all component triggers,
  // including the concave cutout around the storage building on B.
  const sites=['A','B'].map((id,i)=>{
    const cells=zones.filter(r=>i?r.x1<0:r.x0>0);
    const r=cells.filter(c=>Math.abs(surfaceAt((c.x0+c.x1)/2,(c.z0+c.z1)/2,c.y1)-c.y0)<.1)
      .sort((a,b)=>(b.x1-b.x0)*(b.z1-b.z0)-(a.x1-a.x0)*(a.z1-a.z0))[0];
    return {id,x:(r.x0+r.x1)/2,y:r.y0,z:(r.z0+r.z1)/2,cells};
  });
  const inside=(p,s)=>s.cells.some(c=>p.x>=c.x0&&p.x<=c.x1&&p.z>=c.z0&&p.z<=c.z1&&p.y>=c.y0-.04&&p.y<=c.y1-.04);
  const bank=(idx,slots)=>slots.map(i=>banks[idx][i]);
  const south=bank(0,[4,8,10,3,13]),north=bank(1,[6,7,11,0,12]);
  const starts=south.map(a=>a.xyz),ends=north.map(a=>a.xyz);
  zonePaint(root,sites);root.updateMatrixWorld(true);scene.add(root);report(1);
  // Use the actual top faces so the radar preserves rotated and stepped
  // crates. Side faces, balconies and roofs are not ground-level cover.
  const topdown=shell.filter(s=>s.kind==='case'&&s.N[1]>.98)
    .map(s=>({kind:'crate',rings:s.paths.map(path=>path.map(v=>[v.x,v.y]))}));
  return {name:'黑色城镇',source:'quarter',glazing:windows,outdoor:outdoorBatches(root),visuals:[root],colliders,bounds,obstacles,topdown,
    south:starts,north:ends,headings:[south,north].map(b=>b.map(p=>p.yaw)),inside,sites,
    spawns:{player:starts,enemy:ends},spawnYaws:{player:south.map(p=>p.yaw)},
    surfaceAt,surfacesAt,blockerAt,footMaterialAt,floorY:-6.44,voidY:-8,
    stepHeight:.56,navigationMaxHeight:20,navigationStep:.85,groundSnap:.56,
    // Metres above takeoff. Only retract the legs at a reachable lip.
    jumpProfile:Object.freeze({
      rise:1.05,tuck:.46,
      speed(gravity){return Math.sqrt(2*gravity*this.rise)},
      // Leave a small time window to clear the edge near the apex.
      liftFor(height){return Math.max(0,Math.min(this.tuck,height-this.rise+.08))}
    }),
    flatFooting,...slopes,headroom,hasVerticalClearance,strictAirborneSupport:true,exactJumpMotion:true,
    smoothGroundTransitions:true,downhillViewRecovery:5.2,
    background:sky,environment:sky,fog:new T.FogExp2(0xb2c6da,.0126),
    renderLook:{sunPosition:sun,sunIntensity:4.78,sunColor:0xffe1c1,exposure:1.075,
      hemiSky:0xc2dcff,hemiGround:0xbfada1,hemiIntensity:1.78}};
}

// Use the palace's folded-leaf atlas, with the root of every trail placed
// at a surveyed cornice. The upper storeys leave sight lines at eye level clear.
function creepers(root,vines,random){
  const pos=[],uv=[],color=[],indices=[];
  for(const {at,u,y,length} of vines){
    for(let k=-3;k<=3;k++){
      const reach=length*(1-Math.abs(k)*.19)*(.61+.39*random());
      for(let t=0;t<reach;t+=.28){
        const q=u+k*.173+.095*Math.sin(t*3.18+k),h=y-t,w=.24+random()*.12;
        const id=8+Math.floor(random()*8),a=id%4*.25,b=.75-Math.floor(id/4)*.25;
        const j=pos.length/3;
        const c=new T.Color(random()>.25?0x69802e:0xb88539).multiplyScalar(1.17+random());
        for(const [dx,dy] of [[0,0],[1,0],[1,1],[0,1]]){
          pos.push(...at(q+(dx-.5)*w*1.77,h-dy*w*1.62,.166+random()*.077));
          color.push(...c.toArray());uv.push(a+.004+.242*dx,b+.004+.242*dy);
        }
        indices.push(j,j+2,j+1,j,j+3,j+2);
      }
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,values,size] of [['position',pos,3],['uv',uv,2],['color',color,3]])
    geo.setAttribute(key,new T.Float32BufferAttribute(values,size));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({map:ivyAtlas((a,b)=>a+random()*(b-a)),vertexColors:true,side:T.DoubleSide,alphaTest:.39});
  const mesh=new T.Mesh(geo,mat);mesh.castShadow=mesh.receiveShadow=true;mesh.name='district-ivy';root.add(mesh);
}

function skyline({pipe,box,beam},random){
  for(let i=0;i<48;i++){
    const theta=2*pi*i/48,x=Math.sin(theta)*97,z=Math.cos(theta)*97,h=8+random()*17;
    const w=13+random()*7,d=11+random()*6;
    box(x,h/2,z,w,h,d,i%3?'concrete':'brick',theta);
    box(x,h,z,w+.48,.47,d+.48,'steel',theta);
    // Rows of recessed factory windows face the streets across the skyline.
    const a=Math.sin(theta),b=Math.cos(theta);
    for(let y=h-2.55;y>6;y-=4.3){
      for(let u=-2;u<=2;u++){
        const dx=b*w*u*.18,dz=-a*w*u*.18;
        box(x+dx-a*d*.5,y,z+dz-b*d*.5,w*.124,1.97,.13,'glass',theta);
      }
      box(x-a*d*.5,y-1.28,z-b*d*.5,w,.23,.44,'steel',theta);
    }
    box(x,h+.69,z,5,1.38,4,'steel',theta);
    if(i%4===0){
      pipe([x,h,z],[x,h+10,z],1.38,'brick',12,.96);
      for(let j=0;j<2;j++)pipe([x,h+8+j,z],[x,h+8.4+j,z],1.067-j*.04,'cream',12,1.05-j*.04);
    }
  }
  // Roof ties and gently sagged insulated cables terminate on real parapets.
  const span=(a,b,sag)=>{
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    for(let j=0;j<2;j++){
      let prev;
      for(let i=0;i<=14;i++){
        const t=i/14,p=start.clone().lerp(end,t);
        p.y+=j*.26-sag*4*t*(1-t);
        if(i)beam(prev,p.toArray(),.028,.028,'steel');
        prev=p.toArray();
      }
    }
  };
  span([30.05,11.43,-50.77],[50.18,12.74,-35.2],1.7);
  span([-37.79,11.43,-49.3],[-29.6266,9.47,-49.042],.92);
}

export function buildDetails(data,kit,vines=[],shell=data.profiles.map(section)){
  const corners=new Map();
  let seed=6929;const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const s of shell){
    if(['grid','water'].includes(s.kind))
      for(const f of s.triangles)kit.face(f.map(i=>s.vertices[i]),surface(s));
    dress(kit,s,random,vines,corners);
  }
  closeCrateEdges(kit,corners);
  landmarks(kit);
  skyline(kit,random);
  return random;
}
