// The player collision grid covers the same roofs and openings as gameplay.
// It is created once in activateMap. No mesh raycasts or new spatial index.
import {brushCandidates,brushBottom} from './brush_collision.js?v=ruins-1';

// A segment must cross at least a little solid material. Ignore tangencies at
// the emitter, the listener and the supporting floor under an opponent.
function crosses(box,x,y,z,dx,dy,dz,margin){
  let lo=margin,hi=1-margin;
  let rx=box.x-x,rz=box.z-z,hx=box.hx,hz=box.hz;
  if(box.yaw && !box.planes){
    const c=Math.cos(box.yaw),s=Math.sin(box.yaw);
    const sx=rx*c-rz*s,vx=dx*c-dz*s;
    rz=rx*s+rz*c;rx=sx;
    dz=dx*s+dz*c;dx=vx;
    hx=box.localHx??hx;hz=box.localHz??hz;
  }
  if(Math.abs(dx)<1e-7){
    if(Math.abs(rx)>hx)return false;
  }else{
    const a=rx/dx,b=hx/Math.abs(dx);
    lo=Math.max(lo,a-b);hi=Math.min(hi,a+b);
  }
  if(Math.abs(dz)<1e-7){
    if(Math.abs(rz)>hz)return false;
  }else{
    const a=rz/dz,b=hz/Math.abs(dz);
    lo=Math.max(lo,a-b);hi=Math.min(hi,a+b);
  }
  if(lo>=hi)return false;
  const bottom=box.y0??0;
  if(Math.abs(dy)<1e-7){
    if(y<=bottom||y>=box.h)return false;
  }else{
    const a=(bottom-y)/dy,b=(box.h-y)/dy;
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  }
  if(lo>=hi)return false;
  // Slopes in the old quarter have empty corners inside their bounding box.
  if(box.planes)for(const [a,b,c,d] of box.planes){
    const k=a*dx+b*dy+c*dz,room=d-a*x-b*y-c*z;
    if(Math.abs(k)<1e-7){if(room<0)return false}
    else if(k>0)hi=Math.min(hi,room/k);
    else lo=Math.max(lo,room/k);
    if(hi<=lo)return false;
  }
  return hi-lo>margin*.23 ? lo : false;
}

const probes=[[0,0],[1.45,0],[-1.45,0],[0,1.45],[0,-1.45]];
export function fieldAcoustics(map,solids){
  const ruins=map.source==='ruins';
  return {
    room({x,y,z}){
      // The buried halls span several storeys. Some ceilings consist only
      // of a painted coffer, so fade in the deep return down the passage.
      const depth=ruins?Math.min(1,Math.max(0,(-y-1.3)/4.4)):0;
      if(depth===1)return 1;
      let roofs=0;
      for(const [u,v] of probes){
        for(const box of brushCandidates(solids,x+u,z+v,0)){
          if(box.active===false||box.h<=y+.08)continue;
          const h=brushBottom(box,x+u,z+v)-y;
          if(h>.08&&h<12){roofs++;break}
        }
      }
      return depth+(1-depth)*.76*roofs/probes.length;
    },
    // Scan for two distinct early returns. Reuse the indexed wall tests
    // and only run the scan on a local shot, never in the animation loop.
    reflections({x,y,z}){
      const hits=[],range=17;
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,dx=range*Math.cos(a),dz=range*Math.sin(a);
        let nearest=range,wall=null;
        for(let n=.5;n<nearest+.5 && n<range;n++){
          for(const b of brushCandidates(solids,x+dx*n/range,z+dz*n/range,0)){
            if(b.active===false||b.h<=y||(b.y0??0)>=y||Math.max(b.hx,b.hz)<.9)continue;
            const u=crosses(b,x,y,z,dx,0,dz,.02/range);
            if(u && u*range<nearest){nearest=u*range;wall=b}
          }
        }
        if(wall && nearest>.28)hits.push({x:dx/range,z:dz/range,wall,metres:nearest,delay:2*nearest/343});
      }
      hits.sort((a,b)=>a.metres-b.metres);
      if(hits.length<2)return hits;
      const first=hits[0];
      const other=hits.find(h=>h.wall!==first.wall && h.x*first.x+h.z*first.z<.25);
      return other?[first,other]:[first];
    },
    blocked(ear,x,y,z,distance,minDistance=1.2){
      if(!ear||distance<minDistance||distance>85)return false;
      const dx=ear.x-x,dy=ear.y-y,dz=ear.z-z;
      const count=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))));
      // Midpoints at <=1 m intervals cover the grid's 0.5 m padding.
      // Clip against the exact segment even for thin doors between probes.
      for(let i=0;i<count;i++){
        const t=(i+.5)/count;
        for(const c of brushCandidates(solids,x+dx*t,z+dz*t,0)){
          if(c.active===false||c.h<=Math.min(y,ear.y)||(c.y0??0)>=Math.max(y,ear.y))continue;
          if(crosses(c,x,y,z,dx,dy,dz,.095/distance))return true;
        }
      }
      return false;
    }
  };
}

