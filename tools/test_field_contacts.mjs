// Run with node tools/test_field_contacts.mjs. Only offline tests trace rays.
// Independent offline test, no game-side collision queries. Distances in mm.
// Each axis casts through the entire *rendered triangle set* of a named part.
// Axis depth is distance to exit a solid interval, ignoring internal boundaries
// of overlapping solids. The smallest of 6 axial exits is an estimate (upper
// bound for a closed mesh), not a shortest Euclidean distance. No projection
// samples are quantized: the grid only selects possible triangles.
import {register} from 'node:module';
import assert from 'node:assert/strict';
const source=new URL('../',import.meta.url);
register(new URL('tools/three_test_loader.mjs',source),import.meta.url);
const T=await import('three');
const {FieldHands}=await import(new URL('scripts/field_hands.js',source));
const {createOriginalView}=await import(new URL('scripts/original_armory.js',source));
const hz=process.argv.includes('--fine')?300:120;
const ids=['ak','cfv_m4a1','barrett','cfv_deagle'];

const names=['index','middle','ring','little','thumb','palm'];
const round=x=>Math.round(1000*x)/1000;
const clock=performance.now();
const bins=x=>Math.floor(x*250);
const key=(x,y)=>x*65536+y;
function projection(g,axis){
  const u=(axis+1)%3,v=(axis+2)%3;
  const grid=new Map(),p=g.attributes.position,ix=g.index?.array;
  const point=i=>[p.getX(i),p.getY(i),p.getZ(i)];
  const end=Math.min(g.drawRange.start+g.drawRange.count,ix?ix.length:p.count);
  for(let i=g.drawRange.start;i<end;i+=3){
    const a=point(ix?ix[i]:i),b=point(ix?ix[i+1]:i+1),c=point(ix?ix[i+2]:i+2);
    const dx=b[u]-a[u],dy=b[v]-a[v],ex=c[u]-a[u],ey=c[v]-a[v],det=dx*ey-dy*ex;
    if(Math.abs(det)<1e-15)continue;
    const tri={x:a[u],y:a[v],z:a[axis],ux:ey/det,uy:-ex/det,vx:-dy/det,vy:dx/det,
      dz:b[axis]-a[axis],ez:c[axis]-a[axis],sign:Math.sign(det)};
    const xmin=bins(Math.min(a[u],b[u],c[u])),xmax=bins(Math.max(a[u],b[u],c[u]));
    const ymin=bins(Math.min(a[v],b[v],c[v])),ymax=bins(Math.max(a[v],b[v],c[v]));
    for(let x=xmin;x<=xmax;x++)for(let y=ymin;y<=ymax;y++){
      const k=key(x,y);let list=grid.get(k);
      if(!list)grid.set(k,list=[]);
      list.push(tri);
    }
  }
  // Sorted intersections, reused across queries. Use sub-nanometre lateral
  // offset to avoid coincident edge hits on tessellation seams.
  const z=[],s=[];
  return function ray(x,y,h){
    x+=2.87e-11;y-=5.67e-11;
    const tris=grid.get(key(bins(x),bins(y)));
    if(!tris)return 0;
    let n=0;
    for(let i=0;i<tris.length;i++){
      const t=tris[i],dx=x-t.x,dy=y-t.y;
      const a=dx*t.ux+dy*t.uy;
      if(a<0||a>1)continue;
      const b=dx*t.vx+dy*t.vy;
      if(b<0||a+b>1)continue;
      const d=t.z+a*t.dz+b*t.ez-h;
      let j=n++;
      while(j>0&&z[j-1]>d){z[j]=z[j-1];s[j]=s[j-1];j--;}
      z[j]=d;s[j]=t.sign;
    }
    let count=0,lo=0;
    for(let i=0;i<n;i++){
      const d=z[i];
      if(count===0){
        if(d>=0)return 0;
        lo=d;
      }
      count+=s[i];
      while(i+1<n&&z[i+1]-d<1e-9)count+=s[++i];
      if(count===0&&d>=0)return d<-lo?d:lo;
    }
    return 0;
  };
}
const cache=new WeakMap();
function inspect(part,glove,hand,stats){
  if(!part.visible)return;
  const g=part.geometry;
  let index=cache.get(g);
  if(!index||index.start!==g.drawRange.start||index.count!==g.drawRange.count){
    g.computeBoundingBox();
    index={...g.drawRange,rays:[0,1,2].map(x=>projection(g,x))};
    cache.set(g,index);
  }
  const [xRay,yRay,zRay]=index.rays;
  const m=part.matrixWorld.clone().invert().multiply(glove.matrixWorld);
  assert.ok(Math.abs(part.matrixWorld.determinant()-1)<1e-6);
  const {position:p,handDigit:digits}=glove.geometry.attributes;
  const pt=new T.Vector3(),box=g.boundingBox;
  for(let i=0;i<p.count;i++){
    pt.fromBufferAttribute(p,i).applyMatrix4(m);
    if(!Number.isFinite(pt.x+pt.y+pt.z))throw new Error('Nonfinite glove position');
    if(!box.containsPoint(pt))continue;
    const {x,y,z}=pt;
    const dx=xRay(y,z,x);if(!dx)continue;
    const dy=yRay(z,x,y);if(!dy)continue;
    const dz=zRay(x,y,z);if(!dz)continue;
    const mm=Math.min(Math.abs(dx),Math.abs(dy),Math.abs(dz))*1000;
    if(mm<=1e-5)continue;
    const digit=names[digits.getX(i)];
    const group=hand+'.'+digit+'.'+part.name;
    let s=stats.get(group);
    if(!s)stats.set(group,s={mm:0,n:0,over1:0});
    s.n++;if(mm>1)s.over1++;
    if(mm>s.mm)Object.assign(s,{mm,hand,digit,part:part.name,vertex:i,
       localMM:[x,y,z].map(n=>round(n*1000)),exitMM:[dx,dy,dz].map(n=>round(n*1000))});
  }
}


