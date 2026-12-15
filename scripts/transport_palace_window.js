import * as THREE from 'three';

// Local to the palace. Both sides of each internal window share one pane,
// one reveal and the same closed bulkhead for movement. The only entrances
// remain the two full-height doors either side of the lower observation bays.
export const theatreWall={z:12,depth:.17,lowerHalf:7.55,gardenHalf:11.86,gardenBays:8};
const brass=0xd9a866,walnut=0x683823,ink=0x183d48,ivory=0xe3d2ad;
const {z,depth,lowerHalf,gardenHalf,gardenBays}=theatreWall;
const mid=z+depth/2;

// Bridge two profiles with a single strip. Three uses both sides of the
// architectural material, including when looking up into the arch.
function bridge(k,a,b,colour,finish){
  const p=[],index=[];
  for(let j=0;j<a.length;j++){
    const i=2*j;
    p.push(...a[j],...b[j]);
    if(i)index.push(i-2,i-1,i,i,i-1,i+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setIndex(index);g.computeVertexNormals();k.add(g,colour,finish);
}

// Spandrels and soffits follow the same ellipse on the lobby and stage
// faces. The upper row continues the conservatory's existing stone arches.
function row(k,divisions,base,sill,spring,rise,top,upper){
  const edge=divisions.at(-1),jamb=upper?.119:.093;
  const box=(x,y,width,height,d,c,f)=>k.box(x,y,mid,width,height,d,c,false,f);
  box(0,(base+sill)/2,edge*2,sill-base,depth,walnut,'wood');
  box(0,sill-.085,edge*2,.128,.262,ink,'stone');
  box(0,sill-.018,edge*2,.041,.362,upper?ivory:walnut,upper?'stone':'wood');
  box(0,sill-.051,edge*2,.015,.339,brass,'gold');
  if(!upper){
    box(0,.116,edge*2,.221,.218,ink,'stone');
    box(0,.23,edge*2,.014,.238,brass,'gold');
  }
  for(const x of divisions){
    box(x,(sill+top)/2,2*jamb,top-sill,.198,ink,'stone');
    box(x,(sill+spring)/2,jamb*1.67,spring-sill,.254,walnut,'wood');
    for(const s of [-1,1])box(x+s*jamb*.63,(sill+spring)/2,.019,spring-sill,.266,brass,'gold');
    for(const h of [sill+.042,spring-.057])box(x,h,.251,.073,.296,brass,'gold');
  }
  for(let i=1;i<divisions.length;i++){
    const a=divisions[i-1],b=divisions[i],x=(a+b)/2,r=(b-a)/2-jamb;
    const segments=r>2?16:12;
    const profile=(d,offset,lintel=false)=>Array.from({length:segments+1},(_,j)=>{
      const t=j*Math.PI/segments;
      return [x+Math.cos(t)*(r+offset),lintel?top:spring+(rise+offset)*Math.sin(t),d];
    });
    const front=profile(z,0),rear=profile(z+depth,0);
    bridge(k,front,rear,walnut,'wood');
    for(const side of [-1,1]){
      const d=mid+side*depth/2;
      bridge(k,side<0?front:rear,profile(d,0,true),ink,'stone');
      bridge(k,profile(d,0),profile(d+side*.044,.017),brass,'gold');
      bridge(k,profile(d+side*.044,.017),profile(d+side*.044,.044),brass,'gold');
      bridge(k,profile(d+side*.044,.044),profile(d,.068),walnut,'wood');
      if(!upper){
        k.box(x,.449,d+side*.012,2*r-.126,.339,.036,ink,false,'stone');
        for(const h of [.293,.603])k.box(x,h,d+side*.035,2*r-.183,.012,.014,brass,false,'gold');
      }
    }
    // Trace the arch, rather than using a rectangular pane that would
    // overlap the opaque ornament. It renders once from either side.
    const glass=profile(mid,0);
    bridge(k,glass,glass.map(([u])=>[u,sill,mid]),0xa3bec0,'glass');
  }
}

export function buildTheatreWindows(k){
  row(k,[-lowerHalf,-5.05,-2.47,2.47,5.05,lowerHalf],0,.8,3.025,.732,4.5,false);
  row(k,Array.from({length:gardenBays+1},(_,i)=>gardenHalf*(2*i/gardenBays-1)),
    7.95,8.345,9.72,.626,10.6,true);
  for(const s of [-1,1])k.box(s*(12+gardenHalf)/2,9.275,mid,12-gardenHalf,2.65,depth,ink,false,'stone');
}
