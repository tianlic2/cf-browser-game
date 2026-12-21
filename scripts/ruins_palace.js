// Below the bell court, a split stair reaches the upper ambulatory or
// the treasury. All distances are metres in the original estate frame.
import * as T from 'three';
import {indexMasonry} from './ruins_geometry.js?v=palace-2';
import {makeKit} from './foundry_kit.js';
import {palaceRelief} from './ruins_relief.js?v=palace-5';
import {hallOptics} from './ruins_palace_optics.js?v=palace-3';
import {palaceLight} from './ruins_palace_light.js?v=palace-3';
import {throne} from './ruins_regalia.js?v=palace-2';
import {treasury} from './ruins_palace_treasury.js?v=palace-2';
import {palaceCanopy} from './ruins_palace_canopy.js?v=palace-2';
import {palaceWalls} from './ruins_palace_walls.js?v=palace-2';
import {palaceGallery,inlay,returnGate,recordVault} from './ruins_palace_gallery.js?v=palace-2';

const low=-16.2, high=-11.52, mid=-6.3, sill=-3.06;
const shale=['stone',0x736e69],stone=['stone',0xcfc5b1],ivory=['stone',0xfff2d4];
const sides=[-1,1];

// Intervals are inner dimensions. Only the supporting steps and slabs
// enter the navigation graph. Mouldings share their backing's footprint.
function masonry(k){
  const fixtures=[];
  function block(a,b,c,d,y,top,mat,walkable=false){
    const x=(a+b)*.5,z=(c+d)*.5;
    const box=k.hit(x,(y+top)*.5,z,b-a,top-y,d-c);
    box.walkable=walkable;
    if(mat)k.box(x,(y+top)*.5,z,b-a,top-y,d-c,mat);
    return box;
  }
  function slab(a,b,c,d,y,mat='paving',depth=.32){
    k.box((a+b)/2,y-depth*.5-.003,(c+d)/2,b-a,depth-.006,d-c,shale);
    // A continuous upper face under the inlaid joints.
    const support=k.hit((a+b)/2,y-depth/2,(c+d)/2,b-a,depth,d-c);
    k.face([[a,y,d],[b,y,d],[b,y,c],[a,y,c]],mat);
    return support;
  }
  function wall(x,z,X,Z,y,top,mat='brick',w=.34){
    const dx=x===X?w/2:0,dz=z===Z?w/2:0;
    return block(Math.min(x,X)-dx,Math.max(x,X)+dx,Math.min(z,Z)-dz,Math.max(z,Z)+dz,y,top,mat);
  }
  function flight(x,z,dx,dz,w,y,h,n,base){
    // Treads are solid to the floor. No support plane across the flight.
    const ax=Math.abs(dx)>0,step=Math.hypot(dx,dz)/n;
    const width=ax?step:w,depth=ax?w:step;
    for(let j=0;j<n;j++){
      const u=(j+.5)/n,X=x+dx*u,Z=z+dz*u;
      const top=y+(h-y)*(h>y?j:j+1)/n;
      const bottom=base??top-.52;
      const box=k.hit(X,(bottom+top)/2,Z,width,top-bottom,depth);
      if(base&&top<=base+.1)box.walkable=false;
      // The lowest step is already covered by the continuous hall slab.
      // Keep its original support, but emit only one visible surface.
      if(base!=null&&Math.abs(top-low)<1e-5)continue;
      k.box(X,(bottom+top-.132)/2,Z,width,top-bottom-.132,depth,shale);
      // A continuous stone nosing bridges the joints between flags.
      // Keep the old 4.5 mm overhang: the controller samples the toe of
      // the foot when leaving a step, including directly over a joint.
      const down=Math.sign((ax?dx:dz)*(y-h)),front=step*.5+.0045;
      const cut=front-.053;
      const lens=w>4?3:2,finish=j%4===0?ivory:stone;
      for(let i=0;i<lens;i++){
        const a=w*((i+.5)/lens-.5),shift=-.0235*down;
        k.box(X+(ax?shift:a),top-.069,Z+(ax?a:shift),ax?step-.05:w/lens-.006,.138,
          ax?w/lens-.006:step-.05,finish);
      }
      const edge=sign=>{
        const v=sign*(w*.5-.006)*(ax?down:-down);
        return [[cut,0],[front-.023,0],[front,-.019],[front,-.059],[front-.006,-.082],[front-.006,-.138],[cut,-.138]]
          .map(([u,h])=>[X+(ax?down*u:v),top+h,Z+(ax?v:down*u)]);
      };
      const l=edge(-1),r=edge(1);
      k.face(l,finish);k.face([...r].reverse(),finish);
      for(let q=0;q<l.length;q++){
        const b=(q+1)%l.length;
        k.face([l[q],r[q],r[b],l[b]],q===3?stone:finish);
      }
    }
  }
  function lamp(x,y,z,size=.34,cold=false){
    // Open octagonal lantern. The paper sits inside the ribs, with
    // a darker margin where each folded edge runs under the ferrule.
    const point=(i,h,r)=>[x+size*r*Math.cos(i*Math.PI/4),y+size*h,z+size*r*Math.sin(i*Math.PI/4)];
    const metal=['bronze',0x947766],brass=['gold',0xd2ac76];
    let last;
    for(const [h,r,m] of [[-.86,.244,metal],[-.78,.216,metal],[-.641,.539,'bronze'],
      [-.604,.548,brass],[-.514,.433,metal],[-.474,.441,'bronze'],
      [-.297,.441,cold?['jade',0x87aaa8]:['lamp',0xb2663d]],
      [.254,.441,cold?['jade',0xcfeae8]:['lamp',0xfbc382]],
      [.47,.441,cold?['jade',0x89b3aa]:['lamp',0xc67e4e]],
      [.519,.49,metal],[.538,.625,metal],[.583,.64,brass],
      [.61,.542,'bronze'],[.717,.296,metal],[.884,.125,'bronze'],
      [.916,.083,brass],[1.013,.116,metal],[1.112,0,brass]]){
      const loop=Array.from({length:8},(_,i)=>point(i,h,r));
      if(last)for(let i=0;i<8;i++){
        const j=(i+1)%8;
        k.face([last[i],loop[i],loop[j],last[j]],m);
      }
      else k.face(loop,metal);
      last=loop;
    }
    for(let i=0;i<8;i++){
      k.beam(point(i,-.517,.444),point(i,.502,.444),size*.049,size*.054,metal);
      for(const h of [-.294,.257])
        k.beam(point(i,h,.449),point(i+1,h,.449),size*.021,size*.027,metal);
    }
    fixtures.push([x,y,z,size,cold]);
  }
  return {block,slab,wall,flight,lamp,fixtures};
}

