// Offline only, Node 22.18+. See assets/lingyin/hall-preview/ruins-icon.md.
// Retain the seated clay relief below the collar. Reconstruct the weathered
// head using the project's lotus-face cross sections in the relief's frame.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import * as T from '../lingyin-map/node_modules/three/build/three.module.js';
import {MeshoptEncoder as encoder,MeshoptSimplifier as reducer} from '../lingyin-map/node_modules/meshoptimizer/index.js';
import {lotusFacePoint} from '../lingyin-map/src/world/lotus_buddha_face.ts';

const assets=new URL('../assets/lingyin/',import.meta.url);
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=T.MathUtils.smoothstep;
const {sin,cos,PI,exp}=Math,TAU=2*PI;
const pt=[],faces=[],ink=[],kind=[];
function vertex(x,y,z,type=0,cut=0){
  pt.push(x,y,z);kind.push(type);ink.push(clamp(cut));
}
async function shoulders(){
  const path=new URL('../vendor/three/examples/jsm/libs/draco/',import.meta.url);
  const load=runInNewContext(read(new URL('draco_wasm_wrapper.js',path),'utf8')+'\nDracoDecoderModule',
    {process,console,require:createRequire(import.meta.url),__dirname:fileURLToPath(path),setTimeout,clearTimeout});
  const lib=await load({wasmBinary:read(new URL('draco_decoder.wasm',path))});
  const file=read(new URL('buddha-clay-scan.glb',assets)),end=20+file.readUInt32LE(12);
  const json=JSON.parse(file.toString('utf8',20,end));
  const ext=json.meshes[0].primitives[0].extensions.KHR_draco_mesh_compression;
  const view=json.bufferViews[ext.bufferView],offset=end+8+(view.byteOffset||0);
  const decoder=new lib.Decoder(),mesh=new lib.Mesh(),bin=new lib.DecoderBuffer();
  bin.Init(new Int8Array(file.buffer,file.byteOffset+offset,view.byteLength),view.byteLength);
  const status=decoder.DecodeBufferToMesh(bin,mesh);
  if(!status.ok())throw Error(status.error_msg());
  const n=mesh.num_points(),count=mesh.num_faces()*3;
  const pos=decoder.GetAttributeByUniqueId(mesh,ext.attributes.POSITION);
  const buf=lib._malloc(Math.max(n*12,count*4));
  decoder.GetAttributeDataArrayForAllPoints(mesh,pos,lib.DT_FLOAT32,n*12,buf);
  const points=lib.HEAPF32.slice(buf/4,buf/4+n*3);
  decoder.GetTrianglesUInt32Array(mesh,count*4,buf);
  const index=lib.HEAPU32.slice(buf/4,buf/4+count);
  lib._free(buf);
  [mesh,bin,decoder].forEach(v=>lib.destroy(v));
  const box=new T.Box3().setFromArray(points),scale=4.51/(box.max.z-box.min.z);
  // Close the shoulders under the new neck without leaving a second face.
  const remap=new Uint32Array(n);
  vertex(0,3.018,.27);
  for(let i=0;i<n;i++){
    const x=(points[3*i]-(box.min.x+box.max.x)/2)*scale;
    const y=(box.max.z-points[3*i+2])*scale,z=(points[3*i+1]-box.min.y)*scale;
    if(y>=3.11)continue;
    const f=smooth(y,2.842,3.11);
    remap[i]=pt.length/3;
    vertex(x*(1-f),y+(3.018-y)*f,z+(.27-z)*f);
  }
  for(let j=0;j<count;j+=3){
    const a=remap[index[j]],b=remap[index[j+1]],c=remap[index[j+2]];
    if(a!==b&&b!==c&&a!==c)faces.push(a,b,c);
  }
}

