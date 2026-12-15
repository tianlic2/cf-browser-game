// World space, after the Source map's X reflection. All six values are
// min/max pairs, in XYZ order. The same cuts drive faces, solid brushes,
// radar, the rain atlas and both sets of reflection/lighting triangles.
export const deckY = .0254;
export const hatch = [-9.65,-4.35,-.22,.035,4.25,12.10];
export const well = [-11.45,-4.20,-3.1,-2.35,0,13.8];
export const shipEdge = 23.18;
export const wingEnd = 29.4;
export const outerEnd = 74;
export const palaceStair = [19.45,22.05,13,21.06];
export const poolStair = [-21.66,-18.55,11.90,20.92];
// Aft and forward coamings share the same width and sill. Each side apron
// stops at the actual outer face of its cabin, not the playable bounds.
export const gates = [-9,9];
export const gateRadius = 1.52;
export const endDecks = [
  {sign:-1, room:46.356, wall:46.885, taper:61, tip:12.85},
  {sign: 1, room:45.043, wall:45.571, taper:69, tip:18.10}
];
export function sheerAt(z) {
  const {taper,tip}=endDecks[z>0?1:0];
  return shipEdge+(tip-shipEdge)*Math.max(0,Math.min(1,(Math.abs(z)-taper)/(outerEnd-taper)));
}
// In clockwise plan order. These patches feed both the native painted plate
// and support colliders, so the stair void never has a residual invisible lid.
export function extraPlates(rect,bevel) {
  const [ax,bx,az,bz]=poolStair;
  rect(-shipEdge,-14.68,-wingEnd,az);
  rect(-shipEdge,ax,az,bz);
  rect(bx,-14.68,az,bz);
  rect(-shipEdge,-14.68,bz,wingEnd);
  const [left,right,front,back]=palaceStair;
  rect(15.1,shipEdge,-wingEnd,front);
  rect(15.1,left,front,back);
  rect(right,shipEdge,front,back);
  rect(15.1,shipEdge,back,wingEnd);
  for(const {sign:s,room,wall,taper,tip} of endDecks){
    const run=(a,b,c,d)=>rect(a,b,Math.min(s*c,s*d),Math.max(s*c,s*d));
    run(-shipEdge,-14.68,wingEnd,wall);
    run(15.1,shipEdge,wingEnd,wall);
    for(const x of gates)run(x-gateRadius,x+gateRadius,room,wall);
    run(-shipEdge,shipEdge,wall,taper);
    bevel(s,taper,tip);
  }
}
export const boatZ = 2.1;
// Free height below the plate needs to include an entire running jump
// beside the original painted timber box, including the standing head hull.
export const galleryY = 3.58;

// Some loads share a single BSP side panel over several brushes. Keep
// the upper crosspieces at the three underpasses; line their sawn ends.
export const bays = [
  [-15.35,-11.49,-.008,3.038,-21.53,-15.19],
  [-15.35,-11.49,-.008,3.038,-5.68,3.83],
  [-15.35,-11.49,-.008,5.99,3.83,8.62],
  [-15.35,-11.49,-.008,3.038,20.21,26.54],
  [11.71,15.40,.012,3.038,-27.86,-21.53],
  [11.71,15.40,.012,6.65,-2.54,26.06],
];
const fenceCuts = [
  [-15.5,-14.715,.04,10.8,-wingEnd,wingEnd],
  [14.97,15.60,.04,10.8,-wingEnd,wingEnd],
];
// Leave the suspended platform and its operating cables above the new crossing.
const cuts=[hatch,well,...bays,...fenceCuts,
  // A rendering-only inner hull sheet passes through the new void at -9.37.
  // Cut just the occupied volume, keeping all cargo floors and the outer skin.
  [-12.25,22.65,-16.1,-4.03,13.8,53.25],
  [-22.25,-12.25,-16.1,-5,29.18,53.25],
  [-22.25,22.25,-16.1,-5,53.25,68.87],
  [-20.17,20.17,-16.1,-5,68.87,72.18],
  ...endDecks.flatMap(({sign:s,room,wall})=>gates.map(x=>[
    x-gateRadius,x+gateRadius,.026,2.78,Math.min(s*room,s*wall)-.06,Math.max(s*room,s*wall)+.06
  ])),
  [11.65,15.4,6.10,9.3,-4,6.972],
  [11.65,15.4,6.64,9.3,11.066,26.06],
  [14.80,15.4,6.64,9.3,6.97,11.066],
];

export function boxBrush(x0,x1,y0,y1,z0,z1,walkable=true) {
  return {x:(x0+x1)/2,hx:(x1-x0)/2,z:(z0+z1)/2,hz:(z1-z0)/2,y0,h:y1,
    planes:[[-1,0,0,-x0],[1,0,0,x1],[0,-1,0,-y0],[0,1,0,y1],[0,0,-1,-z0],[0,0,1,z1]],
    textures:['refit/steel'],roundedFootprint:true,walkable};
}

function overlaps(a,b) {
  for(let i=0;i<6;i+=2)if(a[i+1]<=b[i] || a[i]>=b[i+1])return false;
  return true;
}

