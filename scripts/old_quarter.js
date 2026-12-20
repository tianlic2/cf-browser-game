import * as T from 'three';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {makeKit} from './foundry_kit.js';
import {indexMasonry} from './ruins_geometry.js?v=palace-2';
import {dawn} from './ruins_dawn.js?v=palace-3';
import {buildWalkSurfaces} from './goldsrc_surface.js';

import {grainMap} from './ruins_finish.js?v=quarter-1';
import {ivyAtlas} from './ruins_ivy.js?v=quarter-1';

const sun=[-74,47,53],pi=Math.PI;
async function archive(key){
  const r=await fetch(new URL('../assets/ui/field/quarter-'+key+'.u8?v=1',import.meta.url));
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
      const path=key.startsWith('port-')?'ui/field/':'lingyin/temple-textures/';
      images.set(key,loader.loadAsync(new URL('../assets/'+path+key+'.webp',import.meta.url).href).then(t=>{
        t.wrapS=t.wrapT=key.startsWith('port-')?T.MirroredRepeatWrapping:T.RepeatWrapping;
        if(/albedo|port-/.test(key))t.colorSpace=T.SRGBColorSpace;
        t.anisotropy=8;return t;
      }));
    }
    return images.get(key);
  };
  const grain=grainMap();
  const light=new T.Data3DTexture(await archive('sky'),232,232,40);
  light.format=T.RedFormat;light.minFilter=light.magFilter=T.LinearFilter;light.needsUpdate=true;
  // The survey field is stored in X, Z, elevation order. Offset each lookup
  // into the street so a thick masonry wall doesn't shade its own outer face.
  function lightField(s){
    s.uniforms.air={value:light};s.uniforms.wear={value:grain};
    s.vertexShader='varying vec3 streetP,streetN;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n streetP=position;streetN=normal;');
    s.fragmentShader='uniform highp sampler3D air;uniform sampler2D wear;varying vec3 streetP,streetN;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 planeUV=abs(streetN.y)>.68?streetP.xz:vec2(streetP.x+streetP.z,streetP.y);
      vec4 grit=texture2D(wear,planeUV*.224);
      vec4 seep=texture2D(wear,planeUV*.074);
      #ifdef WHITEWASH
        float stain=smoothstep(.45,.81,grit.b*.62+seep.g*.38);
        float chalk=smoothstep(.32,.81,seep.g+.28*(grit.r-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.52,.42)*(.7+grit.r*.54),.18+chalk*.39);
        diffuseColor.rgb*=.99-.34*stain;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.083,.09,.048),.56*smoothstep(.66,.82,grit.g*.42+seep.b*.32+stain*.26));
      #endif
      #ifdef CARGO
        float fade=smoothstep(.38,.71,grit.r*.32+seep.g*.68);
        diffuseColor.rgb=diffuseColor.rgb*vec3(1.1,1.53,1.87)+vec3(.069,.058,.037)*(.32+fade);
        float groove=abs(fract(planeUV.y*5.12)-.5);
        diffuseColor.rgb*=1.-.43*smoothstep(.477,.499,groove)*(1.-smoothstep(.08,.4,fwidth(planeUV.y*5.12)));
      #endif
      #ifdef PAVEMENT
        float patina=smoothstep(.39,.75,grit.g*.46+seep.g*.54);
        diffuseColor.rgb*=mix(vec3(.5,.54,.57),vec3(.98,.96,.9),patina);
      #endif
      diffuseColor.rgb*=.66+.45*grit.r+.21*seep.g;`).replace(
      '#include <aomap_fragment>',`#include <aomap_fragment>
        vec3 receiver=streetP+streetN*.34;
        float access=texture(air,(receiver.xzy+vec3(68.,68.,5.))/vec3(136.,136.,24.)).r;
        float ao=smoothstep(.18,.91,access);
        reflectedLight.indirectDiffuse*=mix(vec3(.31,.34,.38),vec3(1.12,1.09,1.03),ao);
        reflectedLight.indirectSpecular*=.2+.8*ao;
        reflectedLight.directDiffuse*=.76+.24*ao;`);
  }
  async function mat(id,color,texture,scale=.45,props={}){
    const opts={color,roughness:.9,vertexColors:true,side:T.DoubleSide,...props};
    if(texture?.startsWith('port-')){
      opts.map=opts.bumpMap=await load(texture);opts.bumpScale=scale;
    }else if(texture){
      const family=texture.split('-')[0];
      [opts.map,opts.normalMap,opts.roughnessMap]=await Promise.all([load(texture+'-albedo'),load(family+'-normal'),
        family==='roof'?null:load(family+'-roughness')]);
      opts.normalScale=new T.Vector2(scale,scale);
    }
    const m=materials[id]=new T.MeshStandardMaterial(opts);m.onBeforeCompile=lightField;
    const flag=({wood:'CARGO',lime:'WHITEWASH',asphalt:'PAVEMENT',sand:'PAVEMENT',slab:'PAVEMENT'})[id];
    if(flag)m.defines[flag]=1;
  }
  await Promise.all([
    mat('lime',0xf6f6ef,'plaster'),mat('slab',0xe1dbcc,'courtyard',.64),mat('concrete',0xd7d2bb,'stone',.52),
    mat('brick',0xedcabc,'port-brick',.031),mat('asphalt',0xc7cacf,'port-paving',.019),
    mat('wood',0xf1d1a4,'port-wood',.024),mat('teal',0xf0f9fa,'wood-teal',.33),
    mat('roof',0xb2bfcb,'roof',.47),mat('sand',0xada293,'port-paving',.019),
    mat('steel',0x778588,'plaster',.15,{metalness:.48,roughness:.63}),
    mat('rust',0xbc7251,'plaster',.24,{metalness:.38,roughness:.73}),
    mat('glass',0x45616b,null,0,{roughness:.29,metalness:.62,envMapIntensity:.54}),
    mat('grate',0x535453,null,0,{map:meshWire(),alphaTest:.28}),
    mat('cream',0xdcc9a2),mat('red',0xa83e21),mat('ochre',0xe3a438),
    mat('lamp',0xffefb6,null,0,{emissive:0xff9b49,emissiveIntensity:1.5}),
    mat('water',0x396166,null,0,{roughness:.37,transparent:true,opacity:.72,depthWrite:false})
  ]);
  return materials;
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

const finish={lime:'lime',brick:'brick',base:'concrete',yard:'asphalt',case:'wood',wood:'wood',plant:'teal',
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
function dress(kit,{kind,N:[nx,ny,nz],plane,paths,axis},random,vines){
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
  if(kind==='case'){
    const cols=Math.max(1,Math.round(span/1.95)),rows=Math.max(1,Math.round(H/1.95)),w=span/cols,h=H/rows;
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=l+w*(i+.5),y=lo+h*(j+.5);
      if(!fits(x,y,w,h))continue;
      frame(x,y,w,h,.104,.046,['wood',0xc5ab8b]);
      for(const f of [-1,1]){
        band(x+f*w*.33,y,.042,h,.053,'steel');
        for(const g of [-1,1])panel(x+f*(w/2-.085),y+g*(h/2-.08),.05,.148,.115,.015,'steel');
      }
      kit.beam(at(x-w*.43,y-h*.4,.023),at(x+w*.43,y+h*.4,.023),.042,.10,['wood',0xe6c18a]);
      if(random()<.27)kit.sign(...at(x-w*.14,y+h*.24,.065),.44,.14,'↑  ↑',yaw);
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
    band(u,y,w,h,.045,'glass');
    frame(u,y,w,h,.087,.116,tint);
    const count=Math.max(2,Math.round(w/.52));
    for(let i=1;i<count;i++)band(u+w*(i/count-.5),y,.036,h-.12,.085,tint);
    band(u,y+h*.16,w-.13,.048,.091,tint);
    band(u,y-h/2-.02,w+.14,.105,.21,'concrete');
    band(u,y+h/2+.035,w+.09,.094,.15,tint);
    if(shutters)for(const k of [-1,1]){
      const x=u+k*(w*.5+.2);
      band(x,y,.33,h,.075,'teal');
      for(let i=-2;i<=2;i++)panel(x,y+h*i*.15,.08,.305,.032,.027,'steel');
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
    }
    if(fits(u,lo+.16,w,.32)){
      band(u,lo+.116,w,.23,.052,masonry?'concrete':'steel');
      band(u,lo+.251,w,.049,.078,masonry?'concrete':'steel');
    }
    if(industrial&&fits(u,Y,w,H)){
      kit.sheet(...at(u,Y,.014),w-.023,H-.025,'steel',yaw,Math.ceil(w/.24),.024);
    }
    if(!masonry)continue;
    if(w>1.95&&H>2.3&&hi>3&&fits(u,hi-1.08,w-.1,2.14)&&random()<.32)
      vines.push({at,u:u-w*.21,y:hi-.04,length:1.1+random()*.92,yaw});
    if(H>3.25&&w>2.1&&fits(u,lo+1.45,w-.23,2.87)&&kind!=='base'&&i===0&&H>5.36){
      // Shallow delivery doors with galvanized canopies and a warm transom.
      const dw=Math.min(w-.33,2.31);
      band(u,lo+1.34,dw,2.65,.045,'teal');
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

export async function buildQuarter(scene,report=()=>{}){
  const [bytes,mats,sky]=await Promise.all([archive('survey'),finishes(),new T.CubeTextureLoader().loadAsync(
    ['px','nx','py','ny','pz','nz'].map(s=>new URL('../assets/transport-materials/sky/'+s+'.webp',import.meta.url).href))]);
  const data=JSON.parse(new TextDecoder().decode(bytes)),bounds=data.bounds;
  const zones=data.zones.map(([x0,y0,z0,x1,y1,z1])=>({x0,y0,z0,x1,y1,z1}));
  const banks=['enemy','player'].map(k=>data.starts[k].map((xyz,i)=>({xyz,yaw:data.angles[k][i]})));
  const colliders=data.cells.map(([v,p])=>{
    const [x0,y0,z0,x1,h,z1]=v.map(n=>n/1e5),planes=[];
    for(let i=0;i<p.length;i+=4)planes.push(p.slice(i,i+4));
    return {x:(x0+x1)/2,z:(z0+z1)/2,hx:(x1-x0)/2,hz:(z1-z0)/2,y0,h,planes,localStep:true};
  });
  sky.colorSpace=T.SRGBColorSpace;
  const root=new T.Group(),obstacles=[],walk=[],kit=makeKit(root,mats,[],obstacles,[]);
  root.name='old-quarter';dawn(root,sun,sky);report(.29);
  const vines=[],shell=data.profiles.map(section);
  for(const s of shell){
    if(['grid','water'].includes(s.kind))continue;
    const material=surface(s);
    for(const f of s.triangles){
      const tri=f.map(i=>s.vertices[i]);
      kit.face(tri,material);walk.push(...tri[0],...tri[1],...tri[2]);
    }
  }
  const {surfaceAt,surfacesAt,blockerAt}=buildWalkSurfaces(walk);
  kit.flush('district',true,indexMasonry);report(.57);
  let seed=6929;const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const s of shell){
    if(['grid','water'].includes(s.kind))
      for(const f of s.triangles)kit.face(f.map(i=>s.vertices[i]),surface(s));
    dress(kit,s,random,vines);
  }
  landmarks(kit);
  skyline(kit,random);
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
  return {name:'黑色城镇',source:'quarter',visuals:[root],colliders,bounds,obstacles,topdown:[],
    south:starts,north:ends,headings:[south,north].map(b=>b.map(p=>p.yaw)),inside,sites,
    spawns:{player:starts,enemy:ends},spawnYaws:{player:south.map(p=>p.yaw)},
    surfaceAt,surfacesAt,blockerAt,floorY:-6.44,voidY:-8,
    stepHeight:.56,navigationMaxHeight:20,navigationStep:.85,groundSnap:.56,
    jumpHeightScale:1.2,smoothGroundTransitions:true,downhillViewRecovery:5.2,
    background:sky,environment:sky,fog:new T.FogExp2(0xa9b9c4,.013),
    renderLook:{sunPosition:sun,sunIntensity:3.65,sunColor:0xffe5c6,exposure:1,
      hemiSky:0xc2d8fa,hemiGround:0xacaaab,hemiIntensity:2.03}};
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
    box(x,h/2,z,13+random()*7,h,11+random()*6,i%3?'concrete':'brick',theta);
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