// Periodic grid with shared vertices through the centre of the brow and
// lips. Narrow carved eyelid lines are carried in a separate finish channel.
function surface(n,m,at,type){
  const base=pt.length/3;
  for(let j=0;j<=m;j++)for(let i=0;i<n;i++){
    const [x,y,z,cut]=at(i/n,j/m);
    vertex(x,y,z,type,cut);
    if(j<m){
      const a=base+j*n+i,b=base+j*n+(i+1)%n;
      faces.push(a,b,a+n,b,b+n,a+n);
    }
  }
}
function head(){
  const tilt=.228,origin=.426;
  function pose(x,y,z,cut){
    return [1.045*x,3.076+y*cos(tilt)-z*sin(tilt),origin+y*sin(tilt)+z*cos(tilt),cut];
  }
  surface(86,37,(u,v)=>{
    const a=TAU*u,r=.31+.205*(1-smooth(v,0,.51))+.063*smooth(v,.62,1);
    const ring=.0052*sin((v-.32)*55-.79*cos(a))*smooth(v,.15,.36)*(1-smooth(v,.601,.75));
    return [sin(a)*(r+ring),2.682+.611*v,.248+.138*v+(.225+ring+.044*v)*cos(a)];
  },1);
  surface(212,166,(u,v)=>{
    const p=lotusFacePoint(u,v);
    return pose(p.x,p.y-3.29,p.z+.17,Math.min(1,p.patina*1.27));
  },1);
  function oval(x,y,z,dx,dy,dz,type){
    surface(36,18,(u,v)=>{
      const angle=TAU*u,b=(v-.5)*3.139;
      return pose(x+dx*sin(angle)*cos(b),y+dy*sin(b),z+dz*cos(angle)*cos(b));
    },type);
  }
  const urna=lotusFacePoint(0,(4.056-3.29)/1.13);
  oval(0,.766,urna.z+.17,.019,.02,.009,3);
  for(const side of [-1,1])surface(48,58,(u,v)=>{
    const a=side*TAU*u,s=sin(a),c=cos(a);
    const t=sin(v*PI)**.43,upper=exp(-(((v-.76)/.195)**2)),lower=exp(-(((v-.124)/.15)**2));
    const width=.061+.042*upper+.017*lower;
    const rim=exp(-(((s-.67)/.25)**2)),groove=exp(-(((s-.33)/.31)**2));
    const bowl=upper*Math.max(0,c);
    return pose(side*(.454+.039*v+t*width*s),.103+.71*v,
      .024+t*(.096*c+.038*(1-v)+bowl*(.056*rim-.044-.052*groove)),.52*bowl*groove);
  },1);
  // A swept hairline, close-set conches and the smaller top knot. Each
  // curl rolls into a spiral on the outward-facing tangent plane.
  function scalp(u,v){
    const a=u*TAU,b=v*PI*.5,h=.757+.137*cos(a)-.035*exp(-((sin(a)/.26)**2));
    return new T.Vector3(.49*sin(a)*cos(b),h+(1.245-h)*sin(b),.40*cos(a)*cos(b));
  }
  surface(84,30,(u,v)=>pose(...scalp(u,v).toArray()),2);
  oval(0,1.234,0,.199,.148,.19,2);
  for(let row=0;row<12;row++){
    const v=(row+.41)/10.4,phi=Math.min(v,1)*PI*.5,top=row>=9;
    const n=top?[15,12,7][row-9]:Math.round(34*cos(phi));
    for(let j=0;j<n;j++){
      const u=(j+.5*(row%2))/n,a=u*TAU;
      const p=top?new T.Vector3([.178,.133,.072][row-9]*sin(a),[1.277,1.335,1.372][row-9],[.17,.13,.069][row-9]*cos(a)):scalp(u,v);
      const N=new T.Vector3(sin(a)*cos(phi),sin(phi),cos(a)*cos(phi)).normalize();
      const A=new T.Vector3(cos(a),0,-sin(a)),B=N.clone().cross(A);
      const rad=(top?.039:.046)*(1+.069*sin(row*91+j*43));
      surface(13,8,(s,t)=>{
        const w=s*TAU,b=t*1.92-.36,r=rad*cos(b);
        const curl=Math.max(0,cos(w-11*t))**3*sin(t*PI);
        const q=p.clone().addScaledVector(A,r*sin(w)).addScaledVector(B,-r*cos(w))
          .addScaledVector(N,rad*(sin(b)+.18*curl));
        return pose(...q.toArray(),.15*(1-curl));
      },2);
    }
  }
}

await Promise.all([encoder.ready,reducer.ready,shoulders()]);
head();
const geo=new T.BufferGeometry();
geo.setAttribute('position',new T.Float32BufferAttribute(pt,3));
geo.setIndex(faces);
geo.computeVertexNormals();
console.log('master',pt.length/3,faces.length/3);

