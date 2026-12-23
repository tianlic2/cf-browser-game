// Working in the wall's tangent plane keeps the original clear opening.
// Use the survey's spring points, including the slightly flattened crowns.
const limestone=[0xe1d8c7,0xffedd7,0xf0e7d7,0xe7e1d7,0xf7ddbc];
export function archStones(kit,at,loops,inside,lo){
  let stones=0;
  for(const ring of loops){
    // Rotate into runs of non-axial segments. Reject gables, ramps, the
    // undersides of tunnels and any run lacking a wall above the crown.
    const axial=([x,y],[u,v])=>Math.abs(x-u)<.004||Math.abs(y-v)<.004;
    const start=ring.findIndex((p,i)=>axial(p,ring[(i+1)%ring.length]));
    if(start<0)continue;
    let arc=[];
    for(let i=1;i<=ring.length;i++){
      const p=ring[(i+start)%ring.length],q=ring[(i+1+start)%ring.length];
      if(!axial(p,q)){arc.push(p);continue;}
      if(arc.length<6){arc=[];continue;}
      const points=arc.concat([p]);arc=[];
      if(points[0][0]>p[0])points.reverse();
      const [a,y]=points[0],[b,y1]=points.at(-1),mid=(a+b)*.5,r=(b-a)*.5;
      const rise=Math.max(...points.map(v=>v[1]))-y;
      if(r<.9||r>3.1||Math.abs(y-y1)>.025||rise<.46||rise>r*1.3||
         points.some(([x,h],j)=>h<y-.01||(j&&x<=points[j-1][0]))||
         inside(mid,y+.1)||!inside(mid,y+rise+.22))continue;
      const depth=Math.min(.31,r*.195),crown=Math.floor(points.length/2);
      // Merge the two short apex facets into a single locking stone.
      const extend=([x,h],d)=>{
        const dx=(x-mid)/r,dy=(h-y)/rise;
        return [x+dx*d,h+dy*d];
      };
      const between=([x,h],[u,v],f)=>[x+(u-x)*f,h+(v-h)*f];
      const test=points.map(v=>extend(v,depth+.04));
      if(test.some(([x,h])=>!inside(x,h+.008)))continue;
      for(let j=0;j<points.length-1;j++){
        const key=j===crown-1,stop=key?j+2:j+1;
        if(stop>=points.length)break;
        const outer=depth+(key?.061:0),z=key?.111:.067+.005*((3*j)%4);
        const tint=['cutstone',key?0xfff7e4:limestone[(stones*7)%5]];
        for(let k=j;k<stop;k++){
          const u=points[k],v=points[k+1];
          const l=between(u,v,k===j?.016:0),r=between(v,u,k+1===stop?.016:0);
          const poly=[extend(l,.006),extend(r,.006),extend(r,outer),extend(l,outer)];
          const face=poly.map((w,i)=>at(...between(w,poly[(i+2)%4],.034),z));
          if(key){
            // Shared radial seam of the two keystone halves is internal.
            const s=k===j?1:0;
            face[s]=at(...extend(points[crown],.015),z);
            face[3-s]=at(...extend(points[crown],outer-.012),z);
          }
          const edge=poly.map(w=>at(...w,z-.013));
          kit.face(face,tint);
          for(let i=0;i<4;i++){
            if(key&&i===(k===j?1:3))continue;
            const m=(i+1)%4;
            kit.face([edge[i],edge[m],face[m],face[i]],tint);
            kit.face([at(...poly[i],0),at(...poly[m],0),edge[m],edge[i]],tint);
          }
        }
        stones++;j=stop-1;
      }
      if(y-lo<1.05)continue;
      // Some springers sit on a separate horizontal timber course. Find
      // the actual break in the surveyed polygon before starting the jamb.
      const block=(u0,u1,v0,v1,z,stone)=>{
        const q=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
        const edge=q.map(([u,v])=>at(u,v,z-.012));
        const face=q.map(([u,v])=>at(u+.012*Math.sign(u0+u1-2*u),v+.012*Math.sign(v0+v1-2*v),z));
        kit.face(face,stone);
        for(let i=0;i<4;i++){
          const k=(i+1)%4;
          kit.face([at(...q[i],0),at(...q[k],0),edge[k],edge[i]],stone);
          kit.face([edge[i],edge[k],face[k],face[i]],stone);
        }
      };
      for(const f of [-1,1]){
        const x=mid+f*r,edge=x+f*.006;
        const returning=ring.find(([u,h])=>Math.abs(u-x)<.003&&y-h>.04&&y-h<.38);
        const base=returning?returning[1]:y;
        const piece=(w,y0,y1,z,stone)=>{
          const u=edge+f*w;
          block(Math.min(u,edge),Math.max(u,edge),y0,y1,z,stone);
        };
        if(returning&&inside(edge,base-.026)&&inside(edge+f*depth,base-.026)){
          piece(depth+.081,base+.003,y-.062,.094,['cutstone',0xefe6d8]);
          piece(depth+.113,y-.062,y-.002,.118,['cutstone',0xffedd9]);
        }
        const n=Math.ceil((base-lo)/.465),h=(base-lo)/n;
        for(let j=0;j<n;j++){
          const y0=base-(j+1)*h+.005,y2=base-j*h-.005;
          const w=depth+(j===0||j===n-1?.039:0);
          if(![edge,edge+f*w].every(u=>inside(u,y0)&&inside(u,y2)))break;
          piece(w,y0,y2,j===0?.088:.065+(j%2)*.006,['cutstone',limestone[(j+(f+1)*2)%5]]);
        }
      }
    }
  }
  return stones;
}

