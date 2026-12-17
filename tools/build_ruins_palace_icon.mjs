// Offline only. Node 22.18+ with the repository's Three and meshoptimizer.
// The treasury has its own sculpture. No geometry from the clay scan or
// the reclining figure is read or overwritten here.
import {writeFileSync as write} from 'node:fs';
import * as T from '../lingyin-map/node_modules/three/build/three.module.js';
import {MeshoptEncoder as encoder,MeshoptSimplifier as reducer} from '../lingyin-map/node_modules/meshoptimizer/index.js';
import {lotusFacePoint} from '../lingyin-map/src/world/lotus_buddha_face.ts';
import {hands} from './ruins_palace_hands.mjs';
import {vestments} from './ruins_palace_robes.mjs';

const assets=new URL('../assets/lingyin/',import.meta.url);
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=T.MathUtils.smoothstep;
const {sin,cos,PI,exp}=Math,TAU=2*PI;
const pt=[],faces=[],ink=[],kind=[];
function vertex(x,y,z,type=0,cut=0){
  if(!Number.isFinite(x+y+z+cut))throw Error('Invalid vertex at '+pt.length/3);
  pt.push(x,y,z);kind.push(type);ink.push(clamp(cut));
  return kind.length-1;
}
function face(a,b,c){faces.push(a,b,c);}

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
  // The chin inclines toward the central stair. Shape the jaw a little
  // fuller than the small clay head. Neck rings disappear into the collar.
  const tilt=.249;
  function pose(x,y,z,cut=0){
    const w=1.873+.098*exp(-(((y-.26)/.25)**2));
    // Round out the occiput behind the ear plane. Carry this through
    // the scalp and each spiral, leaving the facial relief intact.
    const rear=.539*smooth(-z,-.14,.479)*smooth(y,.021,.408);
    const crown=.166*smooth(y,.521,1.31);
    return [w*x,5.717+1.925*y*cos(tilt)-1.856*z*sin(tilt),
      1.22+1.701*y*sin(tilt)+1.901*z*cos(tilt)-rear-crown,cut];
  }
  surface(232,189,(u,v)=>{
    const p=lotusFacePoint(u,v),x=Math.abs(p.x),y=p.y-3.29;
    const mouth=exp(-(((y-.294)/.066)**2))*Math.min(1,(x/.148)**2)*exp(-((x/.216)**6));
    const cheek=.014*exp(-(((y-.41)/.13)**2)-(((x-.263)/.093)**2));
    // Soften the upturn at the temple without blurring the lid incision.
    const eyes=Math.exp(-(((y-.635)/.148)**4))*smooth(x,.069,.395);
    // Tuck the rear of the original face surface inside the lowered
    // hairline. A cap of gold would otherwise break through the curls.
    const underHair=1-.32*smooth(y,.399,.913)*smooth(-p.z,.005,.265);
    return pose(p.x*underHair,y+.006*mouth-.029*eyes,(p.z+.17)*underHair+cheek,Math.min(1,p.patina*1.07));
  },1);
  function oval(x,y,z,dx,dy,dz,type){
    surface(36,18,(u,v)=>{
      const angle=TAU*u,b=(v-.5)*3.139;
      return pose(x+dx*sin(angle)*cos(b),y+dy*sin(b),z+dz*cos(angle)*cos(b));
    },type);
  }
  const urna=lotusFacePoint(0,(4.056-3.29)/1.13);
  oval(0,.766,urna.z+.17,.024,.024,.013,3);
  for(const side of [-1,1])surface(58,76,(u,v)=>{
    const a=side*TAU*u,s=sin(a),c=cos(a);
    const t=sin(v*PI)**.38,upper=exp(-(((v-.785)/.235)**2)),lower=exp(-(((v-.119)/.15)**2));
    const rim=exp(-(((c+.617)/.243)**2)),groove=exp(-(((c+.147)/.401)**2));
    const bowl=upper*Math.max(0,s),lobe=.025*lower;
    const x=.441+.049*v+t*(.022*upper+(.072+lobe)*s)+bowl*(.032*rim-.048*groove);
    return pose(side*x,.048+.724*v,
      -.04+.021*lower-.023*upper+t*(.071+.064*upper+lobe)*c,.36*bowl*groove);
  },1);
  // A swept hairline, close-set conches and the smaller top knot. Each
  // curl rolls into a spiral on the outward-facing tangent plane.
  function scalp(u,v){
    const a=u*TAU,b=v*PI*.5,h=.757+.137*cos(a)-.035*exp(-((sin(a)/.26)**2))
      -.231*smooth(-cos(a),-.05,.91);
    const radius=.4+.044*smooth(-cos(a),0,1);
    return new T.Vector3(.49*sin(a)*cos(b),h+(1.245-h)*sin(b),radius*cos(a)*cos(b));
  }
  surface(84,30,(u,v)=>pose(...scalp(u,v).toArray()),2);
  oval(0,1.234,0,.199,.148,.19,2);
  oval(0,1.399,0,.057,.038,.057,3);
  for(let row=0;row<12;row++){
    const v=(row+.41)/10.4,phi=Math.min(v,1)*PI*.5,top=row>=9;
    const n=top?[15,12,7][row-9]:Math.round(40*cos(phi));
    for(let j=0;j<n;j++){
      const u=(j+.5*(row%2))/n,a=u*TAU;
      const p=top?new T.Vector3([.178,.133,.072][row-9]*sin(a),[1.277,1.335,1.372][row-9],[.17,.13,.069][row-9]*cos(a)):scalp(u,v);
      const N=new T.Vector3(sin(a)*cos(phi),sin(phi),cos(a)*cos(phi)).normalize();
      const A=new T.Vector3(cos(a),0,-sin(a)),B=N.clone().cross(A);
      const rad=(top?.038:.041)*(1+.069*sin(row*91+j*43));
      surface(13,9,(s,t)=>{
        const w=s*TAU,b=t*1.92-.36,r=rad*cos(b);
        const curl=Math.max(0,cos(w-11*t))**3*sin(t*PI);
        const q=p.clone().addScaledVector(A,r*sin(w)).addScaledVector(B,-r*cos(w))
          .addScaledVector(N,rad*(sin(b)+.18*curl));
        return pose(...q.toArray(),.15*(1-curl));
      },2);
    }
  }
}