// Shared, deterministic stereo response. Early returns from three pairs of
// walls precede diffuse, progressively darker energy. Keep the direct path dry.
export function roomResponse(ctx){
  const sr=ctx.sampleRate,n=Math.round(sr*1.38);
  const impulse=ctx.createBuffer(2,n,sr);
  let state=572393;
  for(let ch=0;ch<2;ch++){
    const pcm=impulse.getChannelData(ch);
    let low=0,sub=0;
    for(let i=Math.floor(sr*.031);i<n;i++){
      state=Math.imul(1664525,state)+1013904223|0;
      const t=i/sr,white=state/2147483648;
      low+=(white-low)*.37;sub+=(low-sub)*.02;
      pcm[i]=(.028*(low-sub)*Math.exp(-5.4*t)+.009*white*Math.exp(-12.8*t))*
        Math.min(1,(t-.031)*36);
    }
    for(const [left,right,power] of [[.012,.016,.51],[.029,.024,-.39],[.044,.051,.31],
      [.078,.071,.19],[.116,.129,-.13],[.183,.157,.08]]){
      const at=Math.round((ch?right:left)*sr);
      for(let j=0;j<9;j++)pcm[at+j]+=power*.46*Math.exp(-.59*j);
    }
    const energy=Math.sqrt(pcm.reduce((s,x)=>s+x*x,0));
    for(let i=0;i<n;i++)pcm[i]/=energy;
  }
  return impulse;
}

// Preserve the attack of each recorded impact. Build its close perspective
// once at decode time so rapid fire still needs only one source and panner.
export function closeImpact(ctx,take,slot,variant=1){
  const metal=slot==='impact_metal',wood=slot==='impact_wood';
  const sr=take.sampleRate,src=take.getChannelData(0);
  const out=ctx.createBuffer(1,Math.ceil(sr*(metal ? .47 : wood ? .377 : .43)),sr);
  const pcm=out.getChannelData(0);
  let seed=1137+variant*341;
  function rand(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  // Let the contact breathe after the first few milliseconds. The grain,
  // timber fibres and plate onset come from the matching recording.
  for(let i=0;i<src.length && i<pcm.length;i++){
    const lift=Math.min(1,i/(sr*.055));
    pcm[i]=src[i]*(1+lift*(wood ? .62 : metal ? 1.65 : 2.5));
  }
  if(metal){
    // Inharmonic modes, with faster decay at the top. Rescale the whole
    // set together between takes so the size of the struck plate changes.
    const scale=.83+.4*rand();
    for(const [hz,level,decay] of [[453,.095,.076],[916,.10,.097],[1483,.079,.135],
        [2536,.087,.078],[3963,.056,.067],[5820,.048,.047],[7190,.032,.032]]){
      const w=2*Math.PI*hz*scale/sr,r=Math.exp(-1/(sr*decay));
      const a=2*r*Math.cos(w),b=r*r;
      let u=level*Math.sin(w),v=0;
      for(let i=Math.round(sr*.003);i<pcm.length;i++){
        pcm[i]+=u;
        const next=a*u-b*v;v=u;u=next;
      }
    }
  }else{
    // Split timber in a short cluster, then let a few broken pieces drop.
    // Masonry throws many smaller chips with widening gaps between contacts.
    const count=wood?9:19;
    const coeff=1-Math.exp(-2*Math.PI*(wood?690:1870)/sr);
    let time=wood ? .039 : .036;
    for(let k=0;k<count;k++){
      const u=k/count;
      time+=wood ? (k===4 ? .053 : .007)+rand()*.013 : (.006+.009*rand())*(1+1.65*u);
      const start=Math.floor(time*sr),pitch=(wood ? .56 : 1.16)+rand()*(wood ? .64 : .79);
      const n=Math.ceil((wood ? .029 : .014)*sr*(.55+rand()*.67));
      const level=(wood ? .62 : .49)*(.65+.6*rand())*(1-u*(wood ? .55 : .73));
      let low=0;
      for(let j=0;j<n && start+j<pcm.length;j++){
        const pos=j*pitch,index=Math.floor(pos);
        if(index+1>=src.length)break;
        const x=src[index]+(src[index+1]-src[index])*(pos-index);
        low+=(x-low)*coeff;
        const fade=1-j/n;
        pcm[start+j]+=level*(x-low)*fade*fade;
      }
    }
  }
  let peak=.01;
  for(let i=0;i<pcm.length;i++)peak=Math.max(peak,Math.abs(pcm[i]));
  const gain=Math.min(1.24,.91/peak);
  for(let i=0;i<pcm.length;i++)pcm[i]*=gain*Math.min(1,(pcm.length-i-1)/(.018*sr));
  return out;
}