// A relief in the two blind returns echoes the coffer above the nave.
// The stepped stone rim is bedded directly into the turning wall.
function roundel(k,x,y,z,r,cross){
  const P=(angle,d,raise)=>cross?[x-raise,y+Math.sin(angle)*r*d,z+Math.cos(angle)*r*d]:
    [x+Math.cos(angle)*r*d,y+Math.sin(angle)*r*d,z+raise];
  const at=(d,h)=>P(0,d,h);
  k.pipe(at(0,-.012),at(0,.047),r,'stone',32,r*.93);
  k.pipe(at(0,.047),at(0,.064),r*.887,'teal',32);
  k.pipe(at(0,.071),at(0,.171),r*.217,'bronze',16,r*.115);
  for(const s of [.227,.757,.808,.932])k.ring(...at(0,.069),s*r,s>.9?.033:.013,
    s>.85?stone:'gold',cross?'x':'z',32);
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8;
    const notch=(u,r)=>P(a+u*Math.PI/8,r,.093);
    const key=[[-.49,.71],[-.49,.32],[.23,.32],[.23,.612],[-.19,.612],[-.19,.449]];
    for(let i=1;i<key.length;i++)
      k.beam(notch(...key[i-1]),notch(...key[i]),.037,.037,i%2?'bronze':'gold');
    k.pipe(P(a,.855,.068),P(a,.855,.086),.027,'bronze',6,.012);
  }
}