await Promise.all([encoder.ready,reducer.ready]);
head();
// Shared wrist stations keep the cuff and hand together through reduction.
const reach={raised:.627,resting:.343};
vestments({vertex,face,reach});
hands({vertex,face,reach});
const geo=new T.BufferGeometry();
geo.setAttribute('position',new T.Float32BufferAttribute(pt,3));
geo.setIndex(faces);
geo.computeVertexNormals();
console.log('master',pt.length/3,faces.length/3);

// Bake accessible sky and a directional mask for the lanterns on the
// visitor's left. Bake on the master before reducing to keep the same
// undercuts at the fingertips, around the nose and between robe layers.
function bake(){
  const n=kind.length,S=1152;
  const depth=new Float32Array(S*S),normal=geo.attributes.normal.array;
  const tmp=()=>new Float32Array(n);
  const x=tmp(),y=tmp(),z=tmp(),lit=tmp(),total=tmp(),bay=tmp(),weight=tmp();
  const centre=new T.Vector3(0,4.29,1.096);
  // Bound *all* orientations of the depth buffer. Wide folded knees
  // project beyond a box fitted only to the elevation of the sculpture.
  let radius=0;
  const offset=new T.Vector3();
  for(let j=0;j<n;j++)radius=Math.max(radius,offset.fromArray(pt,3*j).distanceTo(centre));
  const scale=(S/2-2)/radius;
  const axes=64,light=new T.Vector3(.46,.73,.62).normalize();
  const N=new T.Vector3(),A=N.clone(),B=N.clone(),p=N.clone();
  for(let h=0;h<axes;h++){
    const a=h*2.39996323,b=(h+.5)/axes*2-1,c=Math.sqrt(1-b*b);
    N.set(c*sin(a),b,c*cos(a));
    A.set(N.z,0,-N.x).normalize();B.crossVectors(N,A);
    depth.fill(-10);
    for(let i=0;i<n;i++){
      p.fromArray(pt,3*i).sub(centre);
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
      const dz=depth[Math.round(x[i])+S*Math.round(y[i])]-z[i]-.006/(w+.1);
      const visibility=1-smooth(dz,.013,.091);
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
    if(!Number.isFinite(lit[i]+bay[i]+curvature[i]))throw Error("Out of bounds at vertex "+i);
    attr[i*4]=Math.round(255*clamp(lit[i]));
    attr[i*4+1]=Math.round(255*clamp(bay[i]));
    attr[i*4+2]=Math.round(255*clamp(.5+curvature[i]*9+ink[i]*.5));
    attr[i*4+3]=kind[i]*64+Math.round(ink[i]*63);
  }
  return attr;
}

const finish=bake(),position=geo.attributes.position.array,normal=geo.attributes.normal.array;
// Pack three independent indexed LODs. No mesh generation, texture unwrap
// or illumination baking runs in a match. The middle LOD is the ray proxy.
const extension='EXT_meshopt_compression';
const gltf={asset:{version:'2.0',generator:'Shuanglin / palace seated figure'},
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
for(const [name,budget] of [['Near',136000],['Middle',44800],['Far',12200]]){
  const [tri]=reducer.simplifyWithAttributes(geo.index.array,position,3,normal,3,
    [.011,.011,.011],null,budget*3,.035,['Permissive','Prune']);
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
write(new URL('hall-preview/ruins-palace.glb',assets),data);
console.log(data.length,'bytes');
