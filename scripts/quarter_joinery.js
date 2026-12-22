import * as T from 'three';

// A crate face is fitted to its own surveyed opening, even on a stepped stack.
// Project V along each cut of timber. Keep the frame and hardware inside the
// old 69 mm trim envelope, with no extra movement or bullet proxies.
export function cargoJoinery(kit,at,yaw,x,y,w,h,seed,corners){
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const tint=[0xe0c7a8,0xc5b193,0xcebba4,0xf2d6ad][Math.floor(rnd()*4)];
  const rail=Math.min(.138,w*.128,h*.128),gap=.004;
  const halfW=w/2-rail,halfH=h/2-rail;
  const plank=(u,v,angle,length,width,back,depth,tone,brace=false)=>{
    const c=Math.cos(angle),s=Math.sin(angle),L=length/2,W=width/2;
    const off=rnd(),q=rnd(),bevel=Math.min(.007,depth*.29);
    const points=[],uv=[],ao=[];
    // Cut both ends of the diagonal against the two adjoining rails.
    const limit=(f,b)=>brace?Math.min((halfW-.001+f*s*b)/c,
        (halfH-.001-f*Math.sign(s)*c*b)/Math.abs(s)):L;
    const edge=[[-W,0,.29],[-W,depth-bevel,.51],[-W+bevel,depth,1.16],
      [W-bevel,depth,1.1],[W,depth-bevel,.54],[W,0,.29]];
    if(brace)edge.splice(3,0,[0,depth,1]);
    const push=(f,i,k,end=false)=>{
      const [b,z,soft]=edge[i],l=f*limit(f,b)*k;
      points.push(...at(u+c*l-s*b,v+s*l+c*b,back+z));
      uv.push(off+(b+z*.16)/.79,q+(end?z:l)/1.73);
      ao.push(soft*(end?.54:back>0&&k===1?.55:1));
    };
    for(let i=0;i<edge.length-1;i++){
      const inner=back>0&&edge[i][1]===depth&&edge[i+1][1]===depth;
      const steps=inner?[-1,-.89,.89,1]:[-1,1];
      for(let j=1;j<steps.length;j++){
        const a=steps[j-1],b=steps[j];
        push(Math.sign(a),i,Math.abs(a));push(Math.sign(b),i,Math.abs(b));push(Math.sign(b),i+1,Math.abs(b));
        push(Math.sign(a),i,Math.abs(a));push(Math.sign(b),i+1,Math.abs(b));push(Math.sign(a),i+1,Math.abs(a));
      }
    }
    if(!back&&angle!==0)for(const f of [-1,1])for(let i=1;i<edge.length-1;i++){
      push(f,0,1,true);push(f,f===1?i+1:i,1,true);push(f,f===1?i:i+1,1,true);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('joineryAO',new T.Float32BufferAttribute(ao,1));
    g.userData.localUV=true;g.computeVertexNormals();kit.add(g,['timber',tone]);
  };
  const vertical=rnd()>.55,count=Math.max(3,Math.round((vertical?halfW:halfH)*2/.182));
  const size=(vertical?halfW:halfH)*2/count;
  for(let i=0;i<count;i++){
    const u=(i-(count-1)/2)*size;
    plank(x+(vertical?u:0),y+(vertical?0:u),vertical?Math.PI/2:0,
      (vertical?halfH:halfW)*2,size-gap,.001,.016+rnd()*.002,
      new T.Color(tint).multiplyScalar(.74+rnd()*.32).getHex());
  }
  const bolt=(u,v,base,r)=>{
    // Seated washer and chamfered hex head, without concealed cylinder caps.
    const ring=(n,scale,d)=>Array.from({length:n},(_,i)=>{
      const a=2*Math.PI*i/n;
      return at(u+r*scale*Math.cos(a),v+r*scale*Math.sin(a),base+d);
    });
    const disk=ring(6,1,.001),lip=ring(6,.74,.001),head=ring(6,.60,.008);
    kit.face(disk,['strap',0x8b8580]);
    for(let j=0;j<6;j++){
      const k=(j+1)%6;
      kit.face([lip[j],lip[k],head[k],head[j]],'zinc');
    }
    kit.face(head,'zinc');
  };
  for(const f of [-1,1]){
    const center=at(x+f*w*.5,y,0);
    const key=[...center,h].map(v=>Math.round(v*200)).join(',');
    if(!corners.has(key))corners.set(key,[]);
    corners.get(key).push({center,rail,h,dir:f,nx:Math.sin(yaw),nz:Math.cos(yaw)});
    plank(x+f*(halfW+rail*.5),y,Math.PI/2,h-gap,rail-gap,0,.052,0xe1c49c);
    plank(x,y+f*(halfH+rail*.5),0,halfW*2,rail-gap,0,.052,0xeed1a7);
    for(const b of [-1,1]){
      // Clipped corner plates bear on both rails, never floating across the infill.
      const local=(u,v,d)=>at(x+f*(w*.5-u*rail),y+b*(h*.5-v*rail),d);
      const outline=[[.035,.035],[1.96,.035],[2.12,.20],[2.12,.72],[1.95,.88],
        [.88,.88],[.88,1.56],[.73,1.71],[.2,1.71],[.035,1.55]];
      const pt=(i,d)=>{
        const [u,v]=outline[i],k=d>.056?.046:0;
        return local(u+Math.sign(.49-u)*k,v+Math.sign(.49-v)*k,d);
      };
      const face=(poly,m='strap')=>kit.face(f*b>0?poly:poly.reverse(),m);
      const anchor=local(.46,.46,.058);
      for(let i=0;i<outline.length;i++){
        const j=(i+1)%outline.length;
        face([anchor,pt(i,.058),pt(j,.058)]);
        face([pt(i,.052),pt(j,.052),pt(j,.058),pt(i,.058)],['zinc',0xb1ada4]);
      }
      for(const [u,v] of [[1.65,.45],[.45,1.27]]){
        bolt(x+f*(w*.5-u*rail),y+b*(h*.5-v*rail),.058,rail*.143);
      }
    }
  }
  const hand=rnd()<.5?-1:1,angle=hand*Math.atan2(halfH,halfW);
  plank(x,y,angle,2*Math.hypot(halfW,halfH),Math.min(.146,halfW*.48,halfH*.48),.019,.036,0xf3d5ac,true);
  for(const f of [-1,1]){
    const k=f*(1-Math.min(.29,.112/Math.min(halfW,halfH)));
    bolt(x+k*halfW,y+hand*k*halfH,.055,.023);
  }
  if(w>1.25&&h>1.25){
    const u=x-hand*w*.165,v=y+h*.237;
    kit.sign(...at(u,v,.020),.43,.126,'UT  /  '+(100+Math.floor(rnd()*899)),yaw,'#252725');
    kit.sign(...at(u,v-.138,.020),.4,.10,'↑ ↑    '+Math.round(w*h*32)+' KG',yaw,'#f1deb6');
  }
}

// Survey faces can be rotated, stepped, flush against a wall or adjacent
// to a different stack. Close only a matched convex corner, once per pair.
export function closeCrateEdges(kit,corners){
  for(const edges of corners.values()){
    const a=edges.find(e=>e.dir===1),b=edges.find(e=>e.dir===-1);
    if(edges.length!==2||!a||!b||a.nz*b.nx-a.nx*b.nz<.9999)continue;
    const [x,y,z]=a.center,lo=y-a.h/2+.002,hi=y+a.h/2-.002;
    const at=(u,v,h)=>[x+u*b.nx+v*a.nx,h,z+u*b.nz+v*a.nz];
    function shell(depth,r,begin,end,bottom,top,mat){
      const path=[[begin,depth],[depth-r,depth],[depth,depth-r],[depth,end]];
      const base=path.map(p=>at(...p,bottom)),cap=path.map(p=>at(...p,top));
      for(let i=0;i<3;i++)kit.face([base[i],base[i+1],cap[i+1],cap[i]],mat);
      kit.face([at(begin,end,top),...cap],mat);
      kit.face([at(begin,end,bottom),...base.reverse()],mat);
    }
    shell(.050,.011,-.001,-.001,lo,hi,['timber',0xdac19c]);
    const edge=Math.min(a.rail,b.rail)*.84;
    shell(.058,.012,-a.rail*.035,-b.rail*.035,lo+.003,lo+edge,'strap');
    shell(.058,.012,-a.rail*.035,-b.rail*.035,hi-edge,hi-.003,'strap');
  }
}
