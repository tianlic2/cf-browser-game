import {signature,present} from './ultimate.js';
import {legend} from './editions/legends.js';
import {m4Ultimate,m4Forms} from './editions/m4_ultimate.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {crest} from './editions/crest.js';
import {alignAssembly} from './editions/metal.js';
import {rolled,lustre} from './editions/relief.js';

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

// Separate finishes are defined in the gun's unanimated coordinates. In
// particular the bolt and the extracted magazine keep their own markings.
const schemes={
  ak:[[0x263345,0xaabcc9,0xe2a057],[0x9d1710,0xff501a,0xffc358],[0x27163c,0x9853f6,0xf89bff]],
  cfv_m4a1:[[0xae9568,0x665b50,0xffbb60],[0xb4daef,0x125093,0x86ebff],[0x0a364f,0x04a6c9,0x7bffff]],
  barrett:[[0x749362,0xaabd97,0xffbf52],[0xe5ae67,0x7b4724,0xffe0a5],[0x441b16,0xfc4713,0xffc345]],
  cfv_deagle:[[0xcfe9ff,0x728ca6,0xf2c574],[0xf67943,0x672517,0xffcf8e],[0x531828,0xe52829,0xffdf77]]
};
const patterns={
  ak:`float tongue=sin(18.*u+q.y*3.)*.056+sin(43.*u+q.y*10.)*.024;
      float fire=sin(23.*(q.y+tongue)+7.*u+3.*sin(14.*u));
      paint=mix(enamel,edgeTint,smoothstep(-.7,.32,fire));
      paint=mix(paint,graphite,smoothstep(.41,.54,fire));
      pinstripe=1.-smoothstep(.018,.076,abs(fire-.34));`,
  cfv_m4a1:`float peak=abs(fract(u*5.3+q.y*.32)-.5)*.46+abs(fract(u*12.)-.5)*.14;
      float snow=q.y-peak-.124;
      snow+=.066*smoothstep(.48,.62,u)*(1.-smoothstep(.73,.83,u));
      paint=mix(enamel,edgeTint,smoothstep(-.01,.005,snow));
      paint=mix(paint,mix(edgeTint,graphite,.76),smoothstep(.106,.119,snow));
      paint=mix(paint,edgeTint,.77*step(.71,q.y)*step(.41,fract(7.*u+2.7*q.y)));
      pinstripe=1.-smoothstep(.004,.014,abs(snow-.047));`,
  barrett:`vec2 tile=floor(q.xy*vec2(30.,13.));
      float sand=fract(dot(tile,vec2(.41,.63))+sin(dot(tile,vec2(3.13,4.19)))*.28);
      paint=mix(enamel,edgeTint,step(.50,sand));
      paint=mix(paint,graphite,step(.84,sand));
      pinstripe=.6*step(.95,sand);`,
  cfv_deagle:`vec2 cell=q.xy*vec2(12.,7.);
      cell.x+=.5*mod(floor(cell.y),2.);
      float scallop=length(fract(cell)-vec2(.5,.05));
      paint=mix(enamel,edgeTint,smoothstep(.26,.86,scallop));
      pinstripe=1.-smoothstep(.008,.042,abs(scallop-.59));`
};
function coating(stock,id,lv){
  const m=stock.clone(),original=stock.onBeforeCompile.bind(stock);
  m.customProgramCacheKey=()=>stock.customProgramCacheKey()+'-finish-'+id+'-'+lv;
  const [base,edge,highlight]=schemes[id][lv-2];
  const process=lv===2?`
      float inset=step(.16,u)*step(u,.77);
      float blocks=step(.51,q.y)+step(.8,u)+.86*(1.-step(.17,q.y));
      paint=mix(enamel,graphite,clamp(blocks*.91+(1.-inset)*.63,0.,1.));
      paint=mix(paint,edgeTint,.58*step(.8,u));
      pinstripe=1.-smoothstep(.003,.009,abs(u-.73));
    `:lv===3?patterns[id]:`
      float bend=.13*clamp((u-.21)*8.,0.,1.)-.11*clamp((u-.57)*10.,0.,1.);
      float rail=abs(q.y-.26-bend);
      float cut=abs(rail-.094);
      float cells=step(.18,fract(u*15.));
      paint=mix(graphite,enamel,.43+.57*step(.08,rail));
      paint=mix(paint,edgeTint,.82*(1.-smoothstep(.013,.03,cut)));
      pinstripe=max(1.-smoothstep(.005,.012,cut),cells*(1.-smoothstep(.013,.023,rail)));
      pinstripe=max(pinstripe,step(.74,q.y)*(1.-smoothstep(.01,.025,abs(q.y-.81))));
    `;
  m.onBeforeCompile=(s,r)=>{
    original(s,r);
    for(const [name,value] of Object.entries({enamel:base,edgeTint:edge,glint:highlight}))
      s.uniforms[name]={value:new T.Color(value)};
    // Service finishes already pass the model coordinates to the fragment
    // stage. Only the classic finish needs to declare the extra attribute.
    if(!s.vertexShader.includes('varying vec3 workshopUV;')){
      s.vertexShader='attribute vec3 atelierPos; varying vec3 workshopUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworkshopUV=atelierPos;');
      s.fragmentShader='varying vec3 workshopUV;\n'+s.fragmentShader;
    }
    s.fragmentShader='uniform vec3 enamel,edgeTint,glint;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 q=workshopUV;
      float u=q.x+.065*q.y+.033*abs(q.z);
      float grain=dot(diffuseColor.rgb,vec3(.36,.52,.12));
      vec3 graphite=vec3(.018,.031,.048);
      vec3 paint;float pinstripe;
      ${process}
      float grip=smoothstep(.515,.54,vMapUv.y)*(1.-smoothstep(.78,.805,vMapUv.y));
      float levelMask=(1.-coatedGlass)*(1.-.93*grip);
      float sheen=.32+1.14*sqrt(grain)+.12*scratch;
      float reveal=1.-smoothstep(.22,.53,abs(q.z));
      paint=mix(paint,glint,pinstripe*.89);
      diffuseColor.rgb=mix(diffuseColor.rgb,paint*sheen*wear,levelMask);
      roughnessFactor=mix(roughnessFactor,clamp(.136+roughnessFactor*.54-.117*pinstripe-.062*scratch,.16,.59),levelMask);
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      float alloy=mix(${lv===2?'.82':lv===3?'.61':'.73'},.94,pinstripe);
      metalnessFactor=mix(metalnessFactor,alloy,levelMask*(1.-smoothstep(.298,.32,vMapUv.y)));
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=levelMask*(paint*(.022+.018*reveal)+glint*pinstripe*${lv===4?'1.18':'.12'});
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
const metal=(color,roughness=.31)=>lustre(color,roughness,false,1000);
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
function bodyKit(id,lv,fixed,shoe,swatches){
  const [guard,comb,barrel,foot]=fittings[id];
  const [a,b,y,h,w]=guard,L=b-a;
  const pistol=id==='cfv_deagle',heavy=id==='barrett',k=pistol?.57:heavy?1.36:1;
  const {shell,trim,light,white}=swatches;
  const liner=lv===2?white:lv===3?trim:light;
  const outer=lv===4?shell:trim;
  function plate(target,mat,points,half,depth,bevel=.65){
    const g=rolled(points,depth,bevel,Math.min(depth+1.4,7)).scale(.001,.001,.001);
    if(half===0)target.add(g,mat,-depth*.0005,0,0);
    else for(const sign of [-1,1])target.add(g.clone(),mat,(sign*half-depth*.5)*.001,0,0);
  }
  const side=(mat,points,offset,depth=3)=>plate(fixed,mat,points,offset,depth);
  function sleeve(mat,start,end,cy,r0,r1=r0,segments=12){
    const geo=new T.CylinderGeometry(r1,r0,end-start,segments).rotateX(-Math.PI/2).scale(.001,.001,.001);
    fixed.add(geo,mat,0,cy*.001,-(start+end)*.0005);
  }
  function stud(mat,station,cy,r,width){
    fixed.add(new T.CylinderGeometry(r,r,width,8).rotateZ(Math.PI/2).scale(.001,.001,.001),mat,0,cy*.001,-station*.001);
  }
  // Large bevelled cheek rest. Leave the bolt, handle and sight apertures
  // exposed. The two-piece return at the heel frames the existing stock.
  if(comb){
    const [u,v,top,d]=comb;
    const raise=(lv===2?9:lv===3?14:18)*k;
    const edge=top+raise;
    side(outer,[u,top-14,u+12,edge-4,u+27,edge,v-16,edge,v+8,top-7,v-22,top-15],0,2*d+4);
    side(shell,[u+4,top-30,u+12,edge-9,v-23,edge-6,v+3,top-8,u+51,top-23],d+3,5);
    side(liner,[u+16,top-10,u+24,top-4,v-23,top-4,v-33,top-10],d+6,1.5);
    stud(trim,u+17,top-18,3.4,2*d+14);
    if(lv>=3){
      const n=3;
      for(let i=0;i<n;i++){
        const t=u+28+i*13*k;
        side(i===0?liner:outer,[t,top+1,t+6,edge-4,t+12,edge-4,t+6,top+1],d+5,2.2);
      }
    }
  }
  // The sleeve occupies the bare barrel only, ending behind the original
  // brake. Pistols instead grow a tapered underlug below the fixed shroud.
  if(barrel){
    const [u,v,cy,r]=barrel;
    const reach=[0,0,.21,.44,.76,0,.67,.94][lv],to=u+(v-u)*reach;
    const radius=r+[0,0,4,7,10,0,12,15][lv]*k;
    sleeve(shell,u-5,to,cy,radius,radius*.88);
    sleeve(outer,to-6,to+3,cy,radius*.96,radius*.96,8);
    sleeve(outer,u-9,u+6,cy,radius*1.07,radius*1.07,8);
    if(lv>=3){
      const n=3;
      for(let i=0;i<n;i++){
        const t=u+8+(to-u-17)*i/n;
        sleeve(i===0||i===n-1?liner:trim,t,t+3*k,cy,radius*(1.02-.1*i/n));
      }
    }
    if(lv===4){
      side(outer,[u-6,cy-radius*.8,u+12,cy-radius-7*k,to-13,cy-radius-7*k,to+3,cy-radius*.68,to-7,cy-1,u+7,cy-1],radius*.68,6*k);
      side(light,[u+8,cy-radius*.8,u+18,cy-radius-2,to-14,cy-radius-2,to-6,cy-radius*.8],radius*.68+4*k,2);
    }
  }else{
    const bottom=[0,0,33,29,23,0,24,19][lv];
    side(outer,[93,46,187,53,202,47,193,bottom+6,180,bottom,114,bottom,93,36],0,32);
    side(shell,[112,41,181,46,191,42,179,bottom+4,119,bottom+4],16.8,2);
    if(lv>=3)side(liner,[119,38,183,42,174,36,126,34],18.4,1);
    if(lv>=4)for(let j=0;j<3;j++){
      const p=128+j*13;
      side(trim,[p,bottom+1,p+5,bottom+8,p+11,bottom+8,p+6,bottom+1],17.9,2);
    }
  }
  // Individual vent banks and the illuminated bridge share the same
  // mounting pads. The cooling fins remain visible with particles off.
  const inset=w+1.8,span=h*(pistol?.53:.69);
  side(shell,[a,y-6,a+L*.09,y+span,b-L*.15,y+span*.85,b,y+4,b-L*.1,y-span,a+L*.12,y-span],inset,6);
  if(lv===2||lv===3){
    const n=lv===2?5:4,step=L*.72/n;
    for(let i=0;i<n;i++){
      const start=a+L*.1+i*step;
      side(i===0&&lv===3?white:outer,[start,y-span*.7,start+step*.27,y+span*.64,start+step*.93,y+span*.64,start+step*.64,y-span*.7],inset+4,2.5);
      if(lv===3)side(shell,[start+step*.22,y-span*.48,start+step*.41,y+span*.4,start+step*.66,y+span*.4,start+step*.47,y-span*.48],inset+6,1);
    }
    stud(white,b-L*.085,y,3*k,2*inset+8);
  }else{
    side(outer,[a,y+1,a+L*.12,y+span+7*k,b-L*.19,y+span+7*k,b,y+4,b-L*.17,y+span*.45,a+L*.15,y+span*.53],inset+3,6);
    side(outer,[a,y-3,a+L*.16,y-span-7*k,b-L*.1,y-span-7*k,b,y-3,b-L*.14,y-span*.48,a+L*.21,y-span*.43],inset+3,6);
    const count=5;
    for(let i=0;i<count;i++){
      const t=a+L*(.15+i*.7/count),sw=L*.48/count;
      side(light,[t,y-span*.26,t+sw*.36,y+span*.27,t+sw*1.32,y+span*.27,t+sw,y-span*.26],inset+4,2.1);
    }
    if(lv===4){
      const top=y+h;
      side(trim,[a,top-7,a+L*.12,top+9*k,b-L*.12,top+9*k,b,top-9],0,2*w*.85);
      side(shell,[a+L*.09,top-6,a+L*.17,top+6*k,b-L*.13,top+6*k,b-L*.06,top-6],w*.52,4);
      side(light,[a+L*.16,top-1,a+L*.23,top+3*k,b-L*.18,top+3*k,b-L*.12,top-1],w*.52+3,2);
    }
  }
  // Enlarged magazine shoes are built around the actual slanted base.
  // They travel with the removed magazine, never with the fixed receiver.
  const [m,low,n,high,d]=foot,drop=k*(lv===2?3:lv===3?9:15);
  const yAt=f=>low+(high-low)*f,F=f=>m+(n-m)*f;
  const strip=(mat,from,to,bottom,top,offset,depth)=>plate(shoe,mat,
    [F(from),yAt(from)+bottom,F(from),yAt(from)+top,F(to),yAt(to)+top,F(to),yAt(to)+bottom],offset,depth);
  strip(outer,-.04,1.04,-drop,3,0,d*2+5);
  strip(shell,-.065,1.065,-drop-3,1,d+3,3.5);
  strip(liner,.04,.96,-drop-1,-drop+2,d+5,1);
  if(!pistol&&lv>=3){
    // Spread ribs around the curve rather than crossing the feed lips.
    const rib=heavy?38:24;
    for(const f of [.06,.76]){
      const q=F(f),t=yAt(f),drift=id==='ak'?-19:heavy?0:-4;
      plate(shoe,outer,[q,t-2,q+drift,t+rib,q+drift+7*k,t+rib+7*k,q+11*k,t+2],d+1,4);
    }
  }
  if(heavy){
    for(const [t,r] of [[-88,31],[244,36],[299,36]]){
      sleeve(outer,t,t+9,175,r);
      sleeve(liner,t+9,t+12,175,r-.5);
    }
    if(lv===2){
      // The field barrel has two spaced clamps and a long split heat shield.
      sleeve(shell,734,862,92,21);
      for(const pos of [726,859])sleeve(trim,pos,pos+12,92,24);
      side(trim,[726,86,747,105,842,105,867,86,859,77,747,77],20,5);
      for(let i=0;i<5;i++){
        const t=748+i*19;
        side(shell,[t,82,t+5,100,t+14,100,t+9,82],23,2);
      }
    }
  }
}

function build(view,id,skin,lv){
  if(lv===7&&(id==='ak'||id==='barrett'||(id==='cfv_m4a1'&&skin==='imperial')))
    return legend(view,id,skin,assembly);
  if(id==='cfv_m4a1'&&lv===7&&Object.hasOwn(m4Forms,skin))return m4Ultimate(view,skin,assembly);
  if(lv>=6)return crest(view,id,theme(id,skin),lv,assembly,fittings[id]);
  const [width,h,base,,,k]=fit[id];
  const [,edge,accent]=schemes[id][lv-2];
  const shell=metal(0x172131),trim=metal(lv===4?edge:schemes[id][lv-2][0],.23);
  const light=new T.MeshBasicMaterial({color:accent}),white=metal(accent,.22);
  if(lv===2&&id==='ak')trim.color.setHex(0x6f869c);
  const group=new T.Group(),badge=new T.Group(),fixed=assembly(group),shoe=assembly(badge);
  group.name='evolution-'+skin+'-'+lv;
  bodyKit(id,lv,fixed,shoe,{shell,trim,white,light});
  for(const sign of [-1,1]){
    const x=sign*width;
    const inlay=(m,pts,offset,d)=>fixed.add(rolled(pts,d,.35,2).scale(.001*k,.001*k,.001*k),m,
      x+(sign*offset-d*.5)*.001*k,h,-base);
    inlay(shell,[-57,0,-38,10,45,10,58,3,34,-9,-39,-8],0,3.5);
    for(let j=0;j<lv;j++){
      const u=-40+j*9;
      inlay(trim,[u,-5,u+5,5,u+8,5,u+3,-5],2.1,1.2);
    }
    inlay(lv===4?light:trim,[-13,7,41,6,52,3,2,4],2,1);
  }
  fixed.finish();shoe.finish();
  view.body.getObjectByName('magazine').add(badge);
  view.body.add(group);
  const mats=view.parts.map(mesh=>coating(mesh.material,id,lv));
  return {group,badge,mats,step(time,stage,fx){
    const kick=view.clip.startsWith('fire')?Math.exp(-view.seconds*15):0;
    const reload=view.clip==='reload'?Math.sin(Math.PI*view.seconds/view.duration(view.clip)):0;
    light.color.setHex(accent).multiplyScalar(.65+fx*.5*(.47+.21*Math.sin(time*3)+kick*.8+reload*.7));
  }};
}

export function evolutionRig(view,frame){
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
    active.step(time,lv===7?stage:0,fx);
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
  const draw=view.clip==='select',blend=Math.sin(Math.PI*t)**2*(lv===7?1:.54);
  const style=theme(view.id,skin),swing=style==='thunder'?-.18:style==='aurora'?.24:style==='solar'?.09:.15;
  view.body.rotation.z+=swing*blend*(draw?1.25:Math.cos(Math.PI*t));
  view.body.rotation.y+=blend*(draw?-.055:.032);
  view.body.position.y+=blend*(draw?.012:.009);
  view.root.updateMatrixWorld(true);
}
