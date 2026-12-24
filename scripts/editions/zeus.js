// The M4's thunder eagle. Dimensions are millimetres from the grasping
// hand. +station points to the flash hider. The open space in the handle,
// front of the barrel nut and magazine mouth belong to the base forging.
import {corona,diadem,reflexHood} from './aegis.js';
import * as T from 'three';
import {rolled,chase,cutStone,lustre} from './relief.js';

const hands=[-1,1];

// Cold-formed feather, swept along a spine. Separate normal islands on
// the quill, the two vanes and the bevel make the light roll in three
// different directions. Mirror the winding as well as the lateral offset.
function plume(batch,metal,x,rise,knots){
  const spine=new T.CatmullRomCurve3(knots.map(k=>new T.Vector3(...k)),false,'catmullrom',.43);
  const profile=[[-1,-.33],[-1,.03],[-.88,.26],[-.88,.26],[-.47,.61],[.13,1],
    [.13,1],[.29,.68],[.87,.24],[.87,.24],[1,.0],[1,-.33],[-1,-.33]];
  const n=12,N=profile.length;
  const indices=[],pos=[],tex=[];
  for(let i=0;i<=n;i++){
    const t=i/n,p=spine.getPoint(t),v=spine.getTangent(t);
    const r=Math.max(.07,p.z),l=r/Math.max(.01,Math.hypot(v.x,v.y));
    for(let j=0;j<N;j++){
      const [u,w]=profile[j],k=i*N+j;
      pos.push(x+w*Math.min(r*1.4,rise),p.y+u*l*v.x,-p.x+u*l*v.y);
      tex.push(t,u*.5+.5);
      if(i&&j&&j!==3&&j!==6&&j!==9)indices.push(k-N-1,k,k-N,k-N-1,k-1,k);
    }
  }
  const last=N*n,edge=[0,1,2,4,5,7,8,10,11];
  for(let i=2;i<edge.length;i++)indices.push(0,edge[i-1],edge[i],last,last+edge[i],last+edge[i-1]);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  g.setIndex(indices);g.computeVertexNormals();
  const mirror=g.clone().scale(-1,1,1),ix=mirror.index.array;
  for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];
  batch.add(g,metal,0,0,0);batch.add(mirror,metal,0,0,0);
}