// Bake hemispherical exposure and the share of the broken south-west bay
// visible from each point. Resolve at 7.6 mm/texel for narrow undercuts.
function bake(){
  const n=kind.length,S=768,scale=132;
  const depth=new Float32Array(S*S),normal=geo.attributes.normal.array;
  const tmp=()=>new Float32Array(n);
  const x=tmp(),y=tmp(),z=tmp(),lit=tmp(),total=tmp(),bay=tmp(),weight=tmp();
  const axes=56,light=new T.Vector3(-.72,.68,.55).normalize();
  const N=new T.Vector3(),A=N.clone(),B=N.clone(),p=N.clone();
  for(let h=0;h<axes;h++){
    const a=h*2.39996323,b=(h+.5)/axes*2-1,c=Math.sqrt(1-b*b);
    N.set(c*sin(a),b,c*cos(a));
    A.set(N.z,0,-N.x).normalize();B.crossVectors(N,A);
    depth.fill(-10);
    for(let i=0;i<n;i++){
      p.fromArray(pt,3*i);p.y-=2.2;p.z-=.5;
      x[i]=p.dot(A)*scale+S/2;y[i]=p.dot(B)*scale+S/2;z[i]=p.dot(N);
    }
    for(let j=0;j<faces.length;j+=3){
      const a=faces[j],b=faces[j+1],c=faces[j+2];
      const ax=x[a],ay=y[a],bx=x[b],by=y[b],cx=x[c],cy=y[c];
      const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(area)<1e-6)continue;
      const x0=Math.ceil(Math.min(ax,bx,cx)),x1=Math.floor(Math.max(ax,bx,cx));
      const y0=Math.ceil(Math.min(ay,by,cy)),y1=Math.floor(Math.max(ay,by,cy));
      for(let v=y0;v<=y1;v++)for(let u=x0;u<=x1;u++){
        const r=((by-cy)*(u-cx)+(cx-bx)*(v-cy))/area;
        const s=((cy-ay)*(u-cx)+(ax-cx)*(v-cy))/area;
        if(r<0||s<0||r+s>1)continue;
        const k=u+S*v;
        depth[k]=Math.max(depth[k],z[c]+r*(z[a]-z[c])+s*(z[b]-z[c]));
      }
    }
    const opening=Math.max(0,N.dot(light))**9;
    for(let i=0;i<n;i++){
      const w=N.dot(p.fromArray(normal,i*3));
      if(w<=0)continue;
      const dz=depth[Math.round(x[i])+S*Math.round(y[i])]-z[i]-.003/(w+.1);
      const visibility=1-smooth(dz,.006,.042);
      lit[i]+=w*visibility;total[i]+=w;
      bay[i]+=w*visibility*opening;weight[i]+=w*opening;
    }
  }
  // Average neighbouring samples only within each surface, never across
  // the open air between an eyelid and cheek or across a sleeve return.
  const degree=tmp(),sum=tmp();
  for(const k of faces)degree[k]+=2;
  function relax(data,times){
    while(times--){
      sum.fill(0);
      for(let j=0;j<faces.length;j+=3){
        const a=faces[j],b=faces[j+1],c=faces[j+2];
        sum[a]+=data[b]+data[c];sum[b]+=data[a]+data[c];sum[c]+=data[b]+data[a];
      }
      for(let i=0;i<n;i++)if(degree[i])data[i]=.45*data[i]+.55*sum[i]/degree[i];
    }
  }
  for(let i=0;i<n;i++){lit[i]/=total[i]||1;bay[i]/=weight[i]+.1;}
  relax(lit,2);relax(bay,2);
  const curvature=tmp();
  for(let axis=0;axis<3;axis++){
    const channel=tmp();
    for(let i=0;i<n;i++)channel[i]=pt[i*3+axis];
    relax(channel,14);
    for(let i=0;i<n;i++)curvature[i]+=(channel[i]-pt[i*3+axis])*normal[i*3+axis];
  }
  const attr=new Uint8Array(n*4);
  for(let i=0;i<n;i++){
    attr[i*4]=Math.round(255*clamp(lit[i]));
    attr[i*4+1]=Math.round(255*clamp(bay[i]));
    attr[i*4+2]=Math.round(255*clamp(.5+curvature[i]*18+ink[i]*.5));
    attr[i*4+3]=kind[i]*64+Math.round(ink[i]*63);
  }
  return attr;
}

const finish=bake(),position=geo.attributes.position.array,normal=geo.attributes.normal.array;
// Pack three independent indexed LODs. No mesh generation, texture unwrap
// or illumination baking runs in a match. The middle LOD is the ray proxy.
const extension='EXT_meshopt_compression';
const gltf={asset:{version:'2.0',copyright:'Scan the World / CC BY-NC-SA 4.0. See ruins-icon.md'},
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
for(const [name,budget] of [['Near',119000],['Middle',29300],['Far',6800]]){
  const [tri]=reducer.simplifyWithAttributes(geo.index.array,position,3,normal,3,
    [.006,.006,.006],null,budget*3,.035,['Permissive','Prune']);
  const [remap,count]=encoder.reorderMesh(tri,true,true);
  const xyz=new Float32Array(count*3),norm=new Float32Array(count*3),mask=new Uint8Array(count*4);
  for(let i=0;i<remap.length;i++){
    const id=remap[i];if(id>=count)continue;
    mask.set(finish.subarray(i*4,i*4+4),id*4);
    for(let d=0;d<3;d++){
      xyz[id*3+d]=Math.round(position[i*3+d]*4096)/4096;
      norm[id*3+d]=Math.round(normal[i*3+d]*1024)/1024;
    }
  }
  const bounds=new T.Box3().setFromArray(xyz);
  const attributes={POSITION:attribute(xyz,5126,3,{min:bounds.min.toArray(),max:bounds.max.toArray()}),
    NORMAL:attribute(norm,5126,3),_FINISH:attribute(mask,5121,4,{normalized:true})};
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
write(new URL('hall-preview/ruins-icon.glb',assets),data);
console.log(data.length,'bytes');
