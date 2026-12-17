// Offline tool, Node 22. Run from the repository root. All source data is
// local. The original seated icon and its three LODs are read-only.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import * as T from '../lingyin-map/node_modules/three/build/three.module.js';
import {MeshoptDecoder as decoder,MeshoptEncoder as encoder,MeshoptSimplifier as reducer} from '../lingyin-map/node_modules/meshoptimizer/index.js';
import {sculpture} from './ruins_nirvana_form.mjs';

const assets=new URL('../assets/lingyin/hall-preview/',import.meta.url);
const extension='EXT_meshopt_compression',V=T.Vector3;
const clamp=x=>Math.max(0,Math.min(1,x)),byte=x=>Math.round(255*clamp(x));
await Promise.all([decoder.ready,encoder.ready,reducer.ready]);

function readHead(){
  const f=read(new URL('ruins-icon.glb',assets)),end=20+f.readUInt32LE(12);
  const doc=JSON.parse(f.toString('utf8',20,end));
  const source=doc.meshes[doc.nodes.find(n=>n.name==='Near').mesh].primitives[0];
  function decode(id){
    const acc=doc.accessors[id],view=doc.bufferViews[acc.bufferView].extensions[extension];
    const start=end+8+view.byteOffset;
    const out=new Uint8Array(view.byteStride*view.count);
    decoder.decodeGltfBuffer(out,view.count,view.byteStride,f.subarray(start,start+view.byteLength),view.mode);
    const ArrayType=({5126:Float32Array,5125:Uint32Array,5121:Uint8Array})[acc.componentType];
    return new T.BufferAttribute(new ArrayType(out.buffer),({SCALAR:1,VEC3:3,VEC4:4})[acc.type],!!acc.normalized);
  }
  const g=new T.BufferGeometry();
  for(const [k,id] of Object.entries(source.attributes))g.setAttribute(k.toLowerCase(),decode(id));
  g.setIndex(decode(source.indices));return g;
}

// The pose is horizontal. Bake visibility for the new chin, palm, sleeve
// and heel contacts, including a separate channel for the open light well.
function bake({g,type,band,value}){
  const {position:p,normal:n}=g.attributes,tri=g.index.array;
  const tmp=()=>new Float32Array(p.count),size=1152;
  const u=tmp(),v=tmp(),z=tmp(),light=tmp(),mass=tmp(),sky=tmp(),weight=tmp();
  const depth=new Float32Array(size*size);
  const ray=new V(),tangent=new V(),bitangent=new V(),q=new V();
  const passes=64;
  for(let k=0;k<passes;k++){
    const a=k*2.39996323,s=(k+.5)/passes*2-1,r=Math.sqrt(1-s*s);
    ray.set(r*Math.cos(a),s,r*Math.sin(a));
    tangent.set(ray.z,0,-ray.x).normalize();bitangent.crossVectors(ray,tangent);
    depth.fill(-12);
    for(let j=0;j<p.count;j++){
      q.fromBufferAttribute(p,j);q.x+=20.54;q.y+=1.69;q.z+=12.18;
      u[j]=size/2+q.dot(tangent)*92;v[j]=size/2+q.dot(bitangent)*92;z[j]=q.dot(ray);
    }
    for(let j=0;j<tri.length;j+=3){
      const i=tri[j],b=tri[j+1],c=tri[j+2];
      const x=u[i],y=v[i],bx=u[b]-x,by=v[b]-y,cx=u[c]-x,cy=v[c]-y,d=bx*cy-cx*by;
      if(Math.abs(d)<1.e-6)continue;
      const left=Math.ceil(Math.min(x,u[b],u[c])),right=Math.floor(Math.max(x,u[b],u[c]));
      const lo=Math.ceil(Math.min(y,v[b],v[c])),hi=Math.floor(Math.max(y,v[b],v[c]));
      for(let h=lo;h<=hi;h++)for(let w=left;w<=right;w++){
        const f=((w-x)*cy-(h-y)*cx)/d,t=((h-y)*bx-(w-x)*by)/d;
        if(f<0||t<0||f+t>1)continue;
        const l=w+h*size;
        depth[l]=Math.max(depth[l],z[i]+(z[b]-z[i])*f+(z[c]-z[i])*t);
      }
    }
    const key=Math.max(0,ray.x*.465+ray.y*.802+ray.z*.375)**6;
    for(let i=0;i<p.count;i++){
      const w=ray.dot(q.fromBufferAttribute(n,i));
      if(w<=0)continue;
      const dz=depth[Math.round(u[i])+size*Math.round(v[i])]-z[i]-.006/(w+.05);
      let lit=1-T.MathUtils.smoothstep(dz,.005,.033);
      if(ray.y<0)lit*=T.MathUtils.smoothstep((p.getY(i)+2.98)/-ray.y,.012,.61);
      light[i]+=w*lit;mass[i]+=w;
      sky[i]+=w*key*lit;weight[i]+=w*key;
    }
  }
  const curve=tmp(),area=tmp(),degree=tmp();
  // Signed roll of the surface normal across each edge. The baked field
  // gives lighter abraded rims and dark pockets in the cut returns.
  for(let t=0;t<tri.length;t+=3)for(let j=0;j<3;j++){
    const a=tri[t+j],b=tri[t+(j+1)%3];
    const dx=p.getX(a)-p.getX(b),dy=p.getY(a)-p.getY(b),dz=p.getZ(a)-p.getZ(b);
    const r=dx*(n.getX(a)-n.getX(b))+dy*(n.getY(a)-n.getY(b))+dz*(n.getZ(a)-n.getZ(b));
    curve[a]+=r;curve[b]+=r;
    const len=dx*dx+dy*dy+dz*dz;
    area[a]+=len;area[b]+=len;degree[a]+=2;
  }
  for(let i=0;i<p.count;i++){
    light[i]/=Math.max(.001,mass[i]);
    sky[i]/=Math.max(.021,weight[i]);
    curve[i]=clamp(.5+.49*Math.tanh(.062*curve[i]/Math.max(.00001,area[i])));
  }
  function soften(data,times){
    for(let step=0;step<times;step++){
      z.fill(0);
      for(let j=0;j<tri.length;j+=3){
        const a=tri[j],b=tri[j+1],c=tri[j+2];
        z[a]+=data[b]+data[c];z[b]+=data[a]+data[c];z[c]+=data[a]+data[b];
      }
      for(let i=0;i<p.count;i++)if(degree[i])data[i]=.42*data[i]+.58*z[i]/degree[i];
    }
  }
  soften(light,2);soften(sky,3);soften(curve,1);
  const tint=new Uint8Array(p.count*4),shade=new Uint8Array(p.count*4);
  for(let i=0;i<p.count;i++){
    tint.set([byte(type[i]===0),byte(type[i]===2),byte(band[i]),byte(value[i])],i*4);
    shade.set([byte(light[i]),byte(sky[i]),byte(curve[i]),255],i*4);
  }
  return {shade,tint};
}