export function thunderEagle(body,mag,wire){
  const midnight=lustre(0x0c1930,.31),blue=lustre(0x103582,.26);
  const silver=lustre(0xc3d8ee,.24),gold=lustre(0xfdb74c,.205),bronze=lustre(0x935020,.28);
  const crystal=lustre(0x0874df,.144,true);
  blue.defines.COBALT_MAG=1;blue.metalness=.745;
  blue.emissive.setHex(0x08216a);blue.emissiveIntensity=.38;
  silver.defines.EAGLE_SILVER=1;gold.defines.EAGLE_GOLD=1;
  wire.color.setHex(0x5edfff);wire.emissive.copy(wire.color);
  // The face dimension locates the outside of the cut, including bevel.
  function panel(batch,m,face,thick,outline,b=.53,r=2.1){
    const geo=rolled(outline,thick,b,r);
    for(const s of hands)batch.add(geo.clone(),m,s>0?face-b-thick:b-face,0,0);
  }
  const plate=(...a)=>panel(body,...a);
  const shoe=(...a)=>panel(mag,...a);
  const line=(m,x,v,d=1.55)=>chase(body,m,x,v,d);
  const ridge=(m,x,d,v)=>plume(body,m,x,d,v);
  const stud=(batch,m,x,a,h,r,d,sides=16)=>{
    for(const s of hands)batch.add(new T.CylinderGeometry(r,r,d,sides),m,x*s,h,-a,0,0,Math.PI*.5);
  };
  const rim=(m,x,a,h,r,t)=>{
    const g=new T.TorusGeometry(r,t,6,32).rotateY(Math.PI/2);
    for(const s of hands)body.add(g.clone(),m,s*x,h,-a);
  };

  // Skeletal cheek rest. The butt pad is one piece across the stock. The
  // chased lower strut returns to the original adjustment lever.
  body.add(rolled([-263,-4,-264,92,-254,108,-238,116,-158,113,-102,101,-81,86,
    -88,65,-126,58,-200,48,-235,30,-241,-1,-254,-10],54,1.35,6),midnight,-27,0,0);
  body.add(rolled([-258,-7,-239,-11,-194,2,-99,46,-86,67,-125,45,-207,11,-242,1],43,.95,3),blue,-21.5,0,0);
  body.add(rolled([-272,-6,-272,93,-264,107,-255,108,-259,-10],51,1.2,4),midnight,-25.5,0,0);
  plate(gold,30,2.7,[-267,-5,-267,93,-255,111,-230,114,-249,104,-255,86,-258,3],.6,2.5);
  line(silver,22,[[-258,-6,.4],[-236,-6,2.5],[-192,8,2.1],[-96,53,.2]],2);
  plate(blue,29.7,2.45,[-249,4,-251,91,-237,108,-169,107,-105,96,-87,84,-103,66,
    -196,53,-232,36],.64,4.8);
  line(gold,30,[[-249,1,.3],[-247,84,2.8],[-234,105,3.2],[-167,106,1.87],[-105,97,.22]]);
  line(gold,30,[[-249,3,.38],[-220,46,2.2],[-164,60,2.1],[-91,80,.18]]);
  // Broad primary feathers tie the shoulder to the shorter neck feathers.
  ridge(silver,30,3.25,[[-244,90,.08],[-210,90,5],[-168,91,7],[-127,86,6],[-94,83,.32]]);
  ridge(silver,30.4,3.4,[[-237,63,.1],[-205,74,5],[-170,78,6.1],[-143,79,3.4],[-125,80,.18]]);
  ridge(gold,30.2,2.6,[[-235,41,.06],[-216,56,2.9],[-191,65,3.3],[-162,70,.12]]);
  ridge(blue,32,2.8,[[-181,98,.08],[-143,94,6.8],[-113,88,7.6],[-89,83,.14]]);
  line(gold,32,[[-213,101,.12],[-161,101,1.75],[-119,94,2.1],[-87,84,.12]]);
  line(wire,33.1,[[-238,79,.1],[-206,82,1.08],[-157,85,1.5],[-124,84,.3]],.9);
  line(wire,31.7,[[-232,54,.1],[-205,64,.77],[-172,72,.8],[-129,79,.08]],.8);
  plate(gold,34.4,2,[-151,87,-128,98,-99,85,-126,73],.5,1);
  cutStone(body,crystal,34.6,-126,86,16.2,9.15,3.3);
  cutStone(body,wire,37.6,-126,86,8.6,1.8,1.15);
  for(const [a,y] of [[-242,97],[-241,33],[-100,83]]){
    stud(body,bronze,30,a,y,3.4,2);stud(body,gold,31,a,y,2.2,1.4,6);
  }

  // Raised receiver saddle with a dark undercut. The eagle faces the
  // muzzle on both sides. A separate lower mandible keeps the hooked
  // profile of the beak legible even in the small inventory render.
  plate(midnight,30.8,7.65,[-32,92,-24,102,62,105,124,103,155,89,152,68,
    121,56,78,46,32,46,-25,63],.82,4);
  plate(blue,31.65,1.65,[-28,94,13,100,80,101,133,97,152,85,147,70,105,58,58,49,2,58,-22,68],.4,3);
  line(gold,31.4,[[-30,92,.12],[-17,101,2.1],[49,103,2.1],[109,102,1.62],[153,89,.15]],1.6);
  line(gold,31.4,[[-29,66,.12],[21,51,2.15],[66,47,2.6],[108,55,1.8],[149,68,.14]],1.65);
  // Back-swept golden quills divided by channels of blue enamel.
  ridge(gold,32,2.7,[[-31,87,.1],[-10,92,3.6],[18,93,5.6],[45,91,4],[79,91,.28]]);
  ridge(silver,31.9,3.5,[[-27,72,.15],[-2,78,4.6],[22,81,5.2],[51,83,4],[79,84,.17]]);
  ridge(gold,31.9,2.9,[[-20,63,.12],[10,64,3],[36,71,4.4],[66,78,3],[80,79,.13]]);
  ridge(blue,31.94,2.82,[[11,53,.08],[42,61,5.2],[64,70,4.9],[82,75,.01]]);
  line(wire,33.2,[[-26,79,.1],[5,85,1.35],[31,87,1.56],[70,89,.14]],.95);
  line(wire,32.7,[[-6,68,.22],[25,73,.93],[61,81,1.05],[81,82,.25]],.98);
  // Three layers of swept cheek plumage, with the upper orbital ridge
  // casting an enamel shadow over the cabochon.
  plate(midnight,35.2,3.7,[16,96,58,96,79,102,112,99,119,91,137,86,
    147,75,145,61,138,56,129,65,112,67,97,55,77,48,45,50,58,62,26,56,40,74],.52,2.35);
  plate(silver,36.3,1.6,[28,95,64,95,81,101,111,97,119,89,113,75,102,69,90,58,
    61,51,73,63,36,57,53,73,25,72,56,85],.73,1.8);
  ridge(silver,36.36,2.43,[[1,96,.1],[41,88,6],[78,94,7.4],[104,94,4],[122,88,.16]]);
  ridge(silver,36.5,2.6,[[13,77,.14],[44,77,4.4],[70,82,5.6],[94,81,.09]]);
  ridge(silver,36.32,2.85,[[14,58,.13],[41,65,5.25],[67,74,6.3],[93,76,.22]]);
  ridge(silver,36.45,2.35,[[45,48,.1],[73,60,4.9],[91,69,4],[105,77,.2]]);
  line(blue,36.87,[[30,63,.04],[55,72,1.1],[71,76,.95],[83,76,.03]],.89);
  line(blue,37.62,[[48,55,.05],[70,64,1.2],[81,72,.7],[94,77,.06]],.82);
  line(gold,37.5,[[15,96,.11],[52,95,1.3],[87,101,2.38],[119,91,.15]]);
  // Deep cut behind the eye, pronounced brow and an electrum hooked beak.
  plate(midnight,39,2.55,[56,92,84,90,111,83,120,86,112,76,100,73,91,75,82,82],.44,1.2);
  plate(gold,39.7,1.45,[62,94,88,92,111,86,123,88,113,81,98,83,85,87],.47,1.35);
  plate(wire,39.76,1,[80,86,96,83,109,80,101,77,94,77,89,80],.24,.76);
  cutStone(body,crystal,39.7,97,80.7,4.5,3.75,2.15);
  cutStone(body,wire,41.85,97,80.7,1.04,2.58,.62);
  line(wire,38,[[35,83,.15],[60,87,1.1],[78,86,1.12],[94,81,.07]],1);
  plate(bronze,37,2.2,[89,67,109,73,133,69,120,65,105,65,84,57],.5,1.4);
  line(gold,37.2,[[88,61,.1],[109,68,2.34],[127,69,.4]]);
  plate(gold,39.1,3.55,[102,71,114,88,128,87,139,82,145,74,144,63,138,57,137,66,130,72,116,73],.92,2.42);
  ridge(gold,39.28,2.45,[[105,72,.07],[118,81,4.2],[134,80,3.2],[142,74,1.8],[142,61,.08]]);
  line(silver,39.2,[[111,84,.08],[122,87,1.06],[136,82,.5],[144,74,.13]],.75);
  line(bronze,41.2,[[116,80,.01],[122,81,1.2],[126,80,.1]],.58);
  line(wire,32.48,[[51,51,.1],[86,53,.9],[111,59,1.2],[131,63,.1]],.74);

  // The sight channel is 23 mm high. Run the trim above the opening,
  // then return it around the elevation wheel and the rear aperture.
  plate(blue,18.66,3.45,[6,141,9,155,40,156,134,151,146,147,150,139,121,140,48,141],.4,1.4);
  line(gold,18.7,[[5,154,.15],[23,156,1.81],[82,153,1.5],[135,150,1.31],[148,144,.08]],1.2);
  line(silver,18.72,[[6,142,.24],[26,142,1.42],[82,141,1.31],[146,140,.15]],1.35);
  ridge(silver,18.72,1.36,[[7,153,.12],[27,151,3.45],[51,147,2.32],[99,146,.09]]);
  plate(gold,20.4,1.2,[32,144,56,151,83,149,73,146,128,147,64,142,70,146],.21,.55);
  line(wire,20.4,[[9,145,.05],[31,146,1.08],[64,151,.62],[135,147,.04]],.73);
  rim(gold,19.46,-12,128,10.12,1.03);
  rim(blue,19.9,-12,128,7.58,.99);
  stud(body,bronze,20,-12,128,5.98,1.55,12);
  cutStone(body,crystal,20.62,-12,128,5.32,5.32,1.79);
  cutStone(body,wire,22.3,-12,128,2.79,1.23,.48);
  plate(midnight,19,2.12,[-34,141,-32,156,-22,159,8,156,13,144,-4,141],.48,1.45);
  ridge(gold,19,1.83,[[-34,156,.11],[-20,155,2.93],[-2,150,1.86],[13,149,.09]]);
  ridge(silver,19.1,1.9,[[-33,150,.1],[-24,147,2.1],[-10,145,1.76],[9,147,.1]]);
  line(wire,20,[[-32,153,.04],[-16,151,.85],[3,148,.1]],.56);
  // Engraved saddle on the back of the optic, visible on axis.
  for(const s of hands){
    for(let i=0;i<3;i++){
      const feather=new T.OctahedronGeometry(1).scale(1.3-i*.16,5.6-i*.61,1.14);
      body.add(feather,i===1?silver:gold,s*(4.75+i*2),147+4.2*i,40-i*.85,.16,0,-s*.92);
    }
  }
  body.add(new T.OctahedronGeometry(1).scale(3.18,6.54,2.38),crystal,0,151,39.44,.18);
  reflexHood(body,midnight,gold,silver);
  // Recessed calibration dial below the optic.
  for(const [m,a,h,r,t] of [
    [gold,-45.84,126,5.52,.65],[blue,-46,126,4.44,.45]]){
    body.add(new T.TorusGeometry(r,t,6,40),m,0,h,-a);
  }
  plate(midnight,21.6,3.2,[15,154,32,164,47,164,78,152,57,151,37,157],.36,1.05);
  line(gold,21.8,[[14,154,.08],[32,161,1.54],[46,162,1.1],[75,152,.09]],.88);

  // A pinned pivot rather than a floating set of feathers. The rear
  // housing is below the peep sight and above the charging handle.
  stud(body,midnight,21.55,43,146.7,9.45,6.18,24);
  stud(body,bronze,25.36,43,146.7,8.5,4.05,16);
  rim(gold,27.37,43,146.7,7.4,1.27);
  cutStone(body,crystal,27.96,43,146.7,6.44,6.44,2.17);
  cutStone(body,wire,29.89,43,146.7,4.14,1.17,.72);
  for(const [m,r,d,z] of [[midnight,9.28,2.8,44.76],[bronze,8.51,1.34,46.42]])
    body.add(new T.CylinderGeometry(r,r,d,12),m,0,126,z,Math.PI/2);
  body.add(new T.TorusGeometry(8.22,.94,6,32),gold,0,126,47.32);
  // Polished steps and laurel leaves frame the elevation housing.
  for(const sign of hands){
    for(let i=0;i<5;i++){
      const leaf=new T.OctahedronGeometry(1).scale(1.65,3.94,1.31);
      body.add(leaf,i%2?gold:silver,sign*(8.1+1.54*i),115+i*4.32,47.36,0,0,-sign*(.87-.122*i));
    }
    for(let i=0;i<3;i++)
      body.add(new T.OctahedronGeometry(1).scale(1.8,2.55,1.34),wire,sign*(13.45+2.65*i),123+i*4.4,47.92);
  }
  // Gold crest, faceted lateral bearing and sapphire at the wing pivot.
  rim(silver,29.66,43,146.7,9.73,.8);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    stud(body,gold,30.36,43+9.72*Math.cos(a),146.7+9.72*Math.sin(a),.86,1.65,6);
  }
  // Inlaid stepped key around the stock window, centred on the same engraving.
  for(let i=0;i<7;i++){
    const u=-228+11*i,h=101.3+.015*(u+228);
    line(gold,30.1,[[u,h,.24],[u+1,h+2.1,.65],[u+6.7,h+2.1,.63],[u+7.5,h-.35,.15]],.62);
  }
  // The fixed throat and removable box have a small dark reveal. No
  // geometry spans the joint. Keep the taper of the original curved mag.
  plate(blue,28.22,2.28,[75,17,78,49,137,61,147,55,147,16],.54,1.65);
  line(gold,28.36,[[73,17,.17],[91,17,1.36],[132,17,1.62],[148,21,.13]],1.12);
  // The two hooked talons frame a small sapphire above the moving bolt.
  for(const s of hands){
    const feather=(m,x,w,k)=>ridge(m,x,w,k.map(([a,h,r])=>[111+a*s,h,r]));
    feather(gold,28.26,2.34,[[32,50,.08],[23,41,2.66],[10,37,3.2],[3,25,.13]]);
    feather(silver,28.42,1.7,[[30,39,.08],[22,33,2.45],[14,30,1.9],[7,21,.14]]);
    feather(wire,28.64,.7,[[33,32,.06],[24,28,.75],[17,25,.5],[11,21,.04]]);
  }
  plate(gold,30.75,2.2,[102,41,111,50,120,41,111,26],.29,.88);
  cutStone(body,crystal,30.9,111,39.5,6.96,9.2,2.5);
  cutStone(body,wire,33.25,111,39.5,1.17,4.4,.7);
  for(const [a,y] of [[82,25],[139,25]]){
    stud(body,gold,28.4,a,y,2.8,1.14);stud(body,midnight,29,a,y,1.52,.6,6);
  }
  shoe(midnight,19,3.86,[75,4,144,4,148,-42,159,-96,91,-111,79,-47],.72,2.4);
  shoe(blue,20.45,1.7,[78,2,142,2,146,-43,156,-93,93,-107,82,-46],.52,1.85);
  const flute=(m,x,d,v)=>plume(mag,m,x,d,v);
  const vein=(m,x,v,d=1.1)=>chase(mag,m,x,v,d);
  vein(gold,20.7,[[80,3,.23],[84,-42,1.8],[89,-74,1.75],[98,-106,.22]]);
  vein(gold,20.72,[[142,2,.26],[146,-42,1.89],[155,-92,1.21]]);
  flute(silver,20.8,1.72,[[86,-2,.1],[92,-28,3.91],[104,-48,3.3],[124,-71,.16]]);
  flute(silver,20.8,1.72,[[137,-2,.13],[133,-30,4.7],[128,-50,3],[122,-70,.15]]);
  flute(gold,21,1.2,[[90,-42,.14],[98,-62,2.65],[115,-79,2.52],[129,-93,.04]]);
  flute(gold,21,1.2,[[142,-34,.1],[141,-65,2.5],[135,-80,2],[129,-93,.1]]);
  shoe(midnight,22.9,2.25,[97,3,131,3,132,-31,124,-54,116,-58,100,-32],.53,2);
  cutStone(mag,crystal,23.9,114,-17,8.4,15,2.45);
  for(const sign of hands){
    const curl=(m,x,w,list)=>flute(m,x,w,list.map(([a,h,r])=>[114+sign*a,h,r]));
    curl(gold,24.2,1.75,[[13,1,.07],[10,-20,1.76],[5,-32,2.04],[0,-45,.09]]);
    curl(silver,24.45,1.1,[[15,-12,.12],[13,-25,1.48],[7,-37,1.51],[0,-53,.15]]);
  }
  vein(wire,21.26,[[144,-19,.09],[143,-59,1.19],[137,-84,.82],[129,-97,.13]],.7);
  // A compact bevelled shoe instead of a second box below the magazine.
  mag.add(rolled([86,-105,159,-89,165,-93,168,-108,161,-118,104,-131,91,-126],39,1.2,3.4),midnight,-19.5,0,0);
  shoe(blue,21.7,2.36,[89,-107,160,-92,166,-104,160,-114,104,-127,93,-122],.48,2);
  vein(gold,22,[[88,-107,.4],[109,-104,2.46],[149,-96,2],[162,-93,.36]],1.63);
  vein(silver,22,[[92,-116,.2],[108,-125,2.5],[151,-115,2.31],[165,-103,.3]],1.52);
  vein(wire,22,[[98,-114,.1],[114,-116,1.26],[153,-107,1.2],[161,-100,.18]],.74);

  // Suit the removable box on its narrow rear face as well. These bands
  // travel with the magazine, never the receiver or the hand controller.
  for(let j=0;j<3;j++){
    const h=-23-j*19,a=79+3.9*j;
    for(const s of hands){
      mag.add(new T.BoxGeometry(14,2.2,1.7),gold,s*6,h,a*-1+1.9,0,0,s*.32);
      mag.add(new T.BoxGeometry(13,1.18,1.8),wire,s*6,h-3.3,a*-1+2,0,0,s*.32);
    }
  }
  return (time,wake,kick,reload,draw,fx)=>{
    wire.emissiveIntensity=.42+fx*(.075*Math.sin(time*3.4)+.44*wake+1.23*kick+.22*draw);
    crystal.emissiveIntensity=.29+fx*(.28*wake+.47*draw+.09*reload+1.25*kick);
  };
}