// An archivolt made of independent voussoirs. The opening remains wide
// across the whole walking lane, including the spring of the arch.
function gate(k,x,z,y,rise,r,cross=false){
  const pt=(u,v,d)=>cross?[x+d,y+v,z+u]:[x+u,y+v,z+d];
  const base=rise-r*.63;
  const box=(u,v,w,h,d,m)=>k.box(...pt(u,v,0),cross?d:w,h,cross?w:d,m);
  for(const s of sides){
    const u=(r+.193)*s;
    for(let i=0;i<6;i++)box(u,(i+.5)*base/6,.394,base/6-.008,.525,i%2?stone:'stone');
    box(u,.187,.51,.374,.63,shale);
    box(u,.385,.471,.073,.604,ivory);
    box(u,base-.125,.535,.157,.72,ivory);
    box(u,base-.04,.493,.035,.698,'gold');
    box(u,base*.54,.135,base*.53,.569,'bronze');
  }
  const point=(i,dr,d)=>pt((r+dr)*Math.cos(Math.PI*i/15),base+(r*.63+dr)*Math.sin(Math.PI*i/15),d);
  for(let i=0;i<15;i++){
    const a=i+.009,b=i+.991,t=i===7?.375:.295;
    for(const s of sides)for(const [u,v,h,m] of [[0,.07,.016,'bronze'],[.07,.31,0,i%2?stone:ivory],[.31,.38,.016,shale]]){
      const d=s*(t+h);
      k.face([point(a,u,d),point(a,v,d),point(b,v,d),point(b,u,d)],m);
    }
    for(const h of [0,.38])k.face([point(a,h,-t),point(b,h,-t),point(b,h,t),point(a,h,t)],stone);
    for(const j of [a,b])k.face([point(j,0,-t),point(j,.38,-t),point(j,.38,t),point(j,0,t)],shale);
    // Fill above the curved head, on both sides of the cut.
    const head=j=>pt(Math.cos(j*Math.PI/15)*(r+.36),rise+.42,.0);
    k.face([point(i,.35,0),head(i),head(i+1),point(i+1,.35,0)],shale);
  }
}