const form=sculpture(readHead());
const geo=form.g,position=geo.attributes.position.array,normal=geo.attributes.normal.array;
const {shade,tint}=bake(form);
console.log('source',position.length/3,geo.index.count/3);
const gltf={asset:{version:'2.0',copyright:'Scan the World / CC BY-NC-SA 4.0. See ruins-nirvana.md'},
  extensionsUsed:[extension],extensionsRequired:[extension],scene:0,scenes:[{nodes:[]}],
  buffers:[{byteLength:0},{byteLength:0,extensions:{[extension]:{fallback:true}}}],
  bufferViews:[],accessors:[],nodes:[],meshes:[]};
const bytes=[];
function attribute(array,type,size,extras={}){
  const stride=array.BYTES_PER_ELEMENT*size,count=array.length/size;
  const mode=size===1?'TRIANGLES':'ATTRIBUTES';
  const packed=encoder.encodeGltfBuffer(new Uint8Array(array.buffer),count,stride,mode,0);
  const [compressed,raw]=gltf.buffers;
  const bv=gltf.bufferViews.push({buffer:1,byteOffset:raw.byteLength,byteLength:array.byteLength,
    extensions:{[extension]:{buffer:0,byteOffset:compressed.byteLength,byteLength:packed.byteLength,byteStride:stride,count,mode}}})-1;
  const padding=Buffer.alloc((-packed.byteLength)&3);
  bytes.push(packed,padding);compressed.byteLength+=packed.byteLength+padding.length;
  raw.byteLength+=(array.byteLength+3)&~3;
  return gltf.accessors.push({bufferView:bv,type:['','SCALAR','','VEC3','VEC4'][size],componentType:type,count,...extras})-1;
}
for(const [name,budget] of [['Near',132000],['Middle',40500],['Far',10900]]){
  const [tri]=reducer.simplifyWithAttributes(geo.index.array,position,3,normal,3,
    [.017,.017,.017],null,budget*3,.035,['Permissive','Prune']);
  const [remap,count]=encoder.reorderMesh(tri,true,true);
  const xyz=new Float32Array(count*3),norm=new Float32Array(count*3),mask=new Uint8Array(count*4),detail=new Uint8Array(count*4);
  for(let i=0;i<remap.length;i++){
    const id=remap[i];if(id>=count)continue;
    mask.set(shade.subarray(i*4,i*4+4),id*4);
    detail.set(tint.subarray(i*4,i*4+4),id*4);
    for(let d=0;d<3;d++){
      xyz[id*3+d]=Math.round(position[i*3+d]*4096)/4096;
      norm[id*3+d]=Math.round(normal[i*3+d]*1024)/1024;
    }
  }
  const bounds=new T.Box3().setFromArray(xyz);
  const attributes={POSITION:attribute(xyz,5126,3,{min:bounds.min.toArray(),max:bounds.max.toArray()}),
    NORMAL:attribute(norm,5126,3),_VISIBILITY:attribute(mask,5121,4,{normalized:true}),
    _CARVING:attribute(detail,5121,4,{normalized:true})};
  const indices=attribute(tri,5125,1);
  gltf.scenes[0].nodes.push(gltf.nodes.length);
  gltf.nodes.push({name,mesh:gltf.meshes.length});
  gltf.meshes.push({primitives:[{attributes,indices}]});
  console.log(name,count,tri.length/3,bounds.min.toArray(),bounds.max.toArray());
}
const json=JSON.stringify(gltf),doc=Buffer.from(json.padEnd((json.length+3)&~3));
const binary=Buffer.concat(bytes);
const header=new Uint32Array([0x46546c67,2,28+doc.length+binary.length,doc.length,0x4e4f534a]);
const chunk=new Uint32Array([binary.length,0x004e4942]);
const data=Buffer.concat([Buffer.from(header.buffer),doc,Buffer.from(chunk.buffer),binary]);
write(new URL('ruins-nirvana.glb',assets),data);
console.log(data.length,'bytes');