// Three independent metal vanes on each shoulder of the carry handle.
// Length follows the quill, width tapers twice at the notched tip. The
// returns and the channel are actual facets, so they remain visible from
// the rear, from either side, and when the armory model is turned over.
function pinion(span,width,side){
  const ribs=[[-1,0],[-.84,.42],[-.53,.7],[-.39,.84],[-.28,.39],[-.18,.34],
    [.17,.34],[.28,.4],[.41,.92],[.79,.65],[1,0]];
  const profile=[[0,0,.39],[.09,.006,.76],[.23,.006,1],[.38,-.027,1],
    [.56,-.061,.95],[.65,-.062,.84],[.71,-.056,.74],[.74,-.033,.55],
    [.735,-.047,.7],[.84,-.008,.52],[.94,.054,.24],[1,.12,.009]];
  const p=[],uv=[],ix=[];
  for(const face of [-1,1])for(let j=1;j<ribs.length;j++){
    const base=p.length/3;
    for(let i=0;i<profile.length;i++){
      const [u,lift,w]=profile[i];
      for(const k of [j-1,j]){
        const [v,h]=ribs[k];
        p.push(side*span*u,span*lift+width*v*w,
          face*(.35+width*h*.375)*Math.sqrt(w)+span*.062*u*u);
        uv.push(u,v);
      }
      const a=base+i*2;
      if(i){
        if(side*face>0)ix.push(a-2,a,a+1,a-2,a+1,a-1);
        else ix.push(a-2,a+1,a,a-2,a-1,a+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(ix);geometry.computeVertexNormals();
  return geometry.toNonIndexed();
}

// The two rows of electrodes share the same pulse, in the moving
// part's local UV frame. Each vane uses one batch for trim and conductors.
function pinionFinish(storm){
  const m=lustre(0xacc8ff,.23);
  const base=m.onBeforeCompile;
  m.customProgramCacheKey=()=> 'zeus-pinion-1';
  m.onBeforeCompile=s=>{
    base.call(m,s);s.uniforms.storm=storm;
    s.vertexShader='varying vec2 plumeUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nplumeUV=uv;');
    s.fragmentShader='uniform vec4 storm; varying vec2 plumeUV;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float u=plumeUV.x,v=plumeUV.y;
        float tooth=abs(v);
        float channel=1.-smoothstep(.21,.29,tooth);
        float rootClasp=1.-smoothstep(.135,.142,u);
        float edging=max(rootClasp,max(smoothstep(.79,.89,tooth),1.-smoothstep(.032,.047,abs(tooth-.393))));
        float tipGold=smoothstep(.77,.784,u-.042*tooth);
        float wireEdge=1.-smoothstep(.012,.025,abs(u-.182-.029*v));
        edging=max(edging,max(tipGold,wireEdge));
        float plume=mix(.05,.84,smoothstep(-.2,.97,v))*(1.-edging);
        vec3 indigo=vec3(.009,.036,.14),goldLeaf=vec3(1.,.53,.094);
        vec3 finishMetal=mix(indigo,vec3(.87,.929,1.),plume);
        finishMetal=mix(finishMetal,goldLeaf,edging);
        float cut=1.-smoothstep(.035,.055,abs(fract(15.*u+.78*v)-.5));
        finishMetal*=1.-.38*cut*step(.42,tooth)*(1.-edging);
        // Satin barbs radiate from the spine, separated by polished edges.
        float comb=.5+.5*cos((u-.045*tooth)*153.);
        float vaneBand=smoothstep(.39,.55,tooth)*(1.-edging);
        finishMetal=mix(finishMetal,vec3(.93,.69,.28),.54*storm.z*vaneBand);
        finishMetal*=1.-.31*comb*vaneBand;
        diffuseColor.rgb=finishMetal;
        roughnessFactor=.19+.105*plume+.043*cut;`)
      .replace('#include <opaque_fragment>',`
        // A deep blue cut with a wandering white filament behind
        // the lips of the feather. Tint only the narrow crest white.
        float wave=pow(.5+.5*cos(7.3*u-5.4*storm.x),5.);
        float flux=storm.y*(.26+.74*wave+1.14*storm.z+1.94*storm.w);
        float vein=exp(-13.*tooth*tooth)*smoothstep(.13,.23,u);
        float filament=.088*sin(u*23.+6.1*storm.x)+.044*cos(43.*u-storm.x*6.9);
        float arc=exp(-20.*abs(v-filament));
        float crown=pow(.5+.5*cos(19.*u+7.*v-2.*storm.x),4.);
        vec3 electric=mix(vec3(.003,.043,.62),vec3(.003,.38,1.),.18+.74*wave);
        vec3 fire=vein*(electric*(.32+.85*flux)+channel*arc*vec3(.47,.91,1.)*(.48+flux));
        float glint=exp(-abs(.46+dot(ray,vec3(.26,.87,-.25))-.43*u)*18.);
        float edgeLine=1.-smoothstep(.027,.051,abs(tooth-.375));
        vec3 bright=mix(finishMetal,vec3(1.,.81,.5),edging);
        outgoingLight=outgoingLight*vec3(.34,.30,.23)*(1.-.85*vein)+
          finishMetal*(.072+.25*windowLight+.39*lip+.075*fres);
        outgoingLight=outgoingLight/(.91+.29*outgoingLight);
        outgoingLight+=edging*goldLeaf*(.13+.16*wave*storm.y+.27*glint)+
          bright*(.38*glint+.55*edgeLine)*(.7+.3*crown);
        outgoingLight+=vaneBand*vec3(.16,.55,1.)*comb*(.18+flux*.44);
        outgoingLight+=fire+vein*wave*storm.y*vec3(.012,.069,.234);
        outgoingLight+=vec3(.48,.81,1.)*smoothstep(.98,1.,u)*(.3+flux);
        #include <opaque_fragment>`);
  };
  return m;
}

// Fit a faceted sapphire directly into the rear elevation socket. Its
// internal storm is refracted in object space, unconnected to screen UVs.
function stormLens(storm){
  const m=lustre(0x206df8,.16,true),base=m.onBeforeCompile;
  m.customProgramCacheKey=()=> 'zeus-eye-1';
  m.onBeforeCompile=s=>{
    base.call(m,s);s.uniforms.storm=storm;
    s.fragmentShader='uniform vec4 storm;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=vChase.xy/7.45+normal.xy*.065;
      float r=length(p),a=atan(p.y,p.x+.0001);
      float flicker=storm.y*(.63+.25*storm.z+storm.w);
      float drift=storm.x*2.6;
      float phi=a*3.+3.6*r+drift;
      float curl=.5+.5*cos(2.*a+3.*r+drift+.46*sin(7.*a-drift));
      float coiled=abs(r-.65-.109*cos(phi)-.063*sin(7.*a+drift));
      float arc=exp(-20.*coiled);
      float rim=exp(-19.*abs(r-.89));
      float pit=exp(-12.5*r*r);
      vec3 blue=mix(vec3(.003,.021,.16),vec3(.01,.33,.98),curl);
      outgoingLight=outgoingLight*.09+blue*(.085+flicker*.27)+
        vec3(.065,.38,1.)*(arc+rim*.75+pit)*(.58+flicker)+vec3(.81,1.,1.)*pit*pit*(.67+1.4*flicker);
      #include <opaque_fragment>`);
  };
  return m;
}

export function eagleCrown(group,front){
  const dial=diadem(group),halo=corona(group,front);
  const storm={value:new T.Vector4()};
  const lens=new T.Mesh(new T.IcosahedronGeometry(7.45,1),stormLens(storm));
  lens.name='zeus-storm-eye';lens.position.set(0,126,46.65);lens.scale.z=.4;
  group.add(lens);
  const material=pinionFinish(storm),vanes=[];
  for(const side of hands)for(let i=0;i<3;i++){
    const span=[105,84,62][i];
    const mesh=new T.Mesh(pinion(span,[11.5,9.1,7.2][i],side),material);
    mesh.name='zeus-pinion-'+(side<0?'L':'R')+i;
    mesh.position.set(side*(21.3+i*2.3),148.4-i*2.6,-43+i*2.1);
    const point=new T.Vector3(side*span,span*.12,span*.062);
    group.add(mesh);
    vanes.push({i,side,mesh,point,contact:new T.Vector3()});
  }
  const contacts={vanes,power:0,surge:0};
  const {smoothstep:fade,clamp}=T.MathUtils;
  let lastStage=0,raisedAt=-10,previous=-1;
  function update(time,clip,phase,stage,wake,kick,fx,display,aim){
    const drawing=clip==='select',loading=clip==='reload';
    const contiguous=time>=previous&&time-previous<.5;
    if(!contiguous||!fx||!stage||drawing)raisedAt=-10;
    else if(stage>lastStage)raisedAt=time;
    lastStage=stage;previous=time;
    const elapsed=time-raisedAt;
    const up=fade(elapsed,0,.14)*(1-fade(elapsed,.21,.76));
    const flare=drawing?fade(phase,.46,.65)*(1-fade(phase,.74,.99)):0;
    const lock=loading?fade(phase,.456,.525)*(1-fade(phase,.529,.69)):0;
    const flash=clamp(lock+.96*up+.94*flare+kick*.88+display,0,1);
    dial.rotation.z=.782*wake+.64*display+.13*flash+lock*1.31-front.value.y*.26;
    halo((1-aim)*fx*clamp(.88*flare+display+.81*up,0,1));
    front.value.w=fx*flash;
    const on=Number(fx>0);
    const breathe=on*.018*Math.sin(time*2.45);
    const resting=.45+.345*wake+breathe+.105*front.value.y;
    const clear=loading?1-.88*fade(phase,.01,.19)*(1-fade(phase,.83,.995)):clip==='lower'?1-fade(phase,0,.55):1;
    for(const {i,side,mesh,point,contact} of vanes){
      // The first clutch releases at the top of the charging stroke.
      // The three pins open in sequence, then settle against their stops.
      const open=drawing?fade(phase,.43+i*.045,.65+i*.045):1;
      const step=(1-aim)*clear*open*clamp(resting+on*((.82-.22*wake)*(flare+up+display)+.15*kick),0,1);
      const pitch=.018-i*.091+step*(.704-i*.247)+display*(.22-.11*i);
      const rake=-1.4+(.9+.054*i)*fade(step,0,.61)+.166*fade(step,.64,1);
      mesh.rotation.set(0,side*rake,side*pitch,'YZX');
      contact.copy(point).applyQuaternion(mesh.quaternion).add(mesh.position);
      // Same normalized frame as the surface-discharge batch.
      contact.set(contact.x/637,(contact.y-85)/637,(45-contact.z)/637);
    }
    storm.value.set(on*time,fx,wake,flash);
    contacts.surge=fx*clear*flash;
    contacts.power=fx*(1-aim)*clear*(.23+.61*wake+.81*flash)*(drawing?fade(phase,.55,.72):1);
  }
  return {contacts,update};
}
