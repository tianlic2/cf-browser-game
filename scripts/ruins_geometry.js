import * as T from 'three';

// Compact the kit's triangle soup once, before building its ray tree.
// Compare all 11 components exactly. A hard edge, UV cut or patina change
// must retain separate vertices even where the positions coincide.
export function indexMasonry(geometry){
  const {position,normal,uv,color}=geometry.attributes;
  const count=position.count;
  if(count<384)return;
  const p=position.array,n=normal.array,t=uv.array,c=color.array;
  const bits=new Uint32Array(p.buffer,p.byteOffset,p.length);
  const mask=2**Math.ceil(Math.log2(count*1.5))-1;
  const slots=new Uint32Array(mask+1),ids=new Uint32Array(count);
  let used=0;
  for(let i=0;i<count;i++){
    const a=i*3,b=i*2;
    const h=Math.imul(bits[a],73856093)^Math.imul(bits[a+1],19349663)^Math.imul(bits[a+2],83492791);
    let k=(h^(h>>>16))&mask;
    while(slots[k]){
      const j=slots[k]-1,u=j*3,v=j*2;
      if(p[u]===p[a]&&p[u+1]===p[a+1]&&p[u+2]===p[a+2]&&
         n[u]===n[a]&&n[u+1]===n[a+1]&&n[u+2]===n[a+2]&&
         t[v]===t[b]&&t[v+1]===t[b+1]&&
         c[u]===c[a]&&c[u+1]===c[a+1]&&c[u+2]===c[a+2])break;
      k=(k+1)&mask;
    }
    if(!slots[k]){
      const u=used*3,v=used*2;
      p[u]=p[a];p[u+1]=p[a+1];p[u+2]=p[a+2];
      n[u]=n[a];n[u+1]=n[a+1];n[u+2]=n[a+2];
      c[u]=c[a];c[u+1]=c[a+1];c[u+2]=c[a+2];
      t[v]=t[b];t[v+1]=t[b+1];
      slots[k]=++used;
    }
    ids[i]=slots[k]-1;
  }
  if(used===count)return;
  for(const [key,attr] of Object.entries(geometry.attributes)){
    geometry.setAttribute(key,new T.BufferAttribute(attr.array.slice(0,used*attr.itemSize),attr.itemSize));
  }
  geometry.setIndex(new T.BufferAttribute(used<65535?new Uint16Array(ids):ids,1));
}