// Split only axis-aligned deck, cargo and fence brushes. Never approximate
// an oblique stack or crane by its bounds. Discard exporter seams < 4 cm.
function cutBox(c,b) {
  const box=[c.x-c.hx,c.x+c.hx,c.y0,c.h,c.z-c.hz,c.z+c.hz];
  if(!c.roundedFootprint || !overlaps(box,b))return [c];
  const result=[];
  for(let i=0;i<6;i+=2) {
    for(const outer of [0,1]) {
      const length=outer ? box[i+1]-b[i+1] : b[i]-box[i];
      if(length<=0)continue;
      const piece=box.slice();
      piece[i+1-outer]=b[i+outer];
      box[i+outer]=b[i+outer];
      if(length<.04)continue;
      result.push({...c,...boxBrush(...piece,c.walkable),textures:c.textures});
    }
  }
  return result;
}

export function openShip(data) {
  // Opening a bay may split one brush into several. Preserve its authored
  // ID on all surviving fragments for diagnostics and jump checkpoints.
  data.colliders.forEach((c,i)=>{c.sourceBrush=i;});
  for(const cut of cuts)data.colliders=data.colliders.flatMap(c=>
    c.textures.some(t=>/texture_23[23]$/.test(t))?[c]:cutBox(c,cut));
  // The original overview stores elevated panels as well as ground loads.
  data.topdown=data.topdown.filter(p=>!bays.some(([x0,x1,,,z0,z1])=>
    p.x>x0 && p.x<x1 && p.z>z0 && p.z<z1));
  data.topdown=data.topdown.filter(p=>!(Math.abs(p.x)>14.7&&p.hx<.25&&p.hz>20));
  for(const s of [-1,1]) {
    data.topdown.push({x:19.1*s,z:0,hx:4.1,hz:wingEnd,kind:'walk'});
    data.topdown.push({x:s*shipEdge,z:0,hx:.095,hz:wingEnd,kind:'hull'});
  }
  data.topdown.push({x:20.75,z:17.03,hx:1.3,hz:4.03,kind:'stairs'},
    {x:-7,z:8.175,hx:2.65,hz:3.925,kind:'stairs'},
    {x:13.98,z:11.78,hx:1.46,hz:6.22,kind:'bridge'},
    ...[2.84,20.73].map(z=>({x:13.98,z,hx:1.46,hz:2.72,kind:'stairs'})));
  data.bounds.hl=outerEnd+.5;
  // Leave the same four clear doorways in the radar footprint.
  for(const {sign:s,wall,taper,tip} of endDecks){
    data.topdown=data.topdown.filter(p=>!(p.hx>6 && p.hz<.5 && Math.abs(p.z-s*wall)<.8));
    for(const [a,b] of [[-15,-10.52],[-7.48,7.48],[10.52,15]])
      data.topdown.push({x:(a+b)/2,z:s*(wall-.27),hx:(b-a)/2,hz:.29,kind:'container'});
    for(const side of [-1,1]){
      data.topdown.push({x:side*19.15,z:s*(wingEnd+wall)/2,hx:4,hz:(wall-wingEnd)/2,kind:'walk'});
      data.topdown.push({x:side*shipEdge,z:s*(wingEnd+taper)/2,hx:.10,hz:(taper-wingEnd)/2,kind:'hull'});
    }
    data.topdown.push({x:0,z:s*(wall+taper)/2,hx:shipEdge,hz:(taper-wall)/2,kind:'walk'});
    for(let i=0;i<6;i++){
      const z=s*(taper+(i+.5)*(outerEnd-taper)/6);
      data.topdown.push({x:0,z,hx:sheerAt(z),hz:(outerEnd-taper)/12,kind:'walk'});
    }
    data.topdown.push({x:0,z:s*outerEnd,hx:tip,hz:.14,kind:'hull'});
  }
  data.navigationMaxHeight=galleryY+.01;
  data.navigationLinkClimb=.59;
  // Follow a single stair tread (17–18cm). Larger drops still leave the
  // ground normally. This is independent of the jump arc and climbing limit.
  data.smoothGroundTransitions=true;
  data.groundSnap=.21;
  data.downhillViewRecovery=3.7;
  data.uphillViewRecovery=3.7;
  // These are first patrols only. Leave the other slots on the original
  // lanes, and let the ordinary perception planner interrupt every route.
  const pt=(x,z,y=deckY)=>({x,y,z});
  data.entryPatrols={
    // Explore the pad from a back door, then rejoin the old central lanes
    // by way of the covered eastern passage. No live player coordinates.
    0:[pt(9,-47.96),pt(5.1,-53.67),pt(7.06,-62),pt(12,-64.79),pt(18.65,-63.9),pt(18.65,-50),pt(18.81,-27)],
    3:[pt(-9.78,-19),pt(-7.72,1.8),pt(-5.17,12.64),pt(-5.24,3.35,-2.4384),
       pt(-10.37,1.1,-2.4384),pt(-10.38,11.37,-5.15),pt(-20.12,11.32,-5.15),pt(-20.1,21.62)],

    1:[{x:-18.3,y:deckY,z:-16.8},{x:-18.55,y:deckY,z:1.52},{x:-9.5,y:deckY,z:1.52}],
    5:[pt(17.73,-25.1),pt(17.54,-8.71),pt(17.56,11.64),pt(20.75,11.64),
       pt(20.75,25.87,-6.55),pt(10,25.87,-11.15),pt(10,51.42,-11.15),
       pt(3.76,51.42,-11.15),pt(3.76,41,-15.65),pt(15.38,41,-15.65)],
    4:[{x:13.98,y:deckY,z:-.87},{x:13.98,y:galleryY,z:11.78},{x:13.98,y:deckY,z:24.65}],
    6:[pt(17.7,-25),pt(17.5,-9.3),pt(17.5,4.26),pt(19.21,27.86),pt(18.18,44.6),
       pt(18.18,54.86,3.19),pt(18.18,66.45),pt(3.22,67.95),pt(3.12,53.7)]
  };
}

