import {m4Ultimate,m4Forms} from './editions/m4_ultimate.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {weaponAnchors} from './original_armory.js';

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
      float levelMask=1.-coatedGlass;
      float sheen=.32+1.14*sqrt(grain)+.12*scratch;
      float reveal=1.-smoothstep(.22,.53,abs(q.z));
      paint=mix(paint,glint,pinstripe*.89);
      diffuseColor.rgb=mix(diffuseColor.rgb,paint*sheen*wear,levelMask);
      roughnessFactor=mix(roughnessFactor,clamp(.18+roughnessFactor*.35-.095*pinstripe,.16,.55),levelMask);
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=mix(metalnessFactor,${lv===2?'.58':lv===3?'.32':'.48'},levelMask);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=levelMask*(paint*(.057+.048*reveal)+glint*pinstripe*${lv===4?'1.18':'.12'});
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
function bodyKit(id,lv,style,fixed,shoe,swatches){
  const [guard,comb,barrel,foot]=fittings[id];
  const [a,b,y,h,w]=guard,L=b-a;
  const pistol=id==='cfv_deagle',heavy=id==='barrett',k=pistol?.57:heavy?1.36:1;
  const advanced=lv>=6,ultimate=lv===7,storm=style==='thunder';
  const {shell,trim,light,white,crystal}=swatches;
  const liner=lv===2?white:lv===3?trim:light;
  const outer=lv===4?shell:ultimate?white:trim;
  function plate(target,mat,points,half,depth,bevel=.65){
    const outline=new T.Shape();
    for(let j=0;j<points.length;j+=2){
      if(j===0)outline.moveTo(points[j],points[j+1]);
      else outline.lineTo(points[j],points[j+1]);
    }
    outline.closePath();
    const g=new T.ExtrudeGeometry(outline,{depth,bevelSize:bevel,bevelThickness:bevel,
      bevelSegments:1,curveSegments:1}).rotateY(Math.PI/2).scale(.001,.001,.001);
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
    const raise=(lv===2?9:lv===3?14:lv===4?18:ultimate?26:16)*k;
    const edge=top+raise;
    side(outer,[u,top-14,u+12,edge-4,u+27,edge,v-16,edge,v+8,top-7,v-22,top-15],0,2*d+4);
    side(shell,[u+4,top-30,u+12,edge-9,v-23,edge-6,v+3,top-8,u+51,top-23],d+3,5);
    side(liner,[u+16,top-10,u+24,top-4,v-23,top-4,v-33,top-10],d+6,1.5);
    stud(trim,u+17,top-18,3.4,2*d+14);
    if(lv>=3){
      const n=advanced?4:3;
      for(let i=0;i<n;i++){
        const t=u+28+i*13*k;
        side(i===0?liner:outer,[t,top+1,t+6,edge-4,t+12,edge-4,t+6,top+1],d+5,2.2);
      }
    }
    if(ultimate){
      // A tapered second plane descends into the original butt pad.
      side(white,[u-2,top-12,u+45,top-22,u+22,top-65,u-4,top-78],d+2,5);
      side(shell,[u+2,top-22,u+33,top-27,u+17,top-58,u+3,top-64],d+6,2);
      side(light,[u+5,top-30,u+24,top-32,u+9,top-56],d+8,1);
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
      const n=advanced?5:3;
      for(let i=0;i<n;i++){
        const t=u+8+(to-u-17)*i/n;
        sleeve(i===0||i===n-1?liner:trim,t,t+3*k,cy,radius*(1.02-.1*i/n));
      }
    }
    if(lv===4||advanced){
      side(outer,[u-6,cy-radius*.8,u+12,cy-radius-7*k,to-13,cy-radius-7*k,to+3,cy-radius*.68,to-7,cy-1,u+7,cy-1],radius*.68,6*k);
      side(light,[u+8,cy-radius*.8,u+18,cy-radius-2,to-14,cy-radius-2,to-6,cy-radius*.8],radius*.68+4*k,2);
      if(ultimate){
        side(white,[u,cy+6,u+16,cy+radius+8*k,to-36,cy+radius+8*k,to,cy+radius*.44,to-8,cy+6],radius*.75,7*k);
        side(trim,[u+13,cy+11,u+27,cy+radius+2,to-36,cy+radius+2,to-14,cy+11],radius*.75+4*k,2);
        for(let i=0;i<4;i++){
          const t=u+22*k+(to-u-57*k)*i/4;
          side(shell,[t,cy+11,t+6*k,cy+radius+1,t+11*k,cy+radius+1,t+5*k,cy+11],radius*.75+5*k,2);
        }
      }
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
    const count=storm?7:5;
    for(let i=0;i<count;i++){
      const t=a+L*(.15+i*.7/count),sw=L*.48/count;
      side(i%2&&advanced?crystal:light,[t,y-span*.26,t+sw*.36,y+span*.27,t+sw*1.32,y+span*.27,t+sw,y-span*.26],inset+4,2.1);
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
  const [m,low,n,high,d]=foot,drop=k*(lv===2?3:lv===3?9:lv===4?15:ultimate?21:13);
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
  if(advanced){
    // Secondary inlay follows the original vertical grip on sidearms and
    // the magazine spine on rifles. All facets have a metal bezel.
    const mount=pistol?fixed:shoe;
    const px=pistol?-8:id==='ak'?162:heavy?151:117;
    const py=pistol?-20:id==='ak'?-65:heavy?-33:-61;
    const r=pistol?10:heavy?22:14;
    const relief=(mat,size,offset)=>{
      const arms=ultimate?8:4,pts=[];
      for(let i=0;i<arms*2;i++){
        const theta=i*Math.PI/arms;
        const v=size*(i%2?.51:i%4?.78:1);
        pts.push(px+v*Math.sin(theta),py+v*Math.cos(theta));
      }
      plate(mount,mat,pts,d+offset,1.5,.32);
    };
    relief(shell,r*1.36,2);relief(trim,r*1.12,3.7);relief(ultimate?light:crystal,r*.69,5.4);
    if(!pistol){
      for(const j of [-1,1]){
        const cx=px+j*r*1.35;
        plate(shoe,white,[cx-2,py-10*k,cx+2,py-15*k,cx+2,py+9*k,cx-2,py+14*k],d+2,2);
      }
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
    if(advanced){
      // Fluted eyepiece and an open sun disc. Use an annulus, leaving
      // the objective, reticle and the original elevation drum clear.
      sleeve(ultimate?white:shell,-82,-44,175,30,29,24);
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6;
        const lug=new T.BoxGeometry(.004,.003,.034).rotateZ(angle);
        fixed.add(lug,ultimate?trim:light,-.030*Math.sin(angle),.175+.030*Math.cos(angle),.064);
      }
      if(ultimate){
        const rim=new T.RingGeometry(.039,.052,48);
        fixed.add(rim,trim,0,.175,-.272);
        fixed.add(new T.TorusGeometry(.048,.0025,6,48),light,0,.175,-.271);
        for(let i=0;i<16;i++){
          const angle=i*Math.PI/8,span=i%2?.016:.028;
          const ray=new T.OctahedronGeometry(1).scale(.005,span,.009).rotateZ(angle);
          fixed.add(ray,i%2?trim:white,-.052*Math.sin(angle),.175+.052*Math.cos(angle),-.272);
        }
      }
      // Open solar yoke mounted around the objective, never over the lens.
      for(const t of [265,289]){
        fixed.add(new T.TorusGeometry(ultimate?.054:.043,.003,6,36),trim,0,.175,-t*.001);
        for(const j of [-1,1])side(outer,[t-5,175+j*30,t-5,175+j*(ultimate?54:43),t+5,175+j*(ultimate?54:43),t+5,175+j*30],0,9);
      }
    }
  }
}

function build(view,id,skin,lv){
  if(id==='cfv_m4a1'&&lv===7&&Object.hasOwn(m4Forms,skin))return m4Ultimate(view,skin,assembly);
  const [width,h,base,front,muzzle,k]=fit[id],style=theme(id,skin);
  const advanced=lv>=6,ultimate=lv===7;
  const polar=style==='aurora',arc=style==='thunder',royal=style==='imperial',sun=style==='solar';
  const pistol=id==='cfv_deagle';
  const [dark,edge,accent]=advanced?themes[style]:[0x172131,schemes[id][lv-2][lv===4?1:0],schemes[id][lv-2][2]];
  const shell=metal(dark),trim=metal(edge,.21),light=new T.MeshBasicMaterial({color:accent});
  const white=metal(!advanced?schemes[id][lv-2][2]:royal?0xffefc6:polar?0xd2fbff:arc?0xcbebff:sun?0xffeaab:0xc0a8f7,.22);
  if(lv===2&&id==='ak')trim.color.setHex(0x6f869c);
  if(lv===6&&arc)trim.color.setHex(0xff9a29);
  if(lv===6&&polar)trim.color.setHex(0xaa78fd);
  if(lv===6&&royal)shell.color.setHex(0x730f16);
  const crystal=new T.MeshStandardMaterial({color:accent,roughness:.14,metalness:.32,emissive:accent,emissiveIntensity:.36,flatShading:true});
  const group=new T.Group(),fixed=assembly(group),wings=[],wheels=[],shards=[];
  group.name='evolution-'+style+'-'+lv;
  const add=fixed.add,box=(x,y,z)=>new T.BoxGeometry(x,y,z);
  const ring=(r,t)=>new T.TorusGeometry(r,t,6,36);
  const facet=(x,y,z)=>new T.OctahedronGeometry(1).scale(x,y,z);
  const badge=new T.Group(),shoe=assembly(badge),mag=view.body.getObjectByName('magazine');
  bodyKit(id,lv,style,fixed,shoe,{shell,trim,white,light,crystal});
  const small=lv<5?trim:light;
  for(const sign of [-1,1]){
    const x=sign*width;
    // Serialized receiver badge, brushed chevrons and recessed energy strip.
    add(box(.003,.022*k,.111*k),shell,x,h,-base);
    for(let j=0;j<lv;j++)add(box(.004,.012*k,.0026*k),small,x+sign*.002,h,-base+(.045-j*.008)*k,.38);
    add(box(.004,.002*k,.077*k),lv>=4?light:trim,x+sign*.001,h+.009*k,-base-.014*k);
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
    wing.position.set(sign*(fittings[id][0][4]*.001+.008*k),h+.004*k,-front);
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
        const u=i/(n-1),len=(arc?.17:polar?.16:sun?.133:.18)*k*(1-u*.48);
        const rise=(sun?.013:arc?.015:.020)*k;
        const x=sign*(.006+.004*u)*k,y=(.012+.012*u)*k,z=(-.053+.096*u)*k;
        const a=-(sun?.39:arc?.39:polar?.52:.39)-u*(sun?.26:arc?.31:.56);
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
    if(ultimate&&arc){
      // A split lightning fork with a gold conductor through both tines.
      for(const j of [0,1]){
        const z=(j*.046-.045)*k,y=(.036+j*.004)*k;
        const fork=new T.Shape();
        fork.moveTo(0,0);fork.lineTo(.071,.057);fork.lineTo(.065,.031);
        fork.lineTo(.142,.064);fork.lineTo(.043,.003);fork.lineTo(.047,.025);fork.closePath();
        const geo=new T.ExtrudeGeometry(fork,{depth:.004,bevelSize:.001,bevelThickness:.001,bevelSegments:1}).rotateY(-Math.PI/2);
        parts.add(geo.clone().scale(k,k,k),white,0,y,z);
        parts.add(geo.scale(k*.95,k*.84,k*1.2),light,sign*.003*k,y,z);
      }
    }
    parts.finish();
    if(ultimate&&!pistol){
      // Tail stock armour and a separate, forward-reaching energy rail.
      add(blade(.128*k,.035*k,.006*k),royal?white:shell,x,h-.017*k,.022*k,0,-Math.PI/2);
      add(box(.008*k,.004*k,.118*k),trim,x,h+.013*k,.073*k);
      add(box(.013*k,.018*k,.167*k),shell,sx,h,-front);
      add(box(.014*k,.003*k,.16*k),light,sx,h+.009*k,-front);
    }
  }
  if(advanced){
    const station=sun?.70:.41;
    for(let j=0;j<(pistol?0:arc?8:3);j++){
      const z=-Math.min(muzzle-.042,station+j*(arc?.012:.019)*k);
      const r=(sun?.024:arc?.027:.024)*k;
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
  if(mag){
    if(advanced&&!pistol){
      const [,my,mz]=weaponAnchors(id).mag;
      for(const sign of [-1,1]){
        const mx=sign*(fittings[id][3][4]*.001+.002);
        shoe.add(facet(.005*k,.010*k,.008*k),crystal,mx,my+.029*k,mz);
        shoe.add(ring(.011*k,.002*k),trim,mx,my+.029*k,mz,0,Math.PI/2);
      }
    }
    shoe.finish();mag.add(badge);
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
    light.color.setHex(accent).multiplyScalar(.65+intensity*(.47+.21*Math.sin(time*3)+charge));
    crystal.emissiveIntensity=.18+intensity*(.34+charge);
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