function approaches(k,m){
  const {wall,block,slab,flight,lamp}=m;
  // A single dry sill sits 45 mm above the water. No water plane
  // continues into the stair and the rock faces end at its jambs.
  slab(-14.22,-9.8,-13.2,-10.2,sill,stone);
  wall(-9.63,-10.2,-9.63,-19.7,mid-.42,-.34);
  wall(-13.5,-10.03,-9.46,-10.03,sill-.39,-.34);
  wall(-13.17,-13.2,-13.17,-19.7,mid-.42,-.34);
  wall(-13.5,-13.37,-13,-13.37,sill-.42,-.34);
  block(-13.5,-9.46,-19.7,-10.2,-.54,-.32,'rock');
  roundel(k,-9.8,-1.768,-11.646,.863,true);
  roundel(k,-11.4,-4.591,-22.9,1.105,false);
  gate(k,-14.08,-11.7,sill,2.37,1.23,true);
  block(-14.3,-13.48,-13.2,-10.2,-.697,-.36,shale);
  for(const s of sides){
    block(-14.31,-13.5,-11.7+s*1.365-.135,-11.7+s*1.365+.135,sill-.24,-.65,shale);
    lamp(-14.53,-1.68,-11.7+s*1.435,.291);
    k.box(-14.39,-1.96,-11.7+s*1.435,.42,.145,.392,'bronze');
  }
  // Descent to the split. The wall to the right shields the large hall
  // until the final turn. A cooler lamp marks the treasury shortcut.
  flight(-11.4,-13.2,0,-6.5,3.2,sill,mid,18);
  slab(-27,-9.8,-22.9,-19.7,mid);
  flight(-9.8,-21.3,10.2,0,3.2,mid,high,29);
  slab(.4,3.6,-22.9,-14,high);
  slab(.4,3.6,-14,-9,high);
  wall(-27,-23.07,3.94,-23.07,high-.5,-2.2);
  wall(-23.8,-19.53,-13,-19.53,mid-.5,-2.2);
  wall(-9.8,-19.53,.4,-19.53,high-.5,-2.2);
  wall(-27.17,-23.24,-27.17,4,low-.4,-2.2);
  wall(3.77,-22.9,3.77,-9,high-.4,-2.2);
  wall(.23,-19.7,.23,-9,high-.4,-2.2);
  block(-27,3.6,-22.9,-19.7,-2.49,-2.21,shale);
  wall(-13,-19.67,-9.8,-19.67,-2.49,-.51,null);
  k.box(-11.4,-1.493,-19.67,3.2,1.966,.34,'rock');
  wall(.4,-19.53,3.6,-19.53,-5.43,-2.2);
  wall(-27,-19.53,-23.8,-19.53,-3.57,-2.2);
  wall(-27,3.83,-23.8,3.83,-6.3,-3.38);
  // The head walls fill the last .34 m of each soffit. Terminate the
  // finish in the masonry instead of sharing the visible return face.
  block(.4,3.6,-19.7,-9,-5.43,-5.1,null);
  k.box(2,-5.265,-14.18,3.2,.33,10.36,'teal');
  // Branch to the west. Two intermediate landings break the long rise.
  wall(-23.63,-19.7,-23.63,4,low-.4,-2.2);
  block(-27,-23.8,-19.7,4,-3.57,-3.29,null);
  k.box(-25.4,-3.43,-7.68,3.2,.28,23.36,'rock');
  flight(-25.4,-19.7,0,6.84,3.2,mid,-9.72,19);
  slab(-27,-23.8,-12.86,-10.87,-9.72,stone);
  flight(-25.4,-10.87,0,6.48,3.2,-9.72,-12.96,18);
  slab(-27,-23.8,-4.39,-2.48,-12.96,stone);
  flight(-25.4,-2.48,0,6.48,3.2,-12.96,low,18);
  // Cut stone ribs, eave shadows and small pools of lamplight draw
  // the eye from the rough exterior to the lacquered inner vestibule.
  const ribs=(x,z,h,cross=false,side=1,tall=3.16)=>{
    for(const s of sides){
      const u=s*1.49;
      const part=(v,w,b,d,mat)=>k.box(x+(cross?0:u),h+v,z+(cross?u:0),cross?d:w,b,cross?w:d,mat);
      part(tall*.5-.23,.221,tall+.47,.332,'stone');
      part(.026,.309,.41,.374,shale);part(tall-.2,.391,.188,.396,'bronze');
      part(.255,.266,.054,.358,ivory);
      part(tall-.34,.293,.07,.365,['bronze',0xffe5ba]);
      // Corbel blocks bear the projecting end of the lintel.
      const shelf=(inset,drop,w,b,d,m)=>{
        const a=u-s*inset;
        k.box(x+(cross?0:a),h+tall-drop,z+(cross?a:0),cross?d:w,b,cross?w:d,m);
      };
      shelf(.124,.321,.455,.142,.318,'wood');
      shelf(.218,.205,.676,.117,.382,'red');
      shelf(.292,.134,.756,.064,.402,'bronze');
      if(s===side){
        lamp(x+(cross?0:s*1.265),h+1.34,z+(cross?s*1.265:0),.32,x< -13.5);
        const bracket=(a,v)=>[x+(cross?0:s*a),h+v,z+(cross?s*a:0)];
        k.beam(bracket(1.434,.692),bracket(1.203,1.036),.098,.126,'wood');
        k.box(...bracket(1.36,1.021),.435,.095,.435,'bronze');
      }
    }
    k.box(x,h+tall,z,cross?.362:3.2,.28,cross?3.2:.362,'red');
    k.box(x,h+tall+.16,z,cross?.421:3.2,.062,cross?3.2:.421,'wood');
    for(const s of sides)k.beam([x+(cross?0:s*1.43),h+tall-.73,z+(cross?s*1.43:0)],
      [x+(cross?0:s*.74),h+tall,z+(cross?s*.74:0)],.168,.226,'red');
  };
  ribs(-11.4,-12.93,sill,false,1,2.39);
  ribs(-11.4,-16.8,-4.86);
  for(const x of [-22.9,-17.8,-13.78,-8.54,-5.13,-1.48])ribs(x,-21.3,mid-Math.max(0,x+9.8)*5.22/10.2,true,-1);
  for(const [z,y] of [[-18.29,-7.02],[-14.1,-9.18],[-11,-9.72],[-6.3,-12.06],[-3,-12.96],[1.62,-15.12]])ribs(-25.4,z,y,false,-1);
  for(const z of [-18.6,-15.3,-11.8]){
    ribs(2,z,high,false,1,4.38);
    lamp(.726,high+1.34,z,.32);
    k.box(.64,high+1.021,z,.435,.095,.435,'bronze');
  }
  gate(k,2,-9.18,high,4.52,1.6);
  gate(k,-25.4,3.84,low,3.68,1.6);
}