function subtract(poly,b) {
  const outside=[];
  for(let k=0;k<6;k++) {
    const axis=k>>1, edge=b[k], sign=k%2?-1:1;
    let prev=poly.at(-1), a=(prev[axis]-edge)*sign;
    const keep=[],reject=[];
    for(const p of poly){
      const d=(p[axis]-edge)*sign;
      if((a<0)!==(d<0)){
        const t=a/(a-d);
        const v=prev.map((x,i)=>x+t*(p[i]-x));
        keep.push(v);reject.push(v);
      }
      (d<0?reject:keep).push(p);
      prev=p;a=d;
    }
    if(reject.length>=3)outside.push(reject);
    if(keep.length<3)break;
    poly=keep;
  }
  return outside;
}

// Clip in reflected space and interpolate both texture coordinates and
// lightmap coordinates. Keep the input interleaved (7 floats per corner):
// the ship's corrugation, board bevels and door tooling consume this format.
export function openShipFaces(src,deck) {
  const rows=[];
  for(let i=0;i<src.length;i+=21) {
    const bounds=[];
    for(let j=0;j<3;j++){
      const s=j===0?-1:1;
      const a=s*src[i+j],b=s*src[i+7+j],c=s*src[i+14+j];
      bounds.push(Math.min(a,b,c),Math.max(a,b,c));
    }
    let polys;
    for(const cut of cuts) {
      if(!overlaps(bounds,cut))continue;
      polys??=[[0,7,14].map(k=>{
        const v=Array.from(src.subarray(i+k,i+k+7));v[0]*=-1;return v;
      })];
      polys=polys.flatMap(p=>subtract(p,cut));
    }
    if(!polys){for(let k=0;k<21;k++)rows.push(src[i+k]);continue;}
    for(const p of polys)for(let j=2;j<p.length;j++) {
      const a=p[0],b=p[j-1],c=p[j];
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
      if(Math.hypot(dy*w-dz*v,dz*u-dx*w,dx*v-dy*u)<1e-8)continue;
      for(const pt of [a,b,c])rows.push(-pt[0],pt[1],pt[2],pt[3],pt[4],pt[5],pt[6]);
    }
  }
  if(deck){
    // Extend the native plate with its original world-scale UVs. The new
    // upper faces share the very same wet film, shadows and reflection pass.
    const plate=(a,b,c,d,y)=>{
      for(const [x,z] of [[a,c],[b,c],[b,d],[a,c],[b,d],[a,d]])
        rows.push(-x,y,z,(6.45-x)/8.453,1.671+z/8.453,.227,.852);
    };
    extraPlates((x0,x1,z0,z1)=>plate(x0,x1,z0,z1,deckY),(s,taper,tip)=>{
      const a=s<0?tip:shipEdge,b=s<0?shipEdge:tip;
      const z0=s<0?-outerEnd:taper,z1=s<0?-taper:outerEnd;
      for(const [x,z] of [[-a,z0],[a,z0],[b,z1],[-a,z0],[b,z1],[-b,z1]])
        rows.push(-x,deckY,z,(6.45-x)/8.453,1.671+z/8.453,.227,.852);
    });
    for(const [x0,x1,,,z0,z1] of bays) {
      if(x0<0)plate(-14.68,x1,z0,z1,deckY);
      else plate(x0,15.1,z0,z1,deckY);
    }
  }
  return new Float32Array(rows);
}

// The ocean is an indexed XY grid rotated -90 degrees about X. Shell and
// inner bottom hide the opening completely even at peak wave displacement.
export function clearHoldWater(g) {
  const p=g.attributes.position,index=g.index,keep=[];
  for(let i=0;i<index.count;i+=3) {
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=-(p.getY(a)+p.getY(b)+p.getY(c))/3;
    if((x>18&&x<22&&z>12&&z<26)||(x>22&&x<23&&z>12&&z<26)||
       (x>-14&&x< -7&&z>12&&z<20)||(x>-14&&x< -2&&z> -2&&z<16)||(x>-24&&x< -10&&z>0&&z<24))continue;
    keep.push(a,b,c);
  }
  return g.setIndex(keep);
}