// A hand parked in free space also has "no clipping". Verify an actual
// fingertip contact patch on each named part and verify it stays put.
// X, Y and Z probes sample inside the mesh 1.5 mm from each vertex.
function footprint(part,glove){
  const points=[],digits=new Set(),p=glove.geometry.attributes.position;
  const local=part.matrixWorld.clone().invert().multiply(glove.matrixWorld);
  const {rays}=cache.get(part.geometry),v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(local);
    points.push(v.x,v.y,v.z);
    const f=glove.geometry.attributes.handDigit.getX(i);
    if(f===5||digits.has(f))continue;
    for(let a=0;a<3;a++){
      const x=v.getComponent((a+1)%3),y=v.getComponent((a+2)%3),z=v.getComponent(a);
      if(rays[a](x,y,z-.0015)||rays[a](x,y,z+.0015)){digits.add(f);break}
    }
  }
  return {points,digits:[...digits].map(k=>names[k])};
}
const {FIELD_TIMING}=await import('../scripts/field_timing.js');
const hands=new FieldHands(new T.Scene());
const profiles=new WeakMap();
function checkSections(glove){
  const g=glove.geometry,p=g.attributes.position;
  const rings=g.userData.handContactRings.slice(-5*27);
  const first=!profiles.has(g);
  if(first){
    profiles.set(g,new Float64Array(rings.length));
    const ix=g.index.array;
    for(let f=0;f<5;f++){
      const start=rings[27*f+26].start;
      let cap=0;
      for(let i=0;i<ix.length;i+=3){
        if(ix[i]===start&&ix[i+1]>start&&ix[i+2]===ix[i+1]+1&&ix[i+2]<start+16)cap++;
      }
      assert.equal(cap,14,'open fingertip');
    }
  }
  const reference=profiles.get(g);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<rings.length;i++){
    const {start:s,count}=rings[i];
    assert.equal(count,17);
    a.fromBufferAttribute(p,s).sub(c.fromBufferAttribute(p,s+8));
    b.fromBufferAttribute(p,s+4).sub(c.fromBufferAttribute(p,s+12));
    const area=a.cross(b).length();
    if(first)reference[i]=area;
    assert(area>0 && Math.abs(area/reference[i]-1)<.002,'collapsed glove section '+i);
    assert(b.fromBufferAttribute(p,s).distanceTo(c.fromBufferAttribute(p,s+16))<1e-6,'split seam');
  }
}
for(const id of ids){
  const view=createOriginalView(id),cue=FIELD_TIMING[id];
  const gloves=[['L',hands.armL.grp.children[0]],['R',hands.armR.grp.children[0]]];
  const parts=['receiver','action','magazine'].map(key=>view.body.getObjectByName(key));
  let peak=0,count=0;
  function pose(clip,t,options){
    view.sample(clip,t,options);hands.sample(view);count++;
    const stats=new Map();
    for(const [side,g] of gloves){
      for(const part of parts)inspect(part,g,side,stats);
      checkSections(g);
      const normal=g.geometry.attributes.normal.array;
      for(let k=0;k<normal.length;k+=3){
        const len=normal[k]**2+normal[k+1]**2+normal[k+2]**2;
        if(Math.abs(len-1)>.0001||!Number.isFinite(len))throw Error(id+' '+clip+' invalid normal');
      }
    }
    for(const r of stats.values()){
      peak=Math.max(peak,r.mm);
      assert(r.mm<.5,id+' '+clip+' '+t+'s '+JSON.stringify(r));
    }
  }
  const reload=view.duration('reload'),select=view.duration('select');
  for(const [clip,offset] of [['select',0],['select',.103],['select',.105],['select',.127],['select',.157],['reload',0],['fire',0]]){
    const seconds=view.duration(clip),span=seconds-offset,n=Math.ceil(span*hz);
    for(let i=0;i<=n;i++)pose(clip,seconds*i/n,{span});
  }
  // The empty magazine has its own draw range. Include a stowed
  // interruption during extraction, handle pull and grip recovery.
  const contacts={};
  for(const [name,clip,side,part,times,required] of [
    ['grip','idle',1,0,[0],2],
    ...(id==='cfv_m4a1'?[['foregrip','idle',0,0,[0],3]]:[]),
    ['mag','reload',0,2,[cue.out*reload,reload*(cue.out+cue.seat)/2,cue.seat*reload],2],
    ['handle','reload',id.startsWith('cfv')?0:1,1,[0,cue.back/2,cue.back].map(t=>cue.rack*reload+t),1],
    ['draw','select',id.startsWith('cfv')?0:1,1,[0,id==='cfv_deagle'?.066:cue.back].map(t=>cue.select*select+t),1],
  ]){
    const pts=times.map(t=>{
      pose(clip,t,{empty:true});
      const pair=footprint(parts[part],gloves[side][1]);
      assert(pair.digits.length>=required,id+' '+name+' loose grip '+pair.digits);
      return pair;
    });
    contacts[name]=pts[0].digits;
    for(const b of pts.slice(1)){
      const a=pts[0].points;
      for(let i=0;i<a.length;i++)assert(Math.abs(a[i]-b.points[i])<.00001,id+' '+name+' slipping');
    }
  }
  for(const p of [.075,.27,.396,.56,cue.rack,.83]){
    pose('reload',p*reload,{empty:true});
    const old=gloves.map(([,g])=>footprint(parts[0],g).points);
    view.beginLower();
    for(const phase of [0,.25,.5,.75,1]){
      pose('lower',phase);
      for(const [i,[,g]] of gloves.entries()){
        const v=footprint(parts[0],g).points;
        assert(v.every((x,j)=>Math.abs(x-old[i][j])<.00001),id+' interrupted grip changed');
      }
    }
  }
  console.log(id,JSON.stringify({count,peakMM:round(peak),contacts}));
}
console.log('PASS',round((performance.now()-clock)/1000),'s');