function shell(k,m){
  const {block,wall,slab}=m;
  slab(-16,20,-9,33,low);
  // The northwest corner passes under the existing pool. Step down
  // the soffit here rather than placing rock through the upper cave.
  block(-13.45,20.38,-9.35,33.38,-1.45,-1.11,'dark');
  block(-16.38,-13.45,-3.45,33.38,-1.45,-1.11,'dark');
  block(-16.38,-13.45,-9.35,-3.45,-3.98,-3.68,'dark');
  wall(-13.45,-9.35,-13.45,-3.45,-3.98,-1.45,'dark',.09);
  wall(-16.38,-3.45,-13.45,-3.45,-3.98,-1.45,'dark',.09);
  // The elevated north portal rests on an uninterrupted plinth.
  wall(-16,-9.17,-13.45,-9.17,low,-3.98);
  for(const [a,b] of [[-13.45,.4],[3.6,20]])wall(a,-9.17,b,-9.17,low,-1.45);
  wall(.4,-9.17,3.6,-9.17,low,high-.3);
  wall(.4,-9.17,3.6,-9.17,high+4.52,-1.45);
  wall(20.17,-9.34,20.17,33.34,low,-1.45);
  wall(-16.17,-9.34,-16.17,-3.45,low,-3.98);
  for(const [a,b] of [[-3.45,8],[12,33.34]])wall(-16.17,a,-16.17,b,low,-1.45);
  wall(-16.17,8,-16.17,12,high-.34,-1.45);
  for(const [a,b] of [[-16,0],[4,20]])wall(a,33.17,b,33.17,low,-1.45);
  wall(0,33.17,4,33.17,high-.34,-1.45);
  // West treasury, three clear bays wide, and the rear lamp vault.
  slab(-29,-16,4,16,low);
  // The continuous sill still stops movement. Leave two openings in
  // the render mesh for the deep instrument niches and their returns.
  wall(-29.17,3.66,-29.17,16.34,low,-6.3,null);
  for(const [y,Y] of [[low,low+.942],[low+4.546,-6.3]])
    k.box(-29.17,(y+Y)*.5,10,.34,Y-y,12.68,'brick');
  for(const [a,b] of [[3.66,4.966],[9.51,10.49],[15.034,16.34]])
    k.box(-29.17,low+2.744,(a+b)*.5,.34,3.604,b-a,'brick');
  wall(-29,3.83,-27,3.83,low,-6.3);
  wall(-23.8,3.83,-16,3.83,low,-6.3);
  wall(-29,16.17,-16,16.17,low,-6.3);
  block(-29,-16,4,16,-6.3,-6.02,null);
  k.box(-22.664,-6.16,10,12.672,.28,12,'teal');
  slab(-7.5,11.5,33,38.5,low);
  wall(-7.67,33,-7.67,38.5,low,-10.5);
  wall(11.67,33,11.67,38.5,low,-10.5);
  wall(-7.84,38.67,11.84,38.67,low,-10.5);
  block(-7.5,11.5,33,38.5,-10.5,-10.23,'dark');
  gate(k,-15.89,10,low,3.9,1.985,true);
  gate(k,2,32.91,low,3.88,1.985);
}

export function buildPalace(root,materials,colliders,obstacles,sheets,quality){
  const group=new T.Group();group.name='ruins-palace';root.add(group);
  const start=colliders.length;
  const light=palaceLight(materials,sheets[0].map,quality);
  // Keep the solid back beneath the sculpted surface.
  light.palette.dragon=light.palette.red;
  const k=makeKit(group,light.palette,colliders,obstacles,[]),m=masonry(k);
  function flush(name){
    const part=k.flush(name,true,indexMasonry);part.name='ruins-'+name;
    for(const mesh of part.children){
      mesh.castShadow=false;
      const key=mesh.material.name;
      mesh.userData.impactSurface=['red','wood','dark','teal','dragon'].includes(key)?'wood':
        ['bronze','gold','lamp'].includes(key)?'metal':'stone';
    }
    return part;
  }
  approaches(k,m);flush('west-stair');
  shell(k,m);const shellPart=flush('palace-shell');
  palaceGallery(k,m);
  inlay(k);returnGate(k,m);
  const hall=flush('processional-hall');
  const wheel=recordVault(k,m,flush);
  palaceWalls(k);const walls=flush('campaign-walls');
  palaceCanopy(k);const canopy=flush('palace-coffer');
  treasury(k);const vault=flush('treasury');
  throne(k,m);const seat=flush('throne');
  palaceRelief(sheets,walls,vault,seat,obstacles,light.uniforms);
  const deep=[shellPart,hall,walls,canopy,vault,seat,wheel,group.getObjectByName('ruins-lamps')];
  const lighting=light.finish(group,m.fixtures,colliders.slice(start));
  const update=(t,camera)=>{
    if(!camera)return;
    const {x,y,z}=camera.position;
    group.visible=y< -2.72||x< -4&&x> -28&&z< -4&&z> -24&&y<8;
    if(!group.visible)return;
    const inside=y< -3.1;
    for(const o of deep)o.visible=inside;
    lighting(t,inside);
  };
  update.wheel=wheel;
  update.beforeRender=hallOptics(group,light.uniforms);
  return update;
}