// Derive solid rectangles from a single triangulated facade, never from
// collision hulls. Cancel shared edges. Between successive vertex heights
// each boundary is linear, so intersecting the spans at both ends leaves
// a solid strip even beside arches, stairs and through-windows.
export function facadePanels({axis,N,vertices,triangles},out){
  if(axis===1||N[1]!==0||N[2-axis]!==0||!triangles.length)return;
  const u=2-axis,edges=new Map(),levels=new Set(),pieces=[];
  for(const face of triangles){
    for(let i=0;i<3;i++){
      const a=face[i],b=face[(i+1)%3],v=vertices[a],w=vertices[b];
      levels.add(v[1]);
      if(v[1]===w[1])continue;
      const key=Math.min(a,b)*vertices.length+Math.max(a,b);
      if(!edges.delete(key))edges.set(key,v[1]<w[1]?[v,w]:[w,v]);
    }
  }
  const heights=Array.from(levels).sort((a,b)=>a-b);
  for(let i=1;i<heights.length;i++){
    const bottom=heights[i-1],top=heights[i],cuts=[];
    for(const [a,b] of edges.values()){
      if(a[1]>bottom||b[1]<top)continue;
      const k=(b[u]-a[u])/(b[1]-a[1]);
      const x=a[u]+(bottom-a[1])*k,y=a[u]+(top-a[1])*k;
      cuts.push({l:Math.min(x,y),r:Math.max(x,y)});
    }
    if(cuts.length%2)continue;
    cuts.sort((a,b)=>a.l-b.l);
    if(cuts.some((c,j)=>j&&c.l<cuts[j-1].r))continue;
    for(let j=1;j<cuts.length;j+=2){
      const l=cuts[j-1].r,r=cuts[j].l;
      if(r-l<1.35)continue;
      const prev=pieces.find(p=>p.top===bottom&&
        Math.min(p.r,r)-Math.max(p.l,l)>.7*Math.max(p.r-p.l,r-l));
      if(prev){
        prev.top=top;prev.l=Math.max(l,prev.l);prev.r=Math.min(r,prev.r);
      }else pieces.push({plane:axis?'z':'x',span:axis?'x':'z',d:vertices[0][axis],l,r,bottom,top});
    }
  }
  // Narrow ledges are unlikely to cover a whole detail cell.
  for(const p of pieces)if(p.top-p.bottom>1.3&&(p.r-p.l)*(p.top-p.bottom)>6)out.push(p);
}
